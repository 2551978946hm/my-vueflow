import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { FlowNode, NodeDrag, NodePress, Point } from '../types.js'
import { constrainDrag } from '../core/geometry.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

function edgeSpeed(position: number, size: number) {
  const margin = Math.min(40, size / 2)
  const distance = Math.min(position, size - position)
  if (distance >= margin) return 0
  return (position < margin ? 1 : -1) * 600 * (1 - Math.max(0, distance) / margin)
}

export function useNodeDrag(state: FlowState, selection: Selection) {
  const {
    props, nodes, canvas, emit, activePointer, canStart, canDrag, suppressClick,
    pan, zoom, visibleArea, pending, check, cancelPending,
  } = state
  const { selectedNodes, requestSelection, toggleNode } = selection

  const press = ref<NodePress | null>(null)
  const dragGroup = new Map<string, Point>()
  let lastDrag: NodeDrag | null = null
  let queuedMove: PointerEvent | null = null

  let speed = { x: 0, y: 0 }
  let initialPan = pan.value
  let frame: number | undefined
  let lastTime: number | undefined

  function stopPan() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = lastTime = undefined
  }

  onBeforeUnmount(stopPan)
  watch(() => props.nodeBounds, stopPan)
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
    initialPan = { ...pan.value }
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
    let x = event.clientX - pointerStart.x
    let y = event.clientY - pointerStart.y
    if (x || y) suppressClick.value = true
    if (props.nodeBounds === 'unbounded' && canvas.value) {
      const { left, top, width, height } = canvas.value.getBoundingClientRect()
      if (width > 0 && height > 0) {
        const px = event.clientX - left
        const py = event.clientY - top
        // * 指针离开画布后，抓取点停在边缘，由视口平移继续拖动。
        x = left + Math.max(0, Math.min(width, px)) - pointerStart.x
        y = top + Math.max(0, Math.min(height, py)) - pointerStart.y
        if (lastDrag) autoPan(node, edgeSpeed(px, width), edgeSpeed(py, height))
      }
    }
    // * 松手前始终按同一拖动起点计算，抵消视口累计平移。
    const { dx, dy } = constrainDrag(
      (x + initialPan.x - pan.value.x) / zoom.value,
      (y + initialPan.y - pan.value.y) / zoom.value,
      dragRects(), dragBounds.value,
    )
    if (lastDrag) return applyDrag(node, dx, dy)
    if (!dx && !dy) return
    const group = { node, nodes: nodes.value.filter(item => dragGroup.has(item.id)) }
    return check('beforeDrag', group, allowed => {
      if (!allowed || !canDrag.value) return cancelDrag()
      lastDrag = group
      emit('node-drag-start', group)
      if (queuedMove) moveNode(node, queuedMove)
    })
  }

  function autoPan(node: FlowNode, x: number, y: number) {
    if (!x && !y) return stopPan()
    speed = { x, y }
    if (frame !== undefined) return
    frame = requestAnimationFrame(time => {
      frame = undefined
      if (!lastDrag || !queuedMove || !canDrag.value || props.nodeBounds !== 'unbounded') return
      const seconds = lastTime === undefined ? 1 / 60 : Math.min(32, time - lastTime) / 1000
      lastTime = time
      pan.value = { x: pan.value.x + speed.x * seconds, y: pan.value.y + speed.y * seconds }
      moveNode(node, queuedMove)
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
    stopPan()
    activePointer.value = null
    queuedMove = null
    lastDrag = null
    dragGroup.clear()
    if (pending.value === 'beforeDrag') cancelPending()
  }

  return { press, recordPress, moveNode, endDrag }
}
