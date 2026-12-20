# Handle

### 自定义连接点 Handle

在通过 `nodeTypes` 注册的组件中声明 `Handle`。未声明时保留左侧输入、右侧输出。声明任意一个后，画布只显示该组件声明的端口，因此也可以创建仅输入或仅输出的节点。

```vue
<script setup>
import { Handle } from 'my-vueflow'
defineProps({ node: Object, data: Object, selected: Boolean })
</script>

<template>
  <div>
    {{ node.label }}
    <Handle id="in" type="target" position="left" />
    <Handle id="extra" type="target" position="top" />
    <Handle id="pass" type="source" position="right" />
    <Handle id="retry" type="source" position="bottom" />
    <Handle id="reject" type="source" position="bottom" />
  </div>
</template>
```

| 必填属性 | 用途 |
| --- | --- |
| `id` | 节点内唯一且稳定的非空字符串，供连线引用 |
| `type` | `source` 为输出（实心），`target` 为输入（空心） |
| `position` | `top`、`right`、`bottom` 或 `left`，同侧多个端口按注册顺序等距排列 |

连线只在终点显示箭头，指向输入端口。选中连线时，箭头和线条一起高亮。

连线用 `sourceHandle` 和 `targetHandle` 保存端口 ID。例如，两个审核节点间可以同时存在这两条连线。

```js
const edges = ref([
  { source: 'a', sourceHandle: 'pass', target: 'b', targetHandle: 'in' },
  { source: 'a', sourceHandle: 'retry', target: 'b', targetHandle: 'extra' },
])
```

旧连线省略端口 ID 时使用对应方向的第一个端口。指定的端口不存在时，画布暂时隐藏连线并保留数据。完整示例见 [ReviewNode.vue](https://github.com/2551978946hm/my-vueflow/blob/main/playground/approval/ReviewNode.vue)。

[尝试多端口连线](../examples/handles.md)

<PlaygroundLink example="handles" />
