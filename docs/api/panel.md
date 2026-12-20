# Panel

在 `MyVueFlow` 的默认插槽中放入面板。每个面板固定在指定边的中间，覆盖在画布上方，不改变节点坐标，也不随视图平移或缩放。

## 基本用法

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Panel, type FlowNode, type FlowEdge } from 'my-vueflow'
import 'my-vueflow/style.css'

const nodes = ref<FlowNode[]>([{ id: 'a', x: 200, y: 100, label: '审核' }])
const edges = ref<FlowEdge[]>([])
const open = ref(false)
</script>

<template>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges">
    <Panel position="top">审批流程</Panel>
    <Panel position="left" v-model:visible="open"
      content-class="node-list" :content-style="{ width: '160px' }">
      <div v-for="node in nodes" :key="node.id">{{ node.label }}</div>
      <template #toggle="{ visible, toggle }">
        <button type="button" :aria-expanded="visible" @click="toggle">
          {{ visible ? '收起' : '节点列表' }}
        </button>
      </template>
    </Panel>
  </MyVueFlow>
</template>

<style>
.node-list { background: #eef2ff; color: #3730a3; }
</style>
```

## 属性与事件

| 属性 | 默认值 | 说明 |
| --- | --- | --- |
| `position` | `top` | 支持 `top`、`bottom`、`left`、`right`。同一边的多个面板会重叠 |
| `v-model:visible` | `true` | 绑定展开状态。切换时触发 `update:visible`，不绑定时由面板自行管理 |
| `show-toggle` | `true` | 设为 `false` 后隐藏整个开关区域，包括自定义按钮 |
| `content-class` | 无 | 传入内容区的类名，支持字符串、对象或数组 |
| `content-style` | 无 | 传入内容区的内联样式，例如宽度、内边距和背景 |
| `class`、`style` | 无 | 作用于包含内容和开关的外层容器 |

收起时保留内容中的表单值和组件状态。需要完全移除面板时，可在 `Panel` 上使用 `v-if`。使用 `<style scoped>` 时，可以用 `:deep(.node-list)` 选中自己传入的内容类名。

## 插槽

默认插槽放置任意内容。`#toggle` 替换默认箭头按钮，提供当前状态 `visible`、所在方向 `position` 和切换函数 `toggle()`。自定义按钮建议绑定 `:aria-expanded="visible"`。

## 从外部控制

将复选框放在画布外，在画布内隐藏按钮。两个位置共用同一个状态。

```vue
<label><input v-model="open" type="checkbox" /> 显示统计</label>
<MyVueFlow v-model:nodes="nodes" v-model:edges="edges">
  <Panel position="bottom" v-model:visible="open" :show-toggle="false">
    共 {{ nodes.length }} 个节点
  </Panel>
</MyVueFlow>
```

[体验四边面板](../examples/panels.md) · [查看画布组件](./flow.md#可选画布组件)

<PlaygroundLink example="panels" />
