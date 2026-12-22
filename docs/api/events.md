# 事件与钩子

## 交互事件

```vue
<MyVueFlow
  v-model:nodes="nodes"
  v-model:edges="edges"
  @node-click="onNodeClick"
  @node-drag-stop="onDragStop"
  @edge-click="onEdgeClick"
  @canvas-click="onCanvasClick"
  @connect="onConnect"
  @selection-change="onSelectionChange"
/>
```

| 事件 | 回调参数与时机 |
| --- | --- |
| `node-click`、`edge-click` | 第一个参数为节点或连线，第二个为原生点击事件。点击标签也触发连线点击 |
| `canvas-click`、`canvas-dblclick` | 空白处单击或双击，依次传入画布坐标 `{ x, y }` 和原生事件。平移、框选和放置不触发单击 |
| `node-drag-start`、`node-drag`、`node-drag-stop` | 返回 `{ node, nodes }`，包含主节点和本次拖动的全部节点。首次实际移动时报告起始位置，移动时和正常松开时报告最新位置 |
| `connect-start` | 正向发起时返回 `{ source, sourceHandle }`，反向发起时返回 `{ target, targetHandle }` |
| `reconnect-start` | 原边、拖动端（`source` 或 `target`） |
| `reconnect` | 成功重连时依次返回原边和新边，已更新模型，不再触发 `connect` |
| `reconnect-end` | 原边、结果边。取消、未改变端点或校验失败时第二个参数为 `null` |
| `connect` | 成功创建连线后返回新连线。组件已经更新 `v-model:edges`，无需再次添加 |
| `connect-end` | 每次连线操作结束时触发，成功返回新连线，取消、重复或无效连接返回 `null` |
| `selection-change` | 选中成员变化时返回 `{ nodes, edges }`。一次框选只通知一次，清空时返回两个空数组，移动选中节点不会重复通知 |
| `viewport-change` | 平移或缩放变化时返回 `{ x, y, zoom }`，其中 x 和 y 是视口平移的像素值 |
| `delete` | 返回 `{ nodes, edges }`，包含本次删除的节点和连线，包括随节点删除的关联线 |

只读模式仍会报告点击、视口和选择变化。节点和连线的双击编辑事件仅在可编辑时触发。示例见 [playground/approval/App.vue](https://github.com/2551978946hm/my-vueflow/blob/main/playground/approval/App.vue)。

## 模型与编辑

- `update:nodes`、`update:edges` 返回更新后的完整数组，分别对应两个 v-model。
- `node-press` 返回 `NodePress`，包括节点 ID、指针起点和节点起始位置。
- `node-dblclick`、`edge-dblclick` 分别返回要编辑的节点或连线。
- `place` 在放置模式下返回画布坐标。应用负责退出放置模式和创建节点。

## 操作前置钩子

通过属性传入函数，在画布执行操作前决定是否允许。未传钩子时沿用默认行为。钩子可返回布尔值或 `Promise<boolean>`，只有明确返回 `true` 才会放行。返回 `false`、抛出异常或 Promise 被拒绝都会取消本次操作。

| 属性 | 参数 | 调用时机 |
| --- | --- | --- |
| `before-delete` | `{ nodes, edges }` | 点击删除或使用 Delete、Backspace 时，包含随节点一起删除的关联线 |
| `before-connect` | `{ source, target, sourceHandle?, targetHandle? }` | 通过端口、自连接和重复连接检查后，写入连线之前 |
| `before-drag` | `{ node, nodes }` | 第一次有效移动时调用一次，包含主节点和本次拖动的全部节点 |
| `before-select` | `{ nodes, edges }` | 选中成员即将改变时，传入操作后的完整候选集合，支持点选、多选、框选和点击空白清空 |

```vue
<script setup>
import { ref } from 'vue'
import { MyVueFlow } from 'my-vueflow'

const nodes = ref([{ id: 'a', type: 'start', x: 20, y: 60 }])
const edges = ref([])

function beforeDelete({ nodes, edges }) {
  return window.confirm(`确认删除 ${nodes.length} 个节点和 ${edges.length} 条连线？`)
}
</script>

<template>
  <MyVueFlow
    v-model:nodes="nodes"
    v-model:edges="edges"
    :before-delete="beforeDelete"
    :before-connect="edge => edge.target !== 'a'"
    :before-drag="group => group.nodes.length <= 5"
    :before-select="selection => selection.nodes.length <= 10"
  />
</template>
```

审批流程的「删除前确认」开关默认关闭，开启后可体验异步弹窗，见 [playground/approval/App.vue](https://github.com/2551978946hm/my-vueflow/blob/main/playground/approval/App.vue)。等待期间工具栏的 `busy` 为真，画布不接受重复操作。节点、连线或交互权限发生变化时，过期的确认结果会被丢弃。

- 钩子参数应按只读数据使用。删除与连接钩子也适用于组件实例上的相应写入方法。父组件直接更新绑定数组时不触发钩子。
- 拒绝删除会保留选中项，拒绝连线仍会收到 `connect-end(null)`，成功通知 `delete` 和 `connect` 仅在实际更新后触发。
- 选择和拖动分别判断。拒绝选中新节点时不会拖动它，拒绝拖动则保留之前已生效的选择。等待拖动许可时松开指针会取消拖动。
- 删除后的清理、关闭选择功能和外部移除数据不会触发 `beforeSelect`。

[试用删除确认](../examples/hooks.md)

<PlaygroundLink example="hooks" />
