import { computed, ref, watch } from 'vue'
import type { FlowNode, NodeDrag, NodePress, Point } from '../types.js'
import { constrainDrag } from '../core/geometry.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

export function useNodeDrag(state: FlowState, selection: Selection) {
  const {
    props, nodes, canvas, emit, activePointer, canStart, canDrag, suppressClick,
    zoom, visibleArea, pending, check, cancelPending,
  } = state
  const { selectedNodes, requestSelection, toggleNode } = selection

  const press = ref<NodePress | null>(null)
  const dragGroup = new Map<string, Point>()
  let lastDrag: NodeDrag | null = null
  let queuedMove: PointerEvent | null = null

  watch([canDrag, () => props.elementsSelectable], ([draggable, selectable], [, wasSelectable]) => {
    if (!draggable || (!selectable && wasSelectable)) cancelDrag()
  })

  function recordPress(node: FlowNode, event: PointerEvent) {
    if (!canStart(event)) return
    suppressClick.value = false
    canvas.value?.focus({ preventScroll: true })
    if (props.elementsSelectable && (event.metaKey || event.ctrlKey)) {
      toggleNode(node.id)
      return
    }
    press.value = {
      nodeId: node.id,
      pointerStart: { x: event.clientX, y: event.clientY },
      nodeStart: { x: node.x, y: node.y },
    }
    emit('node-press', press.value)
    const start = press.value
    if (canDrag.value) {
      activePointer.value = event.pointerId
      const target = event.currentTarget as Element
      target.setPointerCapture(event.pointerId)
    }

    function prepareDrag(allowed: boolean) {
      if (activePointer.value === null || press.value !== start) return
      if (!allowed) return cancelDrag()
      for (const item of nodes.value) {
        if (item.id === node.id || selectedNodes.value.has(item.id)) {
          dragGroup.set(item.id, { x: item.x, y: item.y })
        }
      }
      if (queuedMove) moveNode(node, queuedMove)
    }

    if (props.elementsSelectable && !selectedNodes.value.has(node.id)) {
      requestSelection(new Set([node.id]), new Set(), prepareDrag)
    } else {
      prepareDrag(true)
    }
  }

  const dragBounds = computed(() => {
    const bounds = props.nodeBounds
    if (bounds === 'unbounded') return null
    if (typeof bounds === 'object' && bounds && [bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite)
      && bounds.width > 0 && bounds.height > 0) return bounds
    return visibleArea.value
  })

  function* dragRects() {
    for (const [id, origin] of dragGroup) yield { ...origin, ...state.nodeSize(id) }
  }

  function moveNode(node: FlowNode, event: PointerEvent) {
    if (activePointer.value !== event.pointerId || press.value?.nodeId !== node.id) return

    queuedMove = event
    if (pending.value) {
      suppressClick.value = true
      return
    }
    const { pointerStart } = press.value
    const x = (event.clientX - pointerStart.x) / zoom.value
    const y = (event.clientY - pointerStart.y) / zoom.value
    if (x || y) suppressClick.value = true
    const { dx, dy } = constrainDrag(x, y, dragRects(), dragBounds.value)
    if (lastDrag) return applyDrag(node, dx, dy)
    if (!dx && !dy) return
    const group = { node, nodes: nodes.value.filter(item => dragGroup.has(item.id)) }
    return check('beforeDrag', group, allowed => {
      if (!allowed || !canDrag.value) return cancelDrag()
      lastDrag = group
      emit('node-drag-start', group)
      if (queuedMove && queuedMove !== event) moveNode(node, queuedMove)
      else applyDrag(node, dx, dy)
    })
  }

  function applyDrag(node: FlowNode, dx: number, dy: number) {
    const moved: FlowNode[] = []
    nodes.value = nodes.value.map(node => {
      const origin = dragGroup.get(node.id)
      if (!origin) return node
      const updated = { ...node, x: origin.x + dx, y: origin.y + dy }
      moved.push(updated)
      return updated
    })
    lastDrag = { node: moved.find(item => item.id === node.id)!, nodes: moved }
    emit('node-drag', lastDrag)
  }

  function endDrag(event: PointerEvent) {
    if (activePointer.value !== event.pointerId) return
    const result = lastDrag
    cancelDrag()
    if (result && event.type === 'pointerup') emit('node-drag-stop', result)
  }

  function cancelDrag() {
    activePointer.value = null
    queuedMove = null
    lastDrag = null
    dragGroup.clear()
    if (pending.value === 'beforeDrag') cancelPending()
  }

  return { press, recordPress, moveNode, endDrag }
}
