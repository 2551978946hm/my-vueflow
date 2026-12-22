import { computed, shallowReactive, type Ref } from 'vue'
import { routeEdge } from '../core/edgePaths.js'
import { findPort, layoutHandles } from '../core/geometry.js'
import type { FlowEdge, HandleProps, HandleType } from '../types.js'
import type { FlowState } from './useFlowState.js'

export function useEdgeLayout({ props, nodes, edges, byId, nodeSize, edgeOptions }: FlowState, selectedEdges: Ref<Set<FlowEdge>>) {
  const registry = shallowReactive(new Map<string, Set<HandleProps>>())
  const ports = computed(() => new Map(nodes.value.map(node => [
    node.id, layoutHandles(Array.from(registry.get(node.id) ?? []), nodeSize(node.id), node),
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
    if (byId.value.get(edge.source)?.hidden || byId.value.get(edge.target)?.hidden) return []
    const source = endpoint(edge.source, 'source', edge.sourceHandle)
    const target = endpoint(edge.target, 'target', edge.targetHandle)
    if (!source || !target) return []
    const selected = selectedEdges.value.has(edge)
    const options = edgeOptions(edge)
    const { type } = options
    const renderer = type && props.edgeTypes && Object.hasOwn(props.edgeTypes, type)
      ? props.edgeTypes[type] : undefined
    const { markers, controls, ...geometry } = routeEdge(source, target, selected, renderer ? {} : options)
    return [{
      markers, controls, options,
      id: edgeKey(edge), renderer,
      props: { edge, data: edge.data, source, target, selected, ...geometry },
    }]
  }))

  const labeledLines = computed(() => lines.value.filter(line => !line.renderer && line.props.edge.label?.trim()))

  return { registry, ports, endpoint, edgeKey, lines, labeledLines }
}
