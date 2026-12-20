import { computed, watch } from 'vue'
import { curveGeometry, type Port } from '../core/geometry.js'
import type { FlowEdge, FlowNode } from '../types.js'
import type { useEdgeLayout } from './useEdgeLayout.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

export function useConnections(state: FlowState, { selectedEdges }: Selection, { endpoint, edgeKey }: ReturnType<typeof useEdgeLayout>) {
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

  const preview = computed(() => {
    if (!draft.value) return null
    const { source, sourceHandle, point } = draft.value
    const from = endpoint(source, 'source', sourceHandle)
    return from && curveGeometry(from, { ...point, dx: -from.dx, dy: -from.dy }).path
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

  function moveConnection(event: PointerEvent) {
    if (draft.value?.pointerId === event.pointerId) draft.value.point = canvasPoint(event)
  }

  function connectionAt(event: PointerEvent) {
    const { source, sourceHandle } = draft.value!
    // * Pointer capture keeps event.target on the output port even over the input port.
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-mvf-input]')
    if (!hit || hit.closest('[data-mvf-canvas]') !== canvas.value) return
    const { mvfInput: target, mvfHandle: targetHandle } = hit.dataset
    if (!target || !connectable(source) || !connectable(target)) return
    const edge: FlowEdge = { source, target }
    if (sourceHandle != null) edge.sourceHandle = sourceHandle
    if (targetHandle != null) edge.targetHandle = targetHandle
    return edge
  }

  function replaceEdge(previous: FlowEdge, edge: FlowEdge) {
    edges.value = edges.value.map(item => item === previous ? edge : item)
    if (selectedEdges.value.delete(previous)) selectedEdges.value.add(edge)
  }

  function saveConnection(edge: FlowEdge, previous?: FlowEdge, onEnd: (result: FlowEdge | null) => void = () => {}) {
    const valid = () => {
      if (!canWrite() || !edge || edge.source === edge.target) return false
      if (!endpoint(edge.source, 'source', edge.sourceHandle) || !endpoint(edge.target, 'target', edge.targetHandle)) return false
      const key = edgeKey(edge)
      return !edges.value.some(item => item !== previous && edgeKey(item) === key)
    }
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
    if (draft.value?.pointerId === event.pointerId) stopConnection(connectionAt(event) ?? null)
  }

  function cancelConnection(event: PointerEvent) {
    if (draft.value?.pointerId === event.pointerId) stopConnection(null)
  }

  return {
    preview, editEdge, replaceEdge, saveConnection,
    startConnection, moveConnection, finishConnection, cancelConnection,
  }
}
