# 实例方法

## 编程式 API

通过组件引用调用方法。组件挂载后才能访问 `flow.value`。以下示例展示如何创建两个节点和一条连线，并将它们居中。

```vue
<script setup>
import { ref } from 'vue'
import { MyVueFlow } from 'my-vueflow'

const flow = ref(null)
const nodes = ref([])
const edges = ref([])

async function createFlow() {
  const api = flow.value
  if (!await api.addNode({ id: 'a', type: 'start', x: 0, y: 0 })) return
  if (!await api.addNode({ id: 'b', type: 'end', x: 320, y: 0 })) return
  await api.addEdge({ id: 'ab', source: 'a', target: 'b', label: '提交' })
  api.fitView()
}
</script>

<template>
  <button :disabled="nodes.length > 0" @click="createFlow">创建示例流程</button>
  <MyVueFlow ref="flow" v-model:nodes="nodes" v-model:edges="edges" />
</template>
```

### 节点和连线

| 方法 | 说明 |
| --- | --- |
| `getNodes()`、`getNode(id)` | 查询全部节点或单个节点 |
| `addNode(node)` | 添加节点，要求唯一的非空字符串 ID 和有限数值坐标 x、y |
| `updateNode(id, patch)` | 浅合并更新节点属性，保留原 ID |
| `removeNode(id)` | 删除节点及所有关联连线 |
| `getEdges()`、`getEdge(key)` | 查询全部连线或单条连线 |
| `addEdge(edge)` | 添加连线，检查端口、重复连接和自连接。可指定唯一的字符串 ID |
| `updateEdge(key, patch)` | 浅合并更新标签、端点或端口。已有 ID 不可更改 |
| `removeEdge(key)` | 删除单条连线，保留两端节点 |

连线的 `key` 可以是字符串 ID，也可以是 `{ source, target, sourceHandle?, targetHandle? }`。例如，`await flow.value.updateEdge({ source: 'a', target: 'b' }, { label: '通过' })`。多端口连线建议传入具体端口 ID。查询同步返回浅拷贝，单项未命中返回 `undefined`。嵌套的 `data` 仍共享引用。

增删改方法按调用顺序执行，返回 `Promise<boolean>`。使用 `await` 等待模型同步后再读取或适应视图。只读、交互忙碌、放置模式、参数无效或前置钩子拒绝时返回 `false`。

删除会经过 `beforeDelete`，成功后触发 `delete`。新增或改变连线端点会经过 `beforeConnect`，成功后触发 `connect`。仅修改标签不会触发连接事件。拖动、端口连线和选择开关只限制手势，直接更新坐标不会模拟拖动。

### 视图控制

| 方法 | 说明 |
| --- | --- |
| `getViewport()` | 返回当前视图快照 `{ x, y, zoom }`，x、y 为像素偏移 |
| `setViewport({ x, y, zoom })` | 设置视图，未传字段保持不变，可用于恢复快照 |
| `panBy(dx, dy)` | 按视口像素平移，正数向右、向下 |
| `setCenter(x, y, zoom?)` | 将指定画布坐标移到视口中心，可同时设置缩放 |
| `zoomTo(scale)`、`zoomIn()`、`zoomOut()` | 围绕视口中心缩放，放大和缩小分别乘以、除以 1.2 |
| `fitView(options?)`、`resetView()` | 适应全部节点或重置视图 |

视图控制方法同步执行，只读时也可使用。缩放受全局上下限约束，视图变化会触发 `viewport-change`。

[尝试增删改查](../examples/methods.md)

<PlaygroundLink example="methods" />
