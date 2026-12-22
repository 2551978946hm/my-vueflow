# TypeScript 类型

<PlaygroundLink example="basic" />

## 类型索引

| 用途 | 导出类型 |
| --- | --- |
| 坐标与视图 | `Point`、`Rect`、`Viewport`、`ViewportOptions`、`ViewportSource`、`FitViewOptions`、`FitBoundsOptions`、`BoundsOptions`、`NodeBounds`、`SnapGrid`、`CoordinateExtent` |
| 节点与连线 | `FlowNode`、`NodeProps`、`FlowEdge`、`EdgeProps`、`EdgeEndpoint`、`BaseEdgeProps`、`Connection`、`ConnectionQuery`、`ConnectionLineProps`、`PathOptions`、`EdgeKey`、`NodePatch`、`EdgePatch`、`EdgeOptions`、`EdgeMarker` |
| 交互 | `NodePress`、`NodeDrag`、`FlowSelection`、`BeforeHook` |
| 组件 | `FlowOptions`、`MyVueFlowProps`、`MyVueFlowInstance`、`MyVueFlowEvents`、`MyVueFlowSlots`、`MyVueFlowListeners`、`ToolbarProps` |
| 端口与面板 | `HandleProps`、`HandleOptions`、`ConnectionValidator`、`HandleType`、`HandlePosition`、`PanelPosition`、`BackgroundVariant`、`BackgroundProps`、`MiniMapProps`、`ControlsProps`、`PanelProps`、`PanelSide`、`PanelSlots`、`PanelToggleProps` |

## TypeScript

库和 Playground 使用严格模式的 TypeScript。组件、事件与公共方法共用[源码类型](https://github.com/2551978946hm/my-vueflow/blob/main/src/types.ts)，构建时由 `vue-tsc` 自动生成以 `dist/index.d.ts` 为入口的类型声明。从包入口导入组件和类型即可使用，无需额外安装类型包。以下示例适用于已接入本地构建包的 Vue 项目。

```vue
<script setup lang="ts">
import { ref } from 'vue'
import {
  MyVueFlow,
  type FlowNode,
  type FlowEdge,
  type MyVueFlowInstance,
  type MyVueFlowEvents,
  type MyVueFlowProps,
} from 'my-vueflow'
import 'my-vueflow/style.css'

const flow = ref<MyVueFlowInstance | null>(null)
const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 20, y: 60 },
  { id: 'b', type: 'end', x: 280, y: 60 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
const beforeDelete: MyVueFlowProps['beforeDelete'] = ({ nodes }) => nodes.length <= 1

function onDragStop({ node }: MyVueFlowEvents['node-drag-stop'][0]) {
  console.log(node.id, node.x, node.y)
}
</script>

<template>
  <MyVueFlow
    ref="flow"
    v-model:nodes="nodes"
    v-model:edges="edges"
    :before-delete="beforeDelete"
    @node-drag-stop="onDragStop"
  />
  <button @click="flow?.fitView({ padding: 24 })">适应视图</button>
</template>
```

| 范围 | 主要类型 |
| --- | --- |
| 图数据 | `FlowNode<Data>`、`FlowEdge<Data>`、`Connection`、`EdgeKey`、`NodePatch`、`EdgePatch`、`EdgeOptions`、`EdgeMarker` |
| 组件与插槽 | `MyVueFlowProps`、`NodeProps<Data>`、`HandleProps`、`HandleOptions`、`ConnectionValidator`、`HandleType`、`HandlePosition`、`MyVueFlowSlots`、`ToolbarProps` |
| 可选画布组件 | `BackgroundProps`、`BackgroundVariant`、`MiniMapProps`、`ControlsProps`、`PanelProps`、`PanelSide`、`PanelSlots`、`PanelToggleProps`、`PanelPosition` |
| 事件与钩子 | `MyVueFlowEvents`（事件名到参数元组）、`MyVueFlowListeners`、`NodePress`、`NodeDrag`、`FlowSelection`、`BeforeHook<T>` |
| 坐标与视图 | `Point`、`Rect`、`NodeBounds`、`Viewport`、`FitViewOptions` |
| 组件实例 | `MyVueFlowInstance` 覆盖全部公开方法，也可以使用 `InstanceType<typeof MyVueFlow>` |

业务数据默认是 `unknown`。自定义组件可用 `defineProps<NodeProps<{ owner: string }>>()` 声明自己的数据结构，见 [审核节点示例](https://github.com/2551978946hm/my-vueflow/blob/main/tests/types/ReviewNode.vue)。`getNode` 和 `getEdge` 未找到时返回 `undefined`，`connect-end` 在取消时传入 `null`，调用方需处理这些情况。

运行 `pnpm run typecheck` 会检查源码、Playground、构建配置和测试代码，并通过构建后的包入口检查 [TypeScript 用例](https://github.com/2551978946hm/my-vueflow/blob/main/tests/types/public-api.ts) 和 [Vue 模板](https://github.com/2551978946hm/my-vueflow/blob/main/tests/types/Consumer.vue)。运行 `pnpm test` 可执行 TypeScript 测试，建议使用 Node.js 22.18+ 或 24+。
