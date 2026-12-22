import { computed, ref, toRaw, watch, watchEffect } from 'vue'
import type { FlowEdge, Rect } from '../types.js'
import type { FlowState } from './useFlowState.js'

function sameMembers<T>(current: Set<T>, previous: Set<T>) {
  return current.size === previous.size && [...current].every(item => previous.has(item))
}

function toggle<T>(set: Set<T>, item: T) {
  if (set.has(item)) set.delete(item)
  else set.add(item)
}

export function useSelection(state: FlowState) {
  const { nodes, edges, byId, props, emit, canvas, canStart, canWrite, canSelect, placing, check } = state

  const selectedNodes = ref(new Set<string>())
  const selectedEdges = ref(new Set<FlowEdge>())

  const selectable = (edge: FlowEdge) => !byId.value.get(edge.source)?.hidden && !byId.value.get(edge.target)?.hidden
    && (state.edgeOptions(edge).selectable ?? props.elementsSelectable)
  const deletable = (edge: FlowEdge) => state.edgeOptions(edge).deletable !== false
  const deletableEdges = computed(() => [...selectedEdges.value].filter(deletable))
  const deletableIds = computed(() => [...selectedNodes.value].filter(id => byId.value.get(id)?.deletable !== false))
  const canDelete = computed(() => canWrite() && (deletableIds.value.length > 0 || deletableEdges.value.length > 0))

  watchEffect(() => {
    for (const id of selectedNodes.value) {
      const node = byId.value.get(id)
      if (!node || !canSelect(node)) selectedNodes.value.delete(id)
    }
  })
  watch(() => edges.value.map(edge => ({ edge, enabled: selectable(edge), selected: edge.selected })), entries => {
    // * v-model 回传的边可能是原始对象的响应式代理。
    const current = new Set(entries.map(({ edge }) => toRaw(edge)))
    for (const edge of selectedEdges.value) {
      if (!current.has(toRaw(edge))) selectedEdges.value.delete(edge)
    }
    for (const { edge, enabled, selected } of entries) {
      if (!enabled || selected === false) selectedEdges.value.delete(edge)
      else if (selected) selectedEdges.value.add(edge)
    }
  }, { immediate: true })

  // * Vue batches clear + add so consumers see only the final selection of a gesture.
  watch(() => [new Set(selectedNodes.value), new Set(selectedEdges.value)] as const, ([ids, links], [oldIds, oldLinks]) => {
    if (sameMembers(ids, oldIds) && sameMembers(links, oldLinks)) return
    emit('selection-change', {
      nodes: nodes.value.filter(node => ids.has(node.id)),
      edges: edges.value.filter(edge => links.has(edge)),
    })
  })

  function requestSelection(ids: Set<string>, links: Set<FlowEdge>, done: (allowed: boolean) => void = () => {}) {
    if (sameMembers(ids, selectedNodes.value) && sameMembers(links, selectedEdges.value)) return done(true)
    const selection = {
      nodes: nodes.value.filter(node => ids.has(node.id)),
      edges: edges.value.filter(edge => links.has(edge)),
    }
    check('beforeSelect', selection, allowed => {
      if (allowed) {
        selectedNodes.value = ids
        // * 只回写显式声明 selected 的边，保留原有非受控边的数据结构。
        if (edges.value.some(edge => edge.selected != null && edge.selected !== links.has(edge))) {
          edges.value = edges.value.map(edge => {
            if (edge.selected == null || edge.selected === links.has(edge)) return edge
            const next = { ...edge, selected: links.has(edge) }
            links.delete(edge)
            if (next.selected) links.add(next)
            return next
          })
        }
        selectedEdges.value = links
      }
      done(allowed)
    })
  }

  function toggleNode(id: string) {
    const ids = new Set(selectedNodes.value)
    toggle(ids, id)
    requestSelection(ids, new Set(selectedEdges.value))
  }

  function selectInBox({ x, y, width, height }: Rect, additive: boolean) {
    const ids = new Set(additive ? selectedNodes.value : [])
    const links = new Set(additive ? selectedEdges.value : [])
    for (const node of nodes.value) {
      if (!canSelect(node)) continue
      const size = state.nodeSize(node.id)
      if (node.x >= x && node.y >= y && node.x + size.width <= x + width && node.y + size.height <= y + height) {
        ids.add(node.id)
      }
    }
    for (const edge of edges.value) {
      if (selectable(edge) && ids.has(edge.source) && ids.has(edge.target)) links.add(edge)
    }
    requestSelection(ids, links)
  }

  function selectEdge(edge: FlowEdge, event: PointerEvent) {
    if (!selectable(edge) || !canStart(event) || placing.value) return
    canvas.value?.focus({ preventScroll: true })
    const additive = event.metaKey || event.ctrlKey
    const links = new Set(additive ? selectedEdges.value : [])
    toggle(links, edge)
    requestSelection(new Set(additive ? selectedNodes.value : []), links)
  }

  function deleteSelection() {
    if (!canDelete.value) return
    return removeItems(new Set(deletableIds.value), new Set(deletableEdges.value))
  }

  function removeItems(removed: Set<string>, selected: Set<FlowEdge>) {
    const deletedNodes = nodes.value.filter(node => removed.has(node.id))
    if (deletedNodes.some(node => node.deletable === false)) return false
    // * 删节点时级联清理关联边，避免悬空引用。
    if ([...selected].some(edge => !deletable(edge))) return false
    const deletedEdges = edges.value.filter(edge =>
      selected.has(edge) || removed.has(edge.source) || removed.has(edge.target)
    )
    const links = new Set(deletedEdges)
    return check('beforeDelete', { nodes: [...deletedNodes], edges: [...deletedEdges] }, allowed => {
      if (!allowed || !canWrite()) return false
      if (links.size) edges.value = edges.value.filter(edge => !links.has(edge))
      if (removed.size) nodes.value = nodes.value.filter(node => !removed.has(node.id))
      for (const id of removed) selectedNodes.value.delete(id)
      for (const edge of links) selectedEdges.value.delete(edge)
      emit('delete', { nodes: deletedNodes, edges: deletedEdges })
      return true
    })
  }

  return { selectedNodes, selectedEdges, requestSelection, toggleNode, selectInBox, selectEdge, canDelete, deleteSelection, removeItems }
}

export type Selection = ReturnType<typeof useSelection>
