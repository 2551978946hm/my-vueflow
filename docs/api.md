# MyVueFlow 组件与 API

[返回项目首页](../README.md)

## 画布接口

节点使用唯一的非空字符串 ID，坐标为节点左上角在画布中的位置。连线的两端引用已有节点 ID。拖动创建连线时会跳过自连接和端口组合相同的同向重复连接。

| 接口 | 用途 |
| --- | --- |
| `v-model:nodes`、`v-model:edges` | 必填。由父组件持有节点和连线数组，两者都允许为空 |
| `node-bounds` | 拖动范围，支持当前视口、无限制或指定矩形 |
| `min-zoom`、`max-zoom` | 限制滚轮缩放、适应视图和重置视图的缩放范围 |
| `fit-view`、`fit-view-options` | 开启初始适应并配置留白和适应时的缩放上限 |
| `zoom-at-pointer` | 默认开启，以指针位置为缩放中心 |
| `placing-node`、`@place` | 开启放置模式后，点击空白处触发事件并返回左上角坐标。父组件创建节点并关闭放置模式 |
| `@edge-dblclick` | 双击连线或标签时返回对应的连线对象 |
| `@node-dblclick` | 返回双击的节点，由应用决定如何编辑 |
| `@node-press` | 返回拖动起始信息，包括节点 ID、指针和节点的起始位置 |
| `#toolbar` | 提供 zoom、busy、canDelete、deleteSelection、fitView 和 resetView |

## 可选画布组件

`MyVueFlow` 默认只显示画布内容。需要网格、小地图或视图按钮时，从库入口导入对应组件，放在画布的默认插槽内。可以单独使用，也可用 `v-if` 动态切换。

```vue
<script setup>
import { ref } from 'vue'
import { MyVueFlow, Background, MiniMap, Controls } from 'my-vueflow'
import 'my-vueflow/style.css'

const nodes = ref([
  { id: 'a', type: 'start', x: 40, y: 60 },
  { id: 'b', type: 'end', x: 280, y: 60 },
])
const edges = ref([{ source: 'a', target: 'b' }])
</script>

<template>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges">
    <Background variant="dots" :gap="16" :size="1" color="#dcdfe6" />
    <MiniMap position="bottom-right" />
    <Controls position="bottom-left" />
  </MyVueFlow>
</template>
```

| 组件 | 属性与行为 |
| --- | --- |
| `Background` | `variant` 可选 `dots`（默认点阵）、`lines`（网格）或 `cross`（十字）。`gap` 默认为 16，`size` 为点半径或线宽，默认为 1，`color` 默认为 `#dcdfe6`。背景随视图平移和缩放，不启用网格吸附 |
| `MiniMap` | 默认位于右下角，显示节点、选中状态和当前视野。仅作预览，不拦截画布指针事件 |
| `Controls` | 默认位于左下角，显示缩放比例，提供缩小、放大、适应视图和重置视图。自动遵守缩放范围和忙碌状态 |

`MiniMap` 与 `Controls` 的 `position` 支持 `top-left`、`top-right`、`bottom-left`、`bottom-right`。同时使用时建议放在不同角落。

从旧版本迁移时，显式添加 `<Background />` 和 `<MiniMap />` 即可恢复原先默认显示的点阵与小地图。已有的 `#toolbar` 插槽和编程式视图方法仍可独立使用。

## 节点类型

设置 `type: 'start'` 或 `type: 'end'` 即可使用内置节点。省略 `label` 时分别显示「开始」和「结束」。类型只决定外观，应用可以自由添加、删除或连接这些节点。

通过 `node-types` 注册自定义 Vue 组件，键名对应节点的 `type`。下面的示例可在 `demo/App.vue` 中运行。

```vue
<script setup>
import { ref } from 'vue'
import { MyVueFlow } from '../src'
import ReviewNode from './ReviewNode.vue'
import TaskNode from './TaskNode.vue'

const nodeTypes = { review: ReviewNode, task: TaskNode }
const nodes = ref([
  { id: 'a', type: 'start', x: 20, y: 60 },
  { id: 'b', type: 'review', label: '审核', data: { owner: '小林' }, x: 160, y: 60 },
  { id: 'c', type: 'task', label: '归档', x: 300, y: 60 },
  { id: 'd', type: 'end', x: 440, y: 60 },
])
const edges = ref([])
</script>

<template>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" :node-types="nodeTypes" />
</template>
```

自定义组件接收完整节点 `node`、业务数据 `data`（即 `node.data`）和选中状态 `selected`。注册组件优先于内置渲染。未指定类型或类型未知时，默认显示普通卡片，文字取 `label` 或 `id`。

画布负责定位、拖动和连接点。当前节点容器固定为 98 × 52 px，自定义内容可用 100% 宽高填满容器。节点内部的按钮等控件可用 `@pointerdown.stop` 和 `@dblclick.stop` 避免触发拖动或改名。

### 自定义连接点 Handle

在通过 `nodeTypes` 注册的组件中声明 `Handle`。未声明时保留左侧输入、右侧输出。声明任意一个后，画布只显示该组件声明的端口，因此也可以创建仅输入或仅输出的节点。

```vue
<script setup>
import { Handle } from '../src'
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

旧连线省略端口 ID 时使用对应方向的第一个端口。指定的端口不存在时，画布暂时隐藏连线并保留数据。完整示例见 [ReviewNode.vue](../demo/ReviewNode.vue)。

### 连线文字标签

为连线设置可选的字符串 `label`，文字会显示在贝塞尔曲线上，并随节点拖动、画布平移和缩放更新。省略该字段或只填空白字符时不显示标签。

```js
const edges = ref([
  { source: 'start', target: 'review', targetHandle: 'in', label: '提交' },
  { source: 'review', sourceHandle: 'pass', target: 'end', label: '通过' },
])
```

点击标签可选中对应的连线。双击连线或标签会触发 `edge-dblclick`，由应用决定如何编辑。Demo 中可在弹窗中修改文字，清空后保存即可移除标签并保留连线。

## 只读模式与交互开关

使用 `read-only` 进入只读模式。仍可平移、缩放、适应视图和查看选中项。若只需浏览，可同时关闭选择。

```vue
<MyVueFlow
  v-model:nodes="nodes"
  v-model:edges="edges"
  read-only
  :elements-selectable="false"
/>
```

| 属性 | 默认值 | 行为 |
| --- | --- | --- |
| `read-only` | `false` | 开启后禁止放置、移动、创建连线、删除和双击编辑，优先于拖动与连线开关 |
| `nodes-draggable` | `true` | 控制单个和多个节点的拖动，不影响画布平移 |
| `nodes-connectable` | `true` | 控制从端口拖出新连线，已有连线仍能显示、选择和编辑 |
| `elements-selectable` | `true` | 控制节点与连线的点选、多选和框选。关闭时清空选择，仍可独立拖动单个节点和创建连线 |

例如，仅锁定节点位置可设置 `:nodes-draggable="false"`。关闭只读后会恢复各开关原有设置。只读限制画布内置交互，父组件仍可更新数据。自定义节点中的表单和外部编辑按钮需由应用同步控制。

## 节点拖动边界

通过 `node-bounds` 配置单选和多选节点的拖动范围。多选拖动时，节点之间保持相对位置。

| 取值 | 行为 |
| --- | --- |
| `"viewport"`（默认） | 节点外框限制在当前可见区域内，边界随画布平移和缩放变化 |
| `"unbounded"` | 允许节点拖出视口，可平移画布或点击「适应视图」找回节点 |
| `{ x, y, width, height }` | 限制在画布坐标系的固定矩形内。左上角可为负坐标，宽高需为正数 |

```vue
<MyVueFlow v-model:nodes="nodes" v-model:edges="edges" node-bounds="unbounded" />
```

要限制在指定区域，可将上例的属性改成 `:node-bounds="{ x: -500, y: -300, width: 1000, height: 600 }"`。

边界只影响拖动。切换范围不会改写已有节点的位置，越界节点可以向范围内拖回。Demo 默认开启「允许拖出视口」，关闭后恢复视口限制。

## 缩放与适应视图

`fit-view` 默认关闭。开启后，画布在首次获得有效尺寸和节点数据时自动适应一次。后续拖动、增删节点或调整窗口大小时保留当前视图。可用工具栏按钮或组件引用再次调用。

```vue
<script setup>
import { ref } from 'vue'
import { MyVueFlow } from '../src'

const flow = ref(null)
const nodes = ref([
  { id: 'a', type: 'start', x: -800, y: -450 },
  { id: 'b', type: 'end', x: 702, y: 398 },
])
const edges = ref([{ source: 'a', target: 'b' }])
</script>

<template>
  <MyVueFlow
    ref="flow"
    v-model:nodes="nodes"
    v-model:edges="edges"
    :min-zoom="0.1"
    :max-zoom="2"
    fit-view
    :fit-view-options="{ padding: 40, maxZoom: 1 }"
  >
    <template #toolbar="{ fitView, resetView }">
      <button @click="fitView()">适应视图</button>
      <button @click="resetView()">重置视图</button>
    </template>
  </MyVueFlow>
  <button @click="flow.fitView({ padding: 60 })">居中并留白 60px</button>
</template>
```

- 全局 `minZoom` 和 `maxZoom` 默认为 0.5 和 2，分别表示 50% 和 200%。请使用正数，最小值应小于或等于最大值。两者冲突时优先满足最小值。
- `fitView()` 根据全部节点的外框居中。每侧默认留白 40 个屏幕像素，默认最多放大到 100%。单次调用的选项覆盖 `fitViewOptions` 中的同名配置。
- 全局缩放范围始终生效。若缩到下限仍放不下，节点整体保持居中，边缘节点可能超出画布，可平移查看或调低 `minZoom`。
- `resetView()` 将平移归零，缩放恢复到范围内最接近 100% 的值。脚本中可调用 `flow.value.fitView()` 和 `flow.value.resetView()`。

## TypeScript

库和 Demo 使用严格模式的 TypeScript。组件、事件与公共方法共用[源码类型](../src/types.ts)，构建时由 `vue-tsc` 自动生成以 `dist/index.d.ts` 为入口的类型声明。从包入口导入组件和类型即可使用，无需额外安装类型包。以下示例适用于已接入本地构建包的 Vue 项目。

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
| 图数据 | `FlowNode<Data>`、`FlowEdge<Data>`、`Connection`、`EdgeKey`、`NodePatch`、`EdgePatch` |
| 组件与插槽 | `MyVueFlowProps`、`NodeProps<Data>`、`HandleProps`、`HandleType`、`HandlePosition`、`MyVueFlowSlots`、`ToolbarProps` |
| 可选画布组件 | `BackgroundProps`、`BackgroundVariant`、`MiniMapProps`、`ControlsProps`、`PanelPosition` |
| 事件与钩子 | `MyVueFlowEvents`（事件名到参数元组）、`MyVueFlowListeners`、`NodePress`、`NodeDrag`、`FlowSelection`、`BeforeHook<T>` |
| 坐标与视图 | `Point`、`Rect`、`NodeBounds`、`Viewport`、`FitViewOptions` |
| 组件实例 | `MyVueFlowInstance` 覆盖全部 19 个方法，也可以使用 `InstanceType<typeof MyVueFlow>` |

业务数据默认是 `unknown`。自定义组件可用 `defineProps<NodeProps<{ owner: string }>>()` 声明自己的数据结构，见 [审核节点示例](../tests/types/ReviewNode.vue)。`getNode` 和 `getEdge` 未找到时返回 `undefined`，`connect-end` 在取消时传入 `null`，调用方需处理这些情况。

运行 `pnpm run typecheck` 会检查源码、Demo、构建配置和测试代码，并通过构建后的包入口检查 [TypeScript 用例](../tests/types/public-api.ts) 和 [Vue 模板](../tests/types/Consumer.vue)。运行 `pnpm test` 可执行 TypeScript 测试，建议使用 Node.js 22.18+ 或 24+。

## 编程式 API

通过组件引用调用方法。组件挂载后才能访问 `flow.value`。以下示例展示如何创建两个节点和一条连线，并将它们居中。

```vue
<script setup>
import { ref } from 'vue'
import { MyVueFlow } from '../src'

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
import { MyVueFlow } from '../src'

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

Demo 的「删除前确认」开关默认关闭，开启后可体验异步弹窗，见 [demo/App.vue](../demo/App.vue)。等待期间工具栏的 `busy` 为真，画布不接受重复操作。节点、连线或交互权限发生变化时，过期的确认结果会被丢弃。

- 钩子参数应按只读数据使用。删除与连接钩子也适用于组件实例上的相应写入方法。父组件直接更新绑定数组时不触发钩子。
- 拒绝删除会保留选中项，拒绝连线仍会收到 `connect-end(null)`，成功通知 `delete` 和 `connect` 仅在实际更新后触发。
- 选择和拖动分别判断。拒绝选中新节点时不会拖动它，拒绝拖动则保留之前已生效的选择。等待拖动许可时松开指针会取消拖动。
- 删除后的清理、关闭选择功能和外部移除数据不会触发 `beforeSelect`。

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
| `connect-start` | 从输出端口开始连线时返回 `{ source, sourceHandle }` |
| `connect` | 成功创建连线后返回新连线。组件已经更新 `v-model:edges`，无需再次添加 |
| `connect-end` | 每次连线操作结束时触发，成功返回新连线，取消、重复或无效连接返回 `null` |
| `selection-change` | 选中成员变化时返回 `{ nodes, edges }`。一次框选只通知一次，清空时返回两个空数组，移动选中节点不会重复通知 |
| `viewport-change` | 平移或缩放变化时返回 `{ x, y, zoom }`，其中 x 和 y 是视口平移的像素值 |
| `delete` | 返回 `{ nodes, edges }`，包含本次删除的节点和连线，包括随节点删除的关联线 |

只读模式仍会报告点击、视口和选择变化。节点和连线的双击编辑事件仅在可编辑时触发。示例见 [demo/App.vue](../demo/App.vue)。

## 库样式

使用构建后的库时，在应用入口引入一次 `import 'my-vueflow/style.css'` 即可，无需安装或配置 Tailwind CSS。

库采用全局 BEM 样式。画布使用 `.mvf`，元素使用 `.mvf__node`、`.mvf__edge`、`.mvf__handle`，选中状态使用 `.mvf__node--selected` 等修饰符。可选组件独立使用 `.mvf-background`、`.mvf-minimap` 和 `.mvf-controls`。自定义节点请避开这些命名空间。

在应用的全局样式中，通过外层容器限定主题范围。以下设置只影响 `.review-editor` 内的画布。

```css
.review-editor .mvf {
  --mvf-color-primary: #7c3aed;
  --mvf-background: #faf9ff;
  --mvf-edge-color: #645c85;
  --mvf-node-radius: 10px;
}
```

查看[全部主题变量](../src/styles/variables.css)。默认情况下端口跟随主色，也可单独覆盖 `--mvf-handle-color`。网格颜色可通过 `--mvf-grid-color` 设置，显式传入的 Background `color` 优先。自定义节点可直接引用画布内的 CSS 变量。

从旧版本迁移时，使用了内部选择器的样式或测试需同步更新，例如 `.canvas` → `.mvf`、`.scene` → `.mvf__viewport`、`.node.selected` → `.mvf__node--selected`、`.port.source` → `.mvf__handle--source`。
