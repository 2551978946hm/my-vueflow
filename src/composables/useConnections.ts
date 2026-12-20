import { computed, watch } from 'vue'
import { curveGeometry, type Port } from '../core/geometry.js'
import type { FlowEdge, FlowNode, Point } from '../types.js'
import type { useEdgeLayout } from './useEdgeLayout.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

export function useConnections(state: FlowState, { selectedEdges }: Selection, { endpoint, edgeKey, ports }: ReturnType<typeof useEdgeLayout>) {
  const {
    draft, edges, emit, canConnect, canStart, canWrite, suppressClick, canvasPoint, canvas, check,
  } = state

  function connectable(id: string) {
    const node = state.byId.value.get(id)
    return node && canConnect(node)
  }

  watch(() => draft.value && !connectable(draft.value.source), blocked => {
    if (blocked) stopConnection(null)
  })

  function editEdge(edge: FlowEdge) {
    if (canWrite()) emit('edge-dblclick', edge)
  }

  function validEdge(edge: FlowEdge, previous?: FlowEdge) {
    if (edge.source === edge.target) return false
    if (!endpoint(edge.source, 'source', edge.sourceHandle) || !endpoint(edge.target, 'target', edge.targetHandle)) return false
    const key = edgeKey(edge)
    return !edges.value.some(item => item !== previous && edgeKey(item) === key)
  }

  const snapped = computed(() => {
    const edge = draft.value?.candidate
    if (!edge || !connectable(edge.source) || !connectable(edge.target) || !validEdge(edge)) return null
    return endpoint(edge.target, 'target', edge.targetHandle)
  })

  function connectionState(id: string, port: Port) {
    if (!draft.value) return
    const { source, sourceHandle, candidate } = draft.value
    if (port.type === 'source') return source === id && sourceHandle === port.id ? 'mvf__handle--start' : undefined
    if (candidate?.target === id && candidate.targetHandle === port.id) return snapped.value ? 'mvf__handle--valid' : 'mvf__handle--invalid'
  }

  const preview = computed(() => {
    if (!draft.value) return null
    const { source, sourceHandle, point } = draft.value
    const from = endpoint(source, 'source', sourceHandle)
    return from && curveGeometry(from, snapped.value ?? { ...point, dx: -from.dx, dy: -from.dy }).path
  })

  function startConnection(node: FlowNode, port: Port, event: PointerEvent) {
    if (!canConnect(node) || port.type !== 'source' || !canStart(event)) return
    suppressClick.value = true
    draft.value = {
      source: node.id,
      sourceHandle: port.id,
      pointerId: event.pointerId,
      point: canvasPoint(event),
    }
    const target = event.currentTarget as Element
    target.setPointerCapture(event.pointerId)
    emit('connect-start', { source: node.id, sourceHandle: port.id })
  }

  function nearestInput(point: Point) {
    let distance = state.props.connectionRadius ?? 20
    if (!Number.isFinite(distance) || distance <= 0) return
    let nearest: { target: string, targetHandle?: string } | undefined
    for (const node of state.nodes.value) {
      for (const port of ports.value.get(node.id) ?? []) {
        if (port.type !== 'target') continue
        const d = Math.hypot(node.x + port.x - point.x, node.y + port.y - point.y)
        if (d > distance || (nearest && d === distance)) continue
        distance = d
        nearest = { target: node.id, targetHandle: port.id }
      }
    }
    return nearest
  }

  function connectionAt(event: PointerEvent, point: Point) {
    const { source, sourceHandle } = draft.value!
    // * 指针捕获期间 event.target 始终是发起端口，优先使用指针下实际命中的输入端口。
    const element = document.elementFromPoint(event.clientX, event.clientY)
    const hit = element?.closest<HTMLElement>('[data-mvf-input]')
    if ((hit ?? element)?.closest('[data-mvf-canvas]') !== canvas.value) return
    const input = hit ? { target: hit.dataset.mvfInput, targetHandle: hit.dataset.mvfHandle } : nearestInput(point)
    if (!input?.target) return
    const edge: FlowEdge = { source, target: input.target }
    if (sourceHandle != null) edge.sourceHandle = sourceHandle
    if (input.targetHandle != null) edge.targetHandle = input.targetHandle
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

  function saveConnection(edge: FlowEdge, previous?: FlowEdge, onEnd: (result: FlowEdge | null) => void = () => {}) {
    const valid = () => canWrite() && !!edge && validEdge(edge, previous)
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
      emit('connect', edge)
      onEnd(edge)
      return true
    })
  }

  function stopConnection(edge: FlowEdge | null) {
    if (!draft.value) return
    draft.value = null
    if (!edge) return emit('connect-end', null)
    saveConnection(edge, undefined, result => emit('connect-end', result))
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
    preview, connectionState, editEdge, replaceEdge, saveConnection,
    startConnection, moveConnection, finishConnection, cancelConnection,
  }
}
