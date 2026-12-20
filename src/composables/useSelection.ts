import { computed, ref, watch, watchEffect } from 'vue'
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

  const deletableIds = computed(() => [...selectedNodes.value].filter(id => byId.value.get(id)?.deletable !== false))
  const canDelete = computed(() => canWrite() && (deletableIds.value.length > 0 || selectedEdges.value.size > 0))

  watchEffect(() => {
    if (!props.elementsSelectable) selectedEdges.value.clear()
    for (const id of selectedNodes.value) {
      const node = byId.value.get(id)
      if (!node || !canSelect(node)) selectedNodes.value.delete(id)
    }
  })
  watch(() => new Set(edges.value), current => {
    for (const edge of selectedEdges.value) {
      if (!current.has(edge)) selectedEdges.value.delete(edge)
    }
  })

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
    if (props.elementsSelectable) {
      for (const edge of edges.value) {
        if (ids.has(edge.source) && ids.has(edge.target)) links.add(edge)
      }
    }
    requestSelection(ids, links)
  }

  function selectEdge(edge: FlowEdge, event: PointerEvent) {
    if (!props.elementsSelectable || !canStart(event) || placing.value) return
    canvas.value?.focus({ preventScroll: true })
    const additive = event.metaKey || event.ctrlKey
    const links = new Set(additive ? selectedEdges.value : [])
    toggle(links, edge)
    requestSelection(new Set(additive ? selectedNodes.value : []), links)
  }

  function deleteSelection() {
    if (!canDelete.value) return
    return removeItems(new Set(deletableIds.value), new Set(selectedEdges.value))
  }

  function removeItems(removed: Set<string>, selected: Set<FlowEdge>) {
    const deletedNodes = nodes.value.filter(node => removed.has(node.id))
    if (deletedNodes.some(node => node.deletable === false)) return false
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
