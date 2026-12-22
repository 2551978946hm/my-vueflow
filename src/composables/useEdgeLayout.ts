import { routeProbeKey } from './routeProbe.js'
import { computed, inject, shallowReactive, ref, type Ref } from 'vue'
import { routeEdge } from '../core/edgePaths.js'
import { findPort, layoutHandles } from '../core/geometry.js'
import type { FlowEdge, HandleProps, HandleType, ConnectionQuery } from '../types.js'
import type { FlowState } from './useFlowState.js'

export function useEdgeLayout({ props, nodes, edges, absolute: byId, nodeSize, edgeOptions }: FlowState, selectedEdges: Ref<Set<FlowEdge>>) {
  const countRoute = inject(routeProbeKey, null)
  const registry = shallowReactive(new Map<string, Set<HandleProps>>())
  const revision = ref(0)
  const anonymousKeys = new WeakMap<FlowEdge, number>()
  let sequence = 0
  function renderKey(edge: FlowEdge) {
    if (edge.id != null) return 'id:' + edge.id
    if (!props.allowDuplicateConnections) return edgeKey(edge)
    if (!anonymousKeys.has(edge)) anonymousKeys.set(edge, ++sequence)
    return 'edge:' + anonymousKeys.get(edge)
  }
  function updateNodeInternals(id: string) {
    if (byId.value.has(id)) revision.value++
  }
  const ports = computed(() => {
    void revision.value
    return new Map(nodes.value.map(node => {
      const handles = Array.from(registry.get(node.id) ?? [])
      const laidOut = layoutHandles(handles, nodeSize(node.id), node)
      // * 仅单端口可以省略 ID，重复 ID 无法稳定解析。
      return [node.id, laidOut.filter(port => {
        const same = laidOut.filter(p => p.type === port.type)
        return same.length === 1 || (!!port.id && same.filter(p => p.id === port.id).length === 1)
      })]
    }))
  })

  function endpoint(nodeId: string, type: HandleType, handleId?: string) {
    const node = byId.value.get(nodeId)
    const port = findPort(ports.value.get(nodeId), type, handleId)
    if (!node || !port) return null
    return { ...port, x: node.x + port.x, y: node.y + port.y }
  }

  function edgeKey(edge: FlowEdge) {
    const source = findPort(ports.value.get(edge.source), edge.sourceHandleType ?? 'source', edge.sourceHandle)
    const target = findPort(ports.value.get(edge.target), edge.targetHandleType ?? 'target', edge.targetHandle)
    return JSON.stringify([edge.source, source?.id ?? edge.sourceHandle, edge.target, target?.id ?? edge.targetHandle,
      edge.sourceHandleType ?? 'source', edge.targetHandleType ?? 'target'])
  }

  function getConnections({ nodeId, type, handleId }: ConnectionQuery) {
    return edges.value.filter(edge => (['source', 'target'] as const).some(end => {
      const role = edge[`${end}HandleType`] ?? end
      const handle = edge[`${end}Handle`]
      return edge[end] === nodeId && (!type || type === role)
        && (handleId == null || (handle ?? endpoint(nodeId, role)?.id) === handleId)
    }))
  }

  const lines = computed(() => edges.value.flatMap(edge => {
    if (edgeOptions(edge).hidden || byId.value.get(edge.source)?.hidden || byId.value.get(edge.target)?.hidden) return []
    const source = endpoint(edge.source, edge.sourceHandleType ?? 'source', edge.sourceHandle)
    const target = endpoint(edge.target, edge.targetHandleType ?? 'target', edge.targetHandle)
    if (!source || !target) return []
    const selected = selectedEdges.value.has(edge)
    const options = edgeOptions(edge)
    const { type } = options
    const renderer = type && props.edgeTypes && Object.hasOwn(props.edgeTypes, type)
      ? props.edgeTypes[type] : undefined
    const loop = edge.source === edge.target
    const route = loop ? { ...options, type: 'smoothstep' } : renderer ? {} : options
    const loopBox = loop ? { ...byId.value.get(edge.source)!, ...nodeSize(edge.source) } : undefined
    countRoute?.()
    const { markers, controls, ...geometry } = routeEdge(source, target, selected, route, loopBox)
    return [{
      markers, options,
      controls: controls.map((control, index) => ({ ...control, type: index === 0 ? 'source' as const : 'target' as const })),
      id: renderKey(edge), renderer,
      props: { edge, data: edge.data, source, target, selected, ...geometry },
    }]
  }))

  const labeledLines = computed(() => lines.value.filter(line => !line.renderer && line.props.edge.label?.trim()))

  return { updateNodeInternals, getConnections, registry, ports, endpoint, edgeKey, lines, labeledLines }
}
