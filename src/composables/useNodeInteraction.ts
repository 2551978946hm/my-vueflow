import { computed } from 'vue'
import { ancestors, limitMove, moveNodes } from '../core/nodeLayout.js'
import type { FlowNode } from '../types.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

const directions: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
}

export function useNodeInteraction(state: FlowState, selection: Selection) {
  const { absolute, props, nodes, check, canWrite, canDrag, canSelect, nodeSize, visibleArea, viewApi } = state
  const selected = computed(() => selection.currentSelection.value.nodes)
  const groupAnchor = computed(() => selected.value.find(canDrag))
  const groupBounds = computed(() => selected.value.length > 1 && viewApi.getNodesBounds(selected.value))

  function focusNode(node: FlowNode) {
    if (!props.autoPanOnNodeFocus || state.busy.value) return
    const { x, y } = absolute.value.get(node.id)!
    const { width, height } = nodeSize(node.id)
    const area = visibleArea.value
    if (x < area.x || y < area.y || x + width > area.x + area.width || y + height > area.y + area.height) {
      viewApi.setCenter(x + width / 2, y + height / 2)
    }
  }

  function nodeKey(node: FlowNode, event: KeyboardEvent) {
    if (selection.deleteKey(event)) return
    if (state.busy.value || state.placing.value || event.metaKey || event.ctrlKey || event.altKey) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (canSelect(node)) selection.toggleNode(node.id)
      return
    }
    const direction = directions[event.key]
    if (!direction || !canWrite() || !canDrag(node)) return
    event.preventDefault()
    const items = selection.selectedNodes.value.has(node.id) ? selected.value.filter(canDrag) : [node]
    const [sx, sy] = state.grid.value ?? [1, 1]
    const step = event.shiftKey ? 10 : 1
    check('beforeDrag', { node, nodes: items }, allowed => {
      if (!allowed || !canWrite()) return
      const origins = new Map(items.filter(n => !ancestors(n, state.byId.value).some(p => items.includes(p)))
        .map(n => [n.id, absolute.value.get(n.id)!]))
      const { dx, dy } = limitMove(direction[0] * sx * step, direction[1] * sy * step,
        origins, absolute.value, nodeSize, props.nodeBounds)
      nodes.value = moveNodes(nodes.value, origins, absolute.value, nodeSize, dx, dy)
    })
  }

  return { nodeKey, focusNode, groupAnchor, groupBounds }
}
