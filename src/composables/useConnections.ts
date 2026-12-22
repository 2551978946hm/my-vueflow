import { computed, shallowReactive, watch } from 'vue'
import { curveGeometry, type Port } from '../core/geometry.js'
import type { FlowEdge, FlowNode, HandleType, Point } from '../types.js'
import type { useEdgeLayout } from './useEdgeLayout.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

const opposite = (type: HandleType) => type === 'source' ? 'target' : 'source'

export function useConnections(state: FlowState, { selectedEdges }: Selection, { endpoint, edgeKey, ports }: ReturnType<typeof useEdgeLayout>) {
  const { draft, edges, emit, canConnect, canStart, canWrite, suppressClick, canvasPoint, canvas, check } = state
  type Draft = NonNullable<typeof draft.value>

  function editEdge(edge: FlowEdge) {
    if (canWrite()) emit('edge-dblclick', edge)
  }

  function allowed(id: string, port: Port | null | undefined, start: boolean) {
    const node = state.byId.value.get(id)
    return !!node && canConnect(node) && !!port && port.isConnectable !== false
      && (start ? port.isConnectableStart : port.isConnectableEnd) !== false
  }

  function reconnectable(edge: FlowEdge, end: HandleType) {
    const setting = state.edgeOptions(edge).reconnectable ?? state.props.edgesReconnectable
    if (setting !== true && setting !== end) return false
    const fixed = opposite(end)
    return allowed(edge[fixed], endpoint(edge[fixed], fixed, edge[`${fixed}Handle`]), true)
  }

  function validStart({ nodeId, type, handle, previous }: Draft) {
    return allowed(nodeId, endpoint(nodeId, type, handle), true)
      && (!previous || (edges.value.includes(previous) && reconnectable(previous, opposite(type))))
  }

  watch(() => draft.value && !validStart(draft.value), blocked => {
    if (blocked) stopConnection(null)
  })

  function validEdge(edge: FlowEdge, previous?: FlowEdge, gesture?: Draft) {
    if (edge.source === edge.target) return false
    const source = endpoint(edge.source, 'source', edge.sourceHandle)
    const target = endpoint(edge.target, 'target', edge.targetHandle)
    if (!source || !target) return false
    const key = edgeKey(edge)
    if (edges.value.some(item => item !== previous && edgeKey(item) === key)) return false
    const reverse = gesture?.type === 'target'
    if (gesture && (!validStart(gesture) || !allowed(edge.source, source, !reverse)
      || !allowed(edge.target, target, reverse) || (previous && edgeKey(previous) === key))) return false
    const validate = (reverse ? target : source).isValidConnection ?? state.props.isValidConnection
    return !validate || validate({ ...edge }) === true
  }

  const snapped = computed(() => {
    const start = draft.value
    const edge = start?.candidate
    if (!edge || !validEdge(edge, start.previous, start)) return null
    return start.type === 'source' ? endpoint(edge.target, 'target', edge.targetHandle)
      : endpoint(edge.source, 'source', edge.sourceHandle)
  })

  function connectionState(id: string, port: Port) {
    if (!draft.value) return
    const { nodeId, type, handle, candidate } = draft.value
    if (port.type === type) return nodeId === id && handle === port.id ? 'mvf__handle--start' : undefined
    if (candidate?.[port.type] === id && candidate[`${port.type}Handle`] === port.id) {
      return snapped.value ? 'mvf__handle--valid' : 'mvf__handle--invalid'
    }
  }

  const preview = computed(() => {
    if (!draft.value) return null
    const { nodeId, type, handle, point } = draft.value
    const from = endpoint(nodeId, type, handle)
    return from && curveGeometry(from, snapped.value ?? { ...point, dx: -from.dx, dy: -from.dy }).path
  })

  function begin(nodeId: string, port: Port, event: PointerEvent, previous?: FlowEdge) {
    if (!canStart(event) || !allowed(nodeId, port, true)) return
    suppressClick.value = true
    const { type, id: handle } = port
    draft.value = shallowReactive({ nodeId, type, handle, previous, pointerId: event.pointerId, point: canvasPoint(event) })
    const target = event.currentTarget as Element
    target.setPointerCapture(event.pointerId)
    if (previous) emit('reconnect-start', previous, opposite(type))
    else emit('connect-start', type === 'source' ? { source: nodeId, sourceHandle: handle } : { target: nodeId, targetHandle: handle })
  }

  function startConnection(node: FlowNode, port: Port, event: PointerEvent) {
    begin(node.id, port, event)
  }

  function startReconnect(edge: FlowEdge, end: HandleType, event: PointerEvent) {
    if (!reconnectable(edge, end)) return
    // * 重连时从固定端发起，拖动的一端由命中测试重新确定。
    const fixed = opposite(end)
    const port = endpoint(edge[fixed], fixed, edge[`${fixed}Handle`])
    if (port) begin(edge[fixed], port, event, edge)
  }

  function nearestPort(point: Point, type: HandleType) {
    let distance = state.props.connectionRadius ?? 20
    if (!Number.isFinite(distance) || distance <= 0) return
    let nearest: { id: string, handle?: string } | undefined
    for (const node of state.nodes.value) {
      for (const port of ports.value.get(node.id) ?? []) {
        if (port.type !== type) continue
        const d = Math.hypot(node.x + port.x - point.x, node.y + port.y - point.y)
        if (d > distance || (nearest && d === distance)) continue
        distance = d
        nearest = { id: node.id, handle: port.id }
      }
    }
    return nearest
  }

  function connectionAt(event: PointerEvent, point: Point) {
    const { nodeId, type, handle, previous } = draft.value!
    const forward = type === 'source'
    const element = document.elementFromPoint(event.clientX, event.clientY)
    const hit = element?.closest<HTMLElement>(forward ? '[data-mvf-input]' : '[data-mvf-output]')
    if ((hit ?? element)?.closest('[data-mvf-canvas]') !== canvas.value) return
    const other = hit ? { id: forward ? hit.dataset.mvfInput : hit.dataset.mvfOutput, handle: hit.dataset.mvfHandle }
      : nearestPort(point, opposite(type))
    if (!other?.id) return
    const edge: FlowEdge = { ...previous, source: forward ? nodeId : other.id, target: forward ? other.id : nodeId }
    const source = forward ? handle : other.handle
    const target = forward ? other.handle : handle
    if (source != null) edge.sourceHandle = source
    else delete edge.sourceHandle
    if (target != null) edge.targetHandle = target
    else delete edge.targetHandle
    return edge
  }

  function moveConnection(event: PointerEvent) {
    if (draft.value?.pointerId !== event.pointerId) return
    const point = canvasPoint(event)
    draft.value.point = point
    draft.value.candidate = connectionAt(event, point)
  }

  function replaceEdge(previous: FlowEdge, edge: FlowEdge) {
    edges.value = edges.value.map(item => item === previous ? edge : item)
    if (selectedEdges.value.delete(previous)) selectedEdges.value.add(edge)
  }

  function saveConnection(edge: FlowEdge, previous?: FlowEdge, onEnd: (result: FlowEdge | null) => void = () => {}, gesture?: Draft) {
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
    draft.value = null
    const end = (result: FlowEdge | null) => start.previous
      ? emit('reconnect-end', start.previous, result) : emit('connect-end', result)
    if (!edge) return end(null)
    saveConnection(edge, start.previous, end, start)
  }

  function finishConnection(event: PointerEvent) {
    if (draft.value?.pointerId !== event.pointerId) return
    moveConnection(event)
    stopConnection(snapped.value ? draft.value.candidate! : null)
  }

  function cancelConnection(event: PointerEvent) {
    if (draft.value?.pointerId === event.pointerId) stopConnection(null)
  }

  return {
    preview, connectionState, editEdge, replaceEdge, saveConnection, reconnectable, startReconnect,
    startConnection, moveConnection, finishConnection, cancelConnection,
  }
}
