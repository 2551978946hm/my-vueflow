import { computed, nextTick, onBeforeUnmount, ref, shallowReactive, watchEffect } from 'vue'
import type { FlowNode, NodeDrag, NodePress, Point } from '../types.js'
import { constrainDrag } from '../core/geometry.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

export function useNodeDrag(state: FlowState, selection: Selection) {
  const {
    props, nodes, canvas, emit, activePointer, canStart, canSelect, canDrag, suppressClick,
    zoom, pan, translateTo, pending, check, cancelPending,
  } = state
  const { selectedNodes, requestSelection, toggleNode } = selection

  const press = ref<NodePress | null>(null)
  const dragGroup = shallowReactive(new Map<string, Point>())
  const dragging = ref(false)
  let lastDrag: NodeDrag | null = null
  let initialPan: Point
  let frame: number | undefined
  let lastTime: number | undefined
  let queuedMove: PointerEvent | null = null

  watchEffect(() => {
    if (activePointer.value === null || !press.value) return
    const pressed = state.byId.value.get(press.value.nodeId)
    if (!pressed || !canDrag(pressed)) return cancelDrag()
    for (const id of dragGroup.keys()) {
      const member = state.byId.value.get(id)
      if (!member || !canDrag(member)) return cancelDrag()
    }
  })

  function matchesWithin(event: MouseEvent, selector: string) {
    const target = event.target as Element | null
    try {
      const match = target?.closest?.(selector)
      return !!match && (event.currentTarget as Element).contains(match)
    } catch {
      return false
    }
  }

  function recordPress(node: FlowNode, event: PointerEvent) {
    if (!canStart(event)) return
    suppressClick.value = false
    if (matchesWithin(event, '.nodrag, input, textarea, select, button, [contenteditable="true"]')) return
    canvas.value?.focus({ preventScroll: true })
    if (event.metaKey || event.ctrlKey) {
      if (canSelect(node)) toggleNode(node.id)
      return
    }
    press.value = {
      nodeId: node.id,
      pointerStart: { x: event.clientX, y: event.clientY },
      nodeStart: { x: node.x, y: node.y },
    }
    emit('node-press', press.value)
    const start = press.value
    if (canDrag(node) && (!node.dragHandle || matchesWithin(event, node.dragHandle))) {
      initialPan = { ...pan.value }
      activePointer.value = event.pointerId
      const target = event.currentTarget as Element
      target.setPointerCapture(event.pointerId)
    }

    function prepareDrag(allowed: boolean) {
      if (activePointer.value === null || press.value !== start) return
      if (!allowed) return cancelDrag()
      const groupDrag = selectedNodes.value.has(node.id)
      for (const item of nodes.value) {
        if (item.id === node.id || (groupDrag && selectedNodes.value.has(item.id) && canDrag(item))) {
          dragGroup.set(item.id, { x: item.x, y: item.y })
        }
      }
      if (queuedMove) moveNode(node, queuedMove)
    }

    if (canSelect(node) && !selectedNodes.value.has(node.id)) {
      requestSelection(new Set([node.id]), new Set(), prepareDrag)
    } else {
      prepareDrag(true)
    }
  }

  const dragBounds = computed(() => {
    const bounds = props.nodeBounds
    if (typeof bounds === 'object' && bounds && [bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite)
      && bounds.width > 0 && bounds.height > 0) return bounds
    return null
  })

  function* dragRects() {
    for (const [id, origin] of dragGroup) yield { ...origin, ...state.nodeSize(id) }
  }

  function moveNode(node: FlowNode, event: PointerEvent) {
    if (activePointer.value !== event.pointerId || press.value?.nodeId !== node.id) return

    const { pointerStart } = press.value
    const distance = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y)
    if (!lastDrag && !suppressClick.value && distance <= Math.max(0, props.nodeDragThreshold ?? 1)) return
    queuedMove = event
    if (pending.value) {
      suppressClick.value = true
      return
    }
    // * 抵消拖动期间视口的累计平移，让抓取点跟随指针。
    const x = (event.clientX - pointerStart.x + initialPan.x - pan.value.x) / zoom.value
    const y = (event.clientY - pointerStart.y + initialPan.y - pan.value.y) / zoom.value
    if (x || y) suppressClick.value = true
    // * 只吸附按下的节点，组内成员共享同一个位移。
    const origin = press.value.nodeStart
    const snapped = state.snap({ x: origin.x + x, y: origin.y + y })
    const { dx, dy } = constrainDrag(snapped.x - origin.x, snapped.y - origin.y, dragRects(), dragBounds.value)
    if (lastDrag) return applyDrag(node, dx, dy)
    if (!dx && !dy) return
    const group = { node, nodes: nodes.value.filter(item => dragGroup.has(item.id)) }
    return check('beforeDrag', group, allowed => {
      if (!allowed || !canDrag(node)) return cancelDrag()
      dragging.value = true
      lastDrag = group
      emit('node-drag-start', group)
      if (queuedMove && queuedMove !== event) moveNode(node, queuedMove)
      else applyDrag(node, dx, dy)
    })
  }

  function stopAutoPan() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = lastTime = undefined
  }

  onBeforeUnmount(stopAutoPan)

  function edgeSpeed(position: number, size: number) {
    const margin = Math.min(40, size / 2)
    if (position < margin) return Math.min(1, (margin - position) / margin)
    if (position > size - margin) return -Math.min(1, (position - size + margin) / margin)
    return 0
  }

  function scheduleAutoPan(node: FlowNode, dx: number, dy: number) {
    if (!props.autoPanOnNodeDrag || !canvas.value || !queuedMove) return stopAutoPan()
    const { left, top, width, height } = canvas.value.getBoundingClientRect()
    if (!(width > 0 && height > 0)) return stopAutoPan()
    const vx = edgeSpeed(queuedMove.clientX - left, width)
    const vy = edgeSpeed(queuedMove.clientY - top, height)
    if (!vx && !vy) return stopAutoPan()
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = requestAnimationFrame(time => {
      frame = undefined
      if (!lastDrag || !canDrag(node) || !props.autoPanOnNodeDrag) return stopAutoPan()
      // * 以 60Hz 下每帧最多 15px 为基准，避免后台恢复时视图跳动。
      const step = (lastTime === undefined ? 15 : Math.min(32, time - lastTime) * 0.9) / zoom.value
      lastTime = time
      const next = constrainDrag(dx - vx * step, dy - vy * step, dragRects(), dragBounds.value)
      if (next.dx === dx && next.dy === dy) return stopAutoPan()
      // * 只平移节点在矩形内实际可移动的距离，保持 D3 变换与节点同步。
      const previous = pan.value
      translateTo(0, 0, [pan.value.x + (dx - next.dx) * zoom.value, pan.value.y + (dy - next.dy) * zoom.value])
      // * 受控视口要等父级回写。按实际平移量重算，避免触边后节点继续漂移。
      nextTick(() => {
        if (!queuedMove || !lastDrag || (previous.x === pan.value.x && previous.y === pan.value.y)) return
        moveNode(node, queuedMove)
      })
    })
  }

  function applyDrag(node: FlowNode, dx: number, dy: number) {
    scheduleAutoPan(node, dx, dy)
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
    stopAutoPan()
    activePointer.value = null
    queuedMove = null
    dragging.value = false
    lastDrag = null
    dragGroup.clear()
    if (pending.value === 'beforeDrag') cancelPending()
  }

  return { press, dragging, recordPress, moveNode, endDrag }
}
