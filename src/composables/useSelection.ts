import { ancestors } from '../core/nodeLayout.js'
import { computed, ref, type Ref, toRaw, watch } from 'vue'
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
  const selectedEdges: Ref<Set<FlowEdge>> = ref(new Set<FlowEdge>())

  const selectable = (edge: FlowEdge) => !state.locked.value && !state.edgeOptions(edge).hidden
    && !state.absolute.value.get(edge.source)?.hidden && !state.absolute.value.get(edge.target)?.hidden
    && (state.edgeOptions(edge).selectable ?? props.elementsSelectable)
  const deletable = (edge: FlowEdge) => state.edgeOptions(edge).deletable !== false
  const deletableEdges = computed(() => [...selectedEdges.value].filter(deletable))
  const deletableIds = computed(() => [...selectedNodes.value].filter(id => byId.value.get(id)?.deletable !== false))
  const canDelete = computed(() => canWrite() && (deletableIds.value.length > 0 || deletableEdges.value.length > 0))

  watch(() => nodes.value.map(node => ({ id: node.id, enabled: canSelect(node), selected: node.selected })), entries => {
    const next = new Set<string>()
    for (const { id, enabled, selected } of entries) {
      if (enabled && (selected ?? selectedNodes.value.has(id))) next.add(id)
    }
    if (!sameMembers(next, selectedNodes.value)) selectedNodes.value = next
  }, { immediate: true })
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
        if (nodes.value.some(n => n.selected != null && n.selected !== ids.has(n.id))) {
          nodes.value = nodes.value.map(n => n.selected == null || n.selected === ids.has(n.id)
            ? n : { ...n, selected: ids.has(n.id) })
        }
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

  function inBox({ x, y, width, height }: Rect, additive: boolean): { ids: Set<string>, links: Set<FlowEdge> } {
    const ids = new Set(additive ? selectedNodes.value : [])
    const links = new Set(additive ? selectedEdges.value : [])
    for (const node of state.positioned.value) {
      if (!canSelect(node)) continue
      const size = state.nodeSize(node.id)
      if (props.selectionMode === 'partial'
        ? node.x < x + width && node.y < y + height && node.x + size.width > x && node.y + size.height > y
        : node.x >= x && node.y >= y && node.x + size.width <= x + width && node.y + size.height <= y + height) {
        ids.add(node.id)
      }
    }
    for (const edge of edges.value) {
      if (selectable(edge) && ids.has(edge.source) && ids.has(edge.target)) links.add(edge)
    }
    return { ids, links }
  }

  const currentSelection = computed(() => ({
    nodes: nodes.value.filter(n => selectedNodes.value.has(n.id)),
    edges: edges.value.filter(e => selectedEdges.value.has(e)),
  }))

  function selectEdge(edge: FlowEdge, event: PointerEvent | KeyboardEvent) {
    if (!selectable(edge) || ('button' in event ? !canStart(event) : state.busy.value) || placing.value) return
    if ('button' in event) canvas.value?.focus({ preventScroll: true })
    const additive = event.metaKey || event.ctrlKey
    const links = new Set(additive ? selectedEdges.value : [])
    toggle(links, edge)
    requestSelection(new Set(additive ? selectedNodes.value : []), links)
  }

  function deleteSelection() {
    if (!canDelete.value) return
    return removeItems(new Set(deletableIds.value), new Set(deletableEdges.value))
  }

  function deleteKey(event: KeyboardEvent) {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return false
    event.preventDefault()
    deleteSelection()
    return true
  }

  function edgeKeydown(edge: FlowEdge, event: KeyboardEvent) {
    if (deleteKey(event)) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      selectEdge(edge, event)
    }
  }

  function removeItems(removed: Set<string>, selected: Set<FlowEdge>) {
    for (const n of nodes.value) {
      if (ancestors(n, byId.value).some(parent => removed.has(parent.id))) removed.add(n.id)
    }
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

  return {
    selectedNodes, selectedEdges, requestSelection, toggleNode, inBox, currentSelection, selectEdge,
    canDelete, deleteSelection, removeItems, deleteKey, edgeKeydown,
  }
}

export type Selection = ReturnType<typeof useSelection>
