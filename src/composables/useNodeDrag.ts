import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { FlowNode, NodeDrag, NodePress, Point } from '../types.js'
import { constrainDrag } from '../core/geometry.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

function edgeSpeed(overflow: number, step: number, previous: number) {
  if (Math.abs(overflow) < 1e-6 || overflow * step < 0) return 0
  if (!step) return previous
  return -Math.sign(overflow) * Math.min(600, 80 + Math.abs(overflow) * 13)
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
    speed = { x: 0, y: 0 }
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
      replayMove(node)
    }

    if (props.elementsSelectable && !selectedNodes.value.has(node.id)) {
      requestSelection(new Set([node.id]), new Set(), prepareDrag)
    } else {
      prepareDrag(true)
    }
  }

  const dragBounds = computed(() => {
    const bounds = props.nodeBounds
    if (typeof bounds === 'object' && bounds && [bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite)
      && bounds.width > 0 && bounds.height > 0) return bounds
    return visibleArea.value
  })

  function* dragRects() {
    for (const [id, origin] of dragGroup) yield { ...origin, ...state.nodeSize(id) }
  }

  function moveNode(node: FlowNode, event: PointerEvent) {
    if (activePointer.value !== event.pointerId || press.value?.nodeId !== node.id) return

    const { pointerStart } = press.value
    const stepX = event.clientX - (queuedMove?.clientX ?? pointerStart.x)
    const stepY = event.clientY - (queuedMove?.clientY ?? pointerStart.y)
    queuedMove = event
    if (pending.value) {
      suppressClick.value = true
      return
    }
    const x = (event.clientX - pointerStart.x) / zoom.value
    const y = (event.clientY - pointerStart.y) / zoom.value
    if (x || y) suppressClick.value = true
    const free = props.nodeBounds === 'unbounded'
    // * 用拖动开始时的视口计算整组选区的可用位移，避免自动平移改变触发边界。
    const bounds = free ? {
      ...visibleArea.value, x: -initialPan.x / zoom.value, y: -initialPan.y / zoom.value,
    } : dragBounds.value
    const { dx, dy } = constrainDrag(x, y, dragRects(), bounds)
    if (lastDrag) {
      if (free) {
        autoPan(
          node,
          edgeSpeed((x - dx) * zoom.value, stepX, speed.x),
          edgeSpeed((y - dy) * zoom.value, stepY, speed.y),
        )
      }
      return applyDrag(
        node,
        dx + (initialPan.x - pan.value.x) / zoom.value,
        dy + (initialPan.y - pan.value.y) / zoom.value,
      )
    }
    if (free ? !x && !y : !dx && !dy) return
    const group = { node, nodes: nodes.value.filter(item => dragGroup.has(item.id)) }
    return check('beforeDrag', group, allowed => {
      if (!allowed || !canDrag.value) return cancelDrag()
      lastDrag = group
      emit('node-drag-start', group)
      replayMove(node)
    })
  }

  function replayMove(node: FlowNode) {
    const event = queuedMove
    queuedMove = null
    if (event) moveNode(node, event)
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
