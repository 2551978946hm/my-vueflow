import { computed, ref, type Ref } from 'vue'
import { edgeGeometry, findPort, layoutHandles } from '../core/geometry.js'
import type { FlowEdge, HandleProps, HandleType } from '../types.js'
import type { FlowState } from './useFlowState.js'

export function useEdgeLayout({ nodes, edges, byId, nodeSize }: FlowState, selectedEdges: Ref<Set<FlowEdge>>) {
  const registry = ref(new Map<string, Set<HandleProps>>())
  const ports = computed(() => new Map(nodes.value.map(node => [
    node.id, layoutHandles(Array.from(registry.value.get(node.id) ?? []), nodeSize(node.id)),
  ])))

  function endpoint(nodeId: string, type: HandleType, handleId?: string) {
    const node = byId.value.get(nodeId)
    const port = findPort(ports.value.get(nodeId), type, handleId)
    if (!node || !port) return null
    return { ...port, x: node.x + port.x, y: node.y + port.y }
  }

  function edgeKey(edge: FlowEdge) {
    const source = findPort(ports.value.get(edge.source), 'source', edge.sourceHandle)
    const target = findPort(ports.value.get(edge.target), 'target', edge.targetHandle)
    return JSON.stringify([edge.source, source?.id ?? edge.sourceHandle, edge.target, target?.id ?? edge.targetHandle])
  }

  const lines = computed(() => edges.value.flatMap(edge => {
    const source = endpoint(edge.source, 'source', edge.sourceHandle)
    const target = endpoint(edge.target, 'target', edge.targetHandle)
    if (!source || !target) return []
    return [{ id: edgeKey(edge), edge, ...edgeGeometry(source, target, selectedEdges.value.has(edge)) }]
  }))

  const labeledLines = computed(() => lines.value.filter(line => line.edge.label?.trim()))

  return { registry, ports, endpoint, edgeKey, lines, labeledLines }
}
