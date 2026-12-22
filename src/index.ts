import Flow from './MyVueFlow.vue'
import type { MyVueFlowListeners } from './types.js'

// * 保留渲染函数中 onNodeClick 等驼峰监听器的类型推断。
type FlowWithListeners = new () => InstanceType<typeof Flow> & { $props: MyVueFlowListeners }
export const MyVueFlow: typeof Flow & FlowWithListeners = Flow
export { default as BaseEdge } from './edges/BaseEdge.vue'
export { default as Handle } from './nodes/Handle.js'
export { default as Background } from './panels/Background.vue'
export { default as MiniMap } from './panels/MiniMap.vue'
export { default as Controls } from './panels/Controls.vue'
export { default as Panel } from './panels/Panel.vue'
export type * from './types.js'
export { getEdgePath, routeEdge } from './core/edgePaths.js'
export { default as NodeResizer } from './panels/NodeResizer.vue'
export { default as NodeToolbar } from './panels/NodeToolbar.vue'
export { default as EdgeToolbar } from './panels/EdgeToolbar.vue'
