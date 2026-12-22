# 连线与标签

从实心输出拖到空心输入创建一条有向连线。默认拒绝自连接和相同端口组合的重复连接，可按需[放开限制](../api/handle.md)。不同输出可以连向相同目标。

## 给分支命名

审核节点可以把两个出口分别命名为 pass 和 retry，连线用 `sourceHandle` 选择出口，用 `targetHandle` 指明输入。省略时选择对应方向的第一个端口。

### 连线文字标签

为连线设置可选的字符串 `label`，文字会显示在贝塞尔曲线上，并随节点拖动、画布平移和缩放更新。省略该字段或只填空白字符时不显示标签。

```js
const edges = ref([
  { source: 'start', target: 'review', targetHandle: 'in', label: '提交' },
  { source: 'review', sourceHandle: 'pass', target: 'end', label: '通过' },
])
```

点击标签可选中对应的连线。双击连线或标签会触发 `edge-dblclick`，由应用决定如何编辑。审批流程中可在弹窗中修改文字，清空后保存即可移除标签并保留连线。

[修改连线标签](../examples/labels.md) · [端口规则](../api/handle.md)

## 自定义连线

在父组件中注册 Vue 组件。下面的配置只改变 `type` 为 `approval` 的连线，可以和默认连线混用。

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, type FlowEdge, type FlowNode } from 'my-vueflow'
import ApprovalEdge from './ApprovalEdge.vue'

const edgeTypes = { approval: ApprovalEdge }
const nodes = ref<FlowNode[]>([
  { id: 'a', x: 20, y: 20 },
  { id: 'b', x: 300, y: 120 },
])
const edges = ref<FlowEdge[]>([
  { source: 'a', target: 'b', type: 'approval', label: '通过' },
])
</script>

<template>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" :edge-types="edgeTypes" />
</template>
```

在 ApprovalEdge.vue 中用 [BaseEdge](../api/base-edge.md) 复用默认路径、箭头和点击区域。组件直接渲染在画布的 SVG 分组里，无需再嵌套 svg 标签。

```vue
<script setup lang="ts">
import { BaseEdge, type EdgeProps } from 'my-vueflow'
defineProps<EdgeProps>()
</script>

<template>
  <BaseEdge
    :path="path" :stroke="selected ? '#ea580c' : '#059669'"
    :label="edge.label" :label-x="labelX" :label-y="labelY"
  />
</template>
```

需要改变线条形状时，用 source 和 target 计算自己的路径。[弧线示例](../examples/custom-edge.md)展示了如何让点击范围和标签跟随弧高变化。

未指定类型、类型未注册或手动拖出的新连线使用默认样式。可用 `updateEdge(key, { type: 'approval' })` 切换渲染组件。只改变样式不会触发新的连接事件，默认情况下同一对端口也不能靠更换类型重复连接。
