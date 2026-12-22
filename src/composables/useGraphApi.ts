import { ancestors } from '../core/nodeLayout.js'
import { nextTick, onBeforeUnmount, type Ref } from 'vue'
import type { FlowNode, FlowEdge, EdgeKey, EdgePatch, NodePatch } from '../types.js'

interface GraphContext {
  nodes: Ref<FlowNode[]>
  edges: Ref<FlowEdge[]>
  byId: Ref<Map<string, FlowNode>>
  edgeKey: (edge: FlowEdge) => string
  canWrite: () => boolean
  remove: (ids: Set<string>, edges: Set<FlowEdge>) => boolean | Promise<boolean>
  connect: (edge: FlowEdge, previous?: FlowEdge) => boolean | Promise<boolean>
  replaceEdge: (previous: FlowEdge, edge: FlowEdge) => void
}

const validId = (id: unknown): id is string => typeof id === 'string' && id.trim().length > 0
function validNode(node: FlowNode, lookup: Map<string, FlowNode>) {
  if (!validId(node?.id) || !Number.isFinite(node.x) || !Number.isFinite(node.y)) return false
  if ([node.width, node.height].some(n => n != null && (!Number.isFinite(n) || n <= 0))) return false
  if (!node.parentId) return true
  const parent = lookup.get(node.parentId)
  return !!parent && parent.id !== node.id && !ancestors(parent, lookup).some(n => n.id === node.id)
}
function copy<T extends object>(item: T): T
function copy<T extends object>(item: T | undefined): T | undefined
function copy<T extends object>(item: T | undefined) {
  return item && { ...item }
}

export function useGraphApi({ nodes, edges, byId, edgeKey, canWrite, remove, connect, replaceEdge }: GraphContext) {
  let mounted = true
  onBeforeUnmount(() => { mounted = false })

  // * A parent v-model update reaches the child on the next render. Serialize dependent writes.
  let tail: Promise<unknown> = Promise.resolve()
  function write(operation: () => boolean | Promise<boolean>) {
    if (!mounted || !canWrite()) return Promise.resolve(false)
    const result = tail.then(async () => {
      await nextTick()
      if (!mounted || !canWrite()) return false
      const changed = await operation()
      await nextTick()
      return changed === true
    })
    tail = result.catch(() => false)
    return result
  }

  function findEdge(key: EdgeKey) {
    const id = typeof key === 'string' ? key : key && 'id' in key ? key.id : undefined
    if (validId(id)) return edges.value.find(edge => edge.id === id)
    if (!key || typeof key === 'string' || !('source' in key) || !validId(key.source) || !validId(key?.target)) return
    const match = edgeKey(key)
    return edges.value.find(edge => edgeKey(edge) === match)
  }

  function addNode(node: FlowNode) {
    return write(() => {
      if (!validNode(node, byId.value) || byId.value.has(node.id)) return false
      nodes.value = [...nodes.value, copy(node)]
      return true
    })
  }

  function updateNode(id: string, patch: NodePatch) {
    return write(() => {
      const previous = byId.value.get(id)
      if (!previous || !patch) return false
      const node = { ...previous, ...patch }
      if (node.id !== id || !validNode(node, byId.value)) return false
      nodes.value = nodes.value.map(item => item.id === id ? node : item)
      return true
    })
  }

  function saveEdge(edge: FlowEdge, previous?: FlowEdge) {
    if (!edge || (edge.label != null && typeof edge.label !== 'string')) return false
    if (edge.id != null && (!validId(edge.id) || edges.value.some(item => item !== previous && item.id === edge.id))) return false
    if (previous && edgeKey(previous) === edgeKey(edge)) {
      replaceEdge(previous, edge)
      return true
    }
    return connect(edge, previous)
  }

  function updateEdge(key: EdgeKey, patch: EdgePatch) {
    return write(() => {
      const previous = findEdge(key)
      if (!previous || !patch) return false
      const edge = { ...previous, ...patch }
      if (previous.id != null && edge.id !== previous.id) return false
      return saveEdge(edge, previous)
    })
  }

  return {
    getNodes: () => nodes.value.map(item => copy(item)),
    getNode: (id: string) => copy(byId.value.get(id)),
    getEdges: () => edges.value.map(item => copy(item)),
    getEdge: (key: EdgeKey) => copy(findEdge(key)),
    addNode,
    updateNode,
    removeNode: (id: string) => write(() => byId.value.has(id) && remove(new Set([id]), new Set())),
    addEdge: (edge: FlowEdge) => write(() => saveEdge(copy(edge))),
    updateEdge,
    removeEdge: (key: EdgeKey) => write(() => {
      const edge = findEdge(key)
      return !!edge && remove(new Set(), new Set([edge]))
    }),
  }
}
