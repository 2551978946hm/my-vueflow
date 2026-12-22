import { onBeforeUnmount, watch } from 'vue'
import type { ConnectionQuery, FlowEdge } from '../types.js'
import type { FlowState } from './useFlowState.js'
import type { useGraphApi } from './useGraphApi.js'
import type { useEdgeLayout } from './useEdgeLayout.js'

export function useFlowApi(state: FlowState, graph: ReturnType<typeof useGraphApi>, layout: ReturnType<typeof useEdgeLayout>) {
  const { getConnections, updateNodeInternals } = layout
  const listeners = new Set<() => void>()
  onBeforeUnmount(() => listeners.forEach(stop => stop()))
  function onConnectionsChange(query: ConnectionQuery, callback: (edges: FlowEdge[]) => void) {
    const stop = watch(() => getConnections(query), (next, previous) => {
      if (next.length !== previous.length || next.some((edge, i) => edge !== previous[i])) callback(next)
    })
    listeners.add(stop)
    return () => { stop(); listeners.delete(stop) }
  }

  function reorder(id: string, direction: number) {
    const top = state.nodes.value.reduce((max, n) => Math.max(max, (n.zIndex ?? 0) * direction), 0)
    return graph.updateNode(id, { zIndex: direction * (top + 1) })
  }

  return {
    ...graph, ...state.viewApi, getConnections, onConnectionsChange, updateNodeInternals,
    get viewportInitialized() { return state.viewportInitialized.value },
    bringToFront: (id: string) => reorder(id, 1),
    sendToBack: (id: string) => reorder(id, -1),
    toObject() {
      const snapshot = { nodes: graph.getNodes(), edges: graph.getEdges(), viewport: state.viewApi.getViewport() }
      // * 快照遵循 JSON 导出语义，隔离节点和边嵌套的业务数据。
      return JSON.parse(JSON.stringify(snapshot)) as typeof snapshot
    },
  }
}
