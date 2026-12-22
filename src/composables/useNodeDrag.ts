import { ref, shallowReactive, watchEffect } from 'vue'
import type { FlowNode, NodeDrag, NodePress, Point } from '../types.js'
import { ancestors, limitMove, moveNodes } from '../core/nodeLayout.js'
import { useAutoPan } from './useAutoPan.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

export function useNodeDrag(state: FlowState, selection: Selection) {
  const {
    props, nodes, canvas, emit, activePointer, canStart, canSelect, canDrag, suppressClick,
    zoom, pan, pending, check, cancelPending,
  } = state
  const { selectedNodes, requestSelection, toggleNode } = selection

  const press = ref<NodePress | null>(null)
  const dragGroup = shallowReactive(new Map<string, Point>())
  const dragging = ref(false)
  let lastDrag: NodeDrag | null = null
  let initialPan: Point
  const autoPan = useAutoPan(state)
  const origins = new Map<string, Point>()
  let fromSelection = false
  let pendingClick: string | undefined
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

  function recordPress(node: FlowNode, event: PointerEvent, group = false) {
    if (!canStart(event)) return
    suppressClick.value = false
    if (matchesWithin(event, '.nodrag, input, textarea, select, button, [contenteditable="true"]')) return
    canvas.value?.focus({ preventScroll: true })
    if (event.metaKey || event.ctrlKey) {
      if (canSelect(node)) toggleNode(node.id)
      return
    }
    fromSelection = group
    press.value = {
      nodeId: node.id,
      pointerStart: { x: event.clientX, y: event.clientY },
      nodeStart: { x: node.x, y: node.y },
    }
    emit('node-press', press.value)
    const start = press.value
    if (canDrag(node) && (group || !node.dragHandle || matchesWithin(event, node.dragHandle))) {
      initialPan = { ...pan.value }
      activePointer.value = event.pointerId
      const target = event.currentTarget as Element
      // * 回放合成的指针事件没有浏览器分配的活动指针，后续事件由回放方直接派发。
      if (event.isTrusted !== false) target.setPointerCapture(event.pointerId)
    } else {
      press.value = null
    }

    function prepareDrag(allowed: boolean) {
      if (activePointer.value === null || press.value !== start) return
      if (!allowed) return cancelDrag()
      const groupDrag = selectedNodes.value.has(node.id)
      for (const item of nodes.value) {
        if (item.id === node.id || (groupDrag && selectedNodes.value.has(item.id) && canDrag(item))) {
          const { x, y } = state.absolute.value.get(item.id)!
          dragGroup.set(item.id, { x, y })
        }
      }
      for (const [id, point] of dragGroup) {
        if (!ancestors(state.byId.value.get(id)!, state.byId.value).some(p => dragGroup.has(p.id))) origins.set(id, point)
      }
      if (queuedMove) moveNode(node, queuedMove)
    }

    if (canSelect(node) && !selectedNodes.value.has(node.id)) {
      if (!props.selectNodesOnDrag && activePointer.value !== null) {
        pendingClick = node.id
        prepareDrag(true)
      } else requestSelection(new Set([node.id]), new Set(), prepareDrag)
    } else {
      prepareDrag(true)
    }
  }

  function limit(dx: number, dy: number) {
    return limitMove(dx, dy, origins, state.absolute.value, state.nodeSize, props.nodeBounds)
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
    const origin = dragGroup.get(node.id) ?? press.value.nodeStart
    const snapped = state.snap({ x: origin.x + x, y: origin.y + y })
    const { dx, dy } = limit(snapped.x - origin.x, snapped.y - origin.y)
    if (lastDrag) return applyDrag(node, dx, dy)
    if (!dx && !dy) return
    const group = { node, nodes: nodes.value.filter(item => dragGroup.has(item.id)) }
    return check('beforeDrag', group, allowed => {
      if (!allowed || !canDrag(node)) return cancelDrag()
      dragging.value = true
      lastDrag = group
      emit('node-drag-start', group)
      if (fromSelection || group.nodes.length > 1) emit('selection-drag-start', group)
      if (queuedMove && queuedMove !== event) moveNode(node, queuedMove)
      else applyDrag(node, dx, dy)
    })
  }

  function scheduleAutoPan(node: FlowNode, dx: number, dy: number) {
    if (!props.autoPanOnNodeDrag || !queuedMove) return autoPan.stop()
    autoPan.schedule(queuedMove, () => {
      if (queuedMove && lastDrag && canDrag(node)) moveNode(node, queuedMove)
    }, (x, y) => {
      const next = limit(dx - x / zoom.value, dy - y / zoom.value)
      return { x: (dx - next.dx) * zoom.value, y: (dy - next.dy) * zoom.value }
    })
  }

  function applyDrag(node: FlowNode, dx: number, dy: number) {
    scheduleAutoPan(node, dx, dy)
    const updated = moveNodes(nodes.value, origins, state.absolute.value, state.nodeSize, dx, dy)
    const moved = updated.filter(n => dragGroup.has(n.id))
    nodes.value = updated
    lastDrag = { node: moved.find(item => item.id === node.id)!, nodes: moved }
    emit('node-drag', lastDrag)
    if (fromSelection || moved.length > 1) emit('selection-drag', lastDrag)
  }

  function endDrag(event: PointerEvent) {
    if (!press.value || activePointer.value !== event.pointerId) return
    const result = lastDrag
    const click = pendingClick
    cancelDrag()
    if (event.type !== 'pointerup') return
    if (result) {
      emit('node-drag-stop', result)
      if (fromSelection || result.nodes.length > 1) emit('selection-drag-stop', result)
    } else if (click && !suppressClick.value) requestSelection(new Set([click]), new Set())
  }

  function cancelDrag() {
    press.value = null
    autoPan.stop()
    pendingClick = undefined
    origins.clear()
    activePointer.value = null
    queuedMove = null
    dragging.value = false
    lastDrag = null
    dragGroup.clear()
    if (pending.value === 'beforeDrag') cancelPending()
  }

  return { press, dragGroup, dragging, recordPress, moveNode, endDrag }
}
