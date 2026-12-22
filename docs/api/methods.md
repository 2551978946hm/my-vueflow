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
| `removeNode(id)` | 删除节点及所有关联连线，节点设置 `deletable: false` 时返回 `false` |
| `getEdges()`、`getEdge(key)` | 查询全部连线或单条连线 |
| `addEdge(edge)` | 添加连线，检查端口、重复连接和自连接。可指定唯一的字符串 ID |
| `updateEdge(key, patch)` | 浅合并更新标签、端点或端口。已有 ID 不可更改 |
| `removeEdge(key)` | 删除单条连线，保留两端节点。边设置 `deletable: false` 时返回 `false` |

连线的 `key` 可以是字符串 ID，也可以是 `{ source, target, sourceHandle?, targetHandle? }`。例如，`await flow.value.updateEdge({ source: 'a', target: 'b' }, { label: '通过' })`。多端口连线建议传入具体端口 ID。查询同步返回浅拷贝，单项未命中返回 `undefined`。嵌套的 `data` 仍共享引用。

增删改方法按调用顺序执行，返回 `Promise<boolean>`。使用 `await` 等待模型同步后再读取或适应视图。只读、交互忙碌、放置模式、参数无效或前置钩子拒绝时返回 `false`。

删除会经过 `beforeDelete`，成功后触发 `delete`。新增或改变连线端点会经过 `beforeConnect`，成功后触发 `connect`。仅修改标签不会触发连接事件。拖动、端口连线和选择开关只限制手势，直接更新坐标不会模拟拖动。

### 坐标转换

两个方法都接收并同步返回 `{ x, y }`。屏幕坐标以浏览器可视区域左上角为原点，单位为 CSS 像素。画布坐标与节点的 `x`、`y` 使用同一坐标系。

| 方法 | 用途 |
| --- | --- |
| `screenToFlowPosition(point, options?)` | 把鼠标或拖放事件的 `clientX`、`clientY` 转为画布坐标，默认跟随画布吸附设置。可传 `{ snapToGrid: false }` 获取精确坐标，或传 `true` 开启单次吸附 |
| `flowToScreenPosition(point)` | 把画布坐标转为屏幕坐标，例如定位挂载到页面上的固定定位菜单 |

```ts
function onDrop(event: DragEvent) {
  const api = flow.value
  if (!api) return
  const point = api.screenToFlowPosition({ x: event.clientX, y: event.clientY })
  return api.addNode({ id: crypto.randomUUID(), ...point })
}
```

例如，画布内沿左侧距浏览器可视区域左侧 100px，视口向右平移 200px，缩放为 2 倍。此时 `clientX` 为 500 的落点对应画布横坐标 `(500 - 100 - 200) / 2 = 100`。调用 `flowToScreenPosition` 反向转换，得到的横坐标仍为 500。无需另加页面滚动距离。

### 视图控制

| 方法 | 说明 |
| --- | --- |
| `getViewport()` | 返回当前视图快照 `{ x, y, zoom }`，x、y 为像素偏移 |
| `setViewport({ x, y, zoom })` | 设置视图，未传字段保持不变，可用于恢复快照 |
| `panBy(dx, dy)` | 按视口像素平移，正数向右、向下 |
| `setCenter(x, y, zoom?)` | 将指定画布坐标移到视口中心，可同时设置缩放 |
| `zoomTo(scale)`、`zoomIn()`、`zoomOut()` | 围绕视口中心缩放，放大和缩小分别乘以、除以 1.2 |
| `getNodesBounds(nodes?, options?)` | 返回外框 `{ x, y, width, height }`。可传 ID 或含 ID 的对象数组。无匹配节点时返回 `null` |
| `fitBounds(rect, options?)` | 将指定画布矩形放入视野，无有效尺寸时返回 `false` |
| `fitView(options?)`、`resetView()` | 适应指定节点或重置视图 |

`fitView` 和 `fitBounds` 支持单次 `minZoom`、`maxZoom` 和 `padding`。留白为屏幕像素，可传统一数值或分侧对象，对象中未指定的侧为 0。默认最多放大到 1 倍，缩放始终受全局范围限制。

`fitView` 可用 `nodes` 限定参与计算的节点。设置 `hidden: true` 的节点和关联边不显示。默认外框只计算可见节点。传入 `includeHiddenNodes: true` 可以包含隐藏节点，未测量的自定义节点使用默认尺寸。

```ts
const bounds = api.getNodesBounds(['a', 'b'], { includeHiddenNodes: true })
if (bounds) api.fitBounds(bounds, { padding: { left: 160, right: 20 }, maxZoom: 2 })
api.fitView({ nodes: [{ id: 'a' }], padding: 24, minZoom: 0.75 })
```

视图控制方法在只读模式下也可使用。受控视口需由父组件接收变更并回写。缩放受全局上下限约束，视图变化会触发 `viewport-change`。

[尝试增删改查](../examples/methods.md)

<PlaygroundLink example="methods" />

## 快照与恢复

调用 `api.toObject()` 得到独立的 `{ nodes, edges, viewport }` 快照，包含隐藏节点及相对坐标。业务数据需可用 JSON 序列化。在已有画布中回填节点和边并调用 `api.setViewport(snapshot.viewport)`。重新挂载时使用 `defaultViewport` 并关闭初始 `fitView`，避免覆盖已保存的视图。

[运行保存与恢复示例](../examples/workspace.md) · [节点置顶与置底](./interactions.md) · [端口查询与监听](./handle.md) · [动画参数与就绪状态](./viewport.md)
