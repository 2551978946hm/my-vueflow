import { computed, shallowReactive, watch } from 'vue'
import { getEdgePath } from '../core/edgePaths.js'
import type { Port } from '../core/geometry.js'
import type { ConnectionLineProps, FlowEdge, FlowNode, HandleType, Point } from '../types.js'
import type { useEdgeLayout } from './useEdgeLayout.js'
import type { FlowState, ConnectionDraft } from './useFlowState.js'
import type { Selection } from './useSelection.js'
import { useAutoPan } from './useAutoPan.js'

const opposite = (type: HandleType) => type === 'source' ? 'target' : 'source'
const role = (edge: FlowEdge, end: HandleType) => edge[`${end}HandleType`] ?? end

export function useConnections(state: FlowState, { selectedEdges }: Selection, { endpoint, edgeKey, ports }: ReturnType<typeof useEdgeLayout>) {
  const { props, draft, edges, emit, canConnect, canStart, canWrite, suppressClick, canvasPoint, canvas, check } = state
  const autoPan = useAutoPan(state)
  const resolve = (edge: FlowEdge, end: HandleType) => endpoint(edge[end], role(edge, end), edge[`${end}Handle`])
  const loose = () => props.connectionMode === 'loose'

  function editEdge(edge: FlowEdge) {
    if (canWrite()) emit('edge-dblclick', edge)
  }

  function allowed(id: string, port: Port | null | undefined, start: boolean) {
    const node = state.byId.value.get(id)
    return !!node && canConnect(node) && !!port && port.isConnectable !== false
      && (start ? port.isConnectableStart : port.isConnectableEnd) !== false
  }

  function reconnectable(edge: FlowEdge, end: HandleType) {
    const setting = state.edgeOptions(edge).reconnectable ?? props.edgesReconnectable
    if (setting !== true && setting !== end) return false
    const fixed = opposite(end)
    return allowed(edge[fixed], resolve(edge, fixed), true)
  }

  function validStart({ nodeId, type, handle, previous, fixed }: ConnectionDraft) {
    return allowed(nodeId, endpoint(nodeId, type, handle), true)
      && (!previous || (edges.value.includes(previous) && reconnectable(previous, opposite(fixed))))
  }

  watch(() => draft.value && !validStart(draft.value), blocked => {
    if (blocked) stopConnection(null)
  })

  function validEdge(edge: FlowEdge, previous?: FlowEdge, gesture?: ConnectionDraft) {
    const source = resolve(edge, 'source')
    const target = resolve(edge, 'target')
    if (!source || !target || (!loose() && (source.type !== 'source' || target.type !== 'target'))) return false
    if (edge.source === edge.target && (!props.allowSelfConnections || (source.type === target.type && source.id === target.id))) return false
    const key = edgeKey(edge)
    if (edges.value.some(item => item !== previous && (edge.id != null && item.id === edge.id
      || !props.allowDuplicateConnections && edgeKey(item) === key))) return false
    const reverse = gesture?.fixed === 'target'
    if (gesture && (!validStart(gesture) || !allowed(edge.source, source, !reverse)
      || !allowed(edge.target, target, reverse) || (previous && edgeKey(previous) === key))) return false
    const validate = (reverse ? target : source).isValidConnection ?? props.isValidConnection
    return !validate || validate({ ...edge }) === true
  }

  const snapped = computed(() => {
    const start = draft.value
    const edge = start?.candidate
    if (!edge || !validEdge(edge, start.previous, start)) return null
    return resolve(edge, opposite(start.fixed))
  })

  function connectionState(id: string, port: Port) {
    if (!draft.value || draft.value.start) return
    const { nodeId, type, handle, candidate, fixed } = draft.value
    if (port.type === type && nodeId === id && handle === port.id) return 'mvf__handle--start'
    const end = opposite(fixed)
    if (candidate?.[end] === id && role(candidate, end) === port.type && candidate[`${end}Handle`] === port.id) {
      return snapped.value ? 'mvf__handle--valid' : 'mvf__handle--invalid'
    }
  }

  const preview = computed<ConnectionLineProps | null>(() => {
    if (!draft.value || draft.value.start) return null
    const { nodeId, type, handle, point, candidate } = draft.value
    const from = endpoint(nodeId, type, handle)
    if (!from) return null
    const to = snapped.value ?? { ...point, type: opposite(type), dx: -from.dx, dy: -from.dy }
    const { path } = getEdgePath(from, to, { type: props.connectionLineType })
    return { from, to, path, status: snapped.value ? 'valid' : candidate ? 'invalid' : null }
  })

  function announce(start: ConnectionDraft) {
    const { previous, fixed, nodeId, handle, type } = start
    if (previous) return emit('reconnect-start', previous, opposite(fixed))
    const payload = type === 'source' ? { source: nodeId, sourceHandle: handle } : { target: nodeId, targetHandle: handle }
    if (start.click) emit('click-connect-start', payload)
    else emit('connect-start', payload)
  }

  function begin(nodeId: string, port: Port, event: PointerEvent, previous?: FlowEdge, fixed = port.type) {
    if (!canStart(event) || !allowed(nodeId, port, true)) return
    suppressClick.value = true
    const threshold = Math.max(0, props.connectionDragThreshold ?? (props.connectOnClick ? 3 : 0))
    const start = !previous && (threshold > 0 || props.connectOnClick) ? { x: event.clientX, y: event.clientY } : undefined
    draft.value = shallowReactive({ nodeId, type: port.type, handle: port.id, previous, fixed, start,
      pointerId: event.pointerId, point: canvasPoint(event) })
    const target = event.currentTarget as Element
    target.setPointerCapture(event.pointerId)
    if (!start) announce(draft.value)
  }

  function startConnection(node: FlowNode, port: Port, event: PointerEvent) {
    if (draft.value?.click) {
      if (event.button !== 0 || !event.isPrimary) return
      stopConnection(candidate(node.id, port.type, port.id))
    } else begin(node.id, port, event)
  }

  function startReconnect(edge: FlowEdge, end: HandleType, event: PointerEvent) {
    if (!reconnectable(edge, end)) return
    const fixed = opposite(end)
    const port = resolve(edge, fixed)
    if (port) begin(edge[fixed], port, event, edge, fixed)
  }

  function candidate(id: string, otherType: HandleType, otherHandle?: string) {
    const { nodeId, type, handle, previous, fixed } = draft.value!
    const end = opposite(fixed)
    const edge: FlowEdge = { ...previous, source: '', target: '' }
    function assign(side: HandleType, node: string, port: HandleType, key?: string) {
      edge[side] = node
      if (key != null) edge[`${side}Handle`] = key
      else delete edge[`${side}Handle`]
      // * 宽松模式下保存端口的实际类型，避免同 ID 的输入输出端口混淆。
      if (port !== side) edge[`${side}HandleType`] = port
      else delete edge[`${side}HandleType`]
    }
    assign(fixed, nodeId, type, handle)
    assign(end, id, otherType, otherHandle)
    return edge
  }

  function connectionAt(event: PointerEvent, point: Point) {
    const { type, nodeId, handle } = draft.value!
    const element = document.elementFromPoint(event.clientX, event.clientY)
    const selector = loose() ? '[data-mvf-input],[data-mvf-output]' : type === 'source' ? '[data-mvf-input]' : '[data-mvf-output]'
    const hit = element?.closest<HTMLElement>(selector)
    if ((hit ?? element)?.closest('[data-mvf-canvas]') !== canvas.value) return
    if (hit) {
      const { mvfInput, mvfOutput, mvfHandle } = hit.dataset
      const id = mvfInput ?? mvfOutput
      if (id) return candidate(id, mvfInput != null ? 'target' : 'source', mvfHandle)
    }
    let distance = props.connectionRadius ?? 20
    if (!Number.isFinite(distance) || distance <= 0) return
    let nearest: FlowEdge | undefined
    for (const node of state.positioned.value) {
      if (node.hidden) continue
      for (const port of ports.value.get(node.id) ?? []) {
        if (port.type === type && (!loose() || (node.id === nodeId && port.id === handle))) continue
        const d = Math.hypot(node.x + port.x - point.x, node.y + port.y - point.y)
        if (d > distance || (nearest && d === distance)) continue
        distance = d
        nearest = candidate(node.id, port.type, port.id)
      }
    }
    return nearest
  }

  function moveConnection(event: PointerEvent, finishing = false) {
    const current = draft.value
    if (!current || (!current.click && current.pointerId !== event.pointerId)) return
    if (current.start) {
      const distance = Math.hypot(current.start.x - event.clientX, current.start.y - event.clientY)
      if (distance <= Math.max(0, props.connectionDragThreshold ?? 3)) return
      current.start = undefined
      announce(current)
    }
    current.point = canvasPoint(event)
    current.candidate = connectionAt(event, current.point)
    if (!finishing && props.autoPanOnConnect) autoPan.schedule(event, () => moveConnection(event))
  }

  function replaceEdge(previous: FlowEdge, edge: FlowEdge) {
    edges.value = edges.value.map(item => item === previous ? edge : item)
    if (selectedEdges.value.delete(previous)) selectedEdges.value.add(edge)
  }

  let sequence = 0
  function saveConnection(edge: FlowEdge, previous?: FlowEdge, onEnd: (result: FlowEdge | null) => void = () => {}, gesture?: ConnectionDraft) {
    if (props.allowDuplicateConnections && edge && !edge.id && !previous) {
      let id: string
      do { id = 'mvf-' + ++sequence } while (edges.value.some(item => item.id === id))
      edge = { ...edge, id }
    }
    const valid = () => canWrite() && !!edge && validEdge(edge, previous, gesture)
    if (!valid()) {
      onEnd(null)
      return false
    }
    return check('beforeConnect', { ...edge }, allowed => {
      if (!allowed || !valid()) {
        onEnd(null)
        return false
      }
      if (previous) replaceEdge(previous, edge)
      else edges.value = [...edges.value, edge]
      if (gesture && previous) emit('reconnect', previous, edge)
      else emit('connect', edge)
      onEnd(edge)
      return true
    })
  }

  function stopConnection(edge: FlowEdge | null) {
    const start = draft.value
    if (!start) return
    autoPan.stop()
    draft.value = null
    if (start.start) return
    const end = (result: FlowEdge | null) => {
      if (start.previous) emit('reconnect-end', start.previous, result)
      else if (start.click) emit('click-connect-end', result)
      else emit('connect-end', result)
    }
    if (!edge) return end(null)
    saveConnection(edge, start.previous, end, start)
  }

  function finishConnection(event: PointerEvent) {
    const current = draft.value
    if (!current || current.click || current.pointerId !== event.pointerId) return
    moveConnection(event, true)
    if (current.start && props.connectOnClick) {
      current.start = undefined
      current.click = true
      announce(current)
      return
    }
    stopConnection(snapped.value ? current.candidate! : null)
  }

  function cancelConnection(event: PointerEvent) {
    if (!draft.value?.click && draft.value?.pointerId === event.pointerId) stopConnection(null)
  }

  function stopClickPan() {
    if (draft.value?.click) autoPan.stop()
  }

  function cancelClick() {
    if (draft.value?.click) stopConnection(null)
  }

  return {
    preview, connectionState, editEdge, replaceEdge, saveConnection, reconnectable, startReconnect,
    startConnection, moveConnection, finishConnection, cancelConnection, cancelClick, stopClickPan,
  }
}
