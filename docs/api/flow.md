# MyVueFlow

## 画布接口

节点使用唯一的非空字符串 ID，默认坐标为节点左上角在画布中的位置。连线的两端引用已有节点 ID。默认情况下，拖动创建连线时会跳过自连接和端口组合相同的同向重复连接。

| 接口 | 用途 |
| --- | --- |
| `v-model:nodes`、`v-model:edges` | 必填。由父组件持有节点和连线数组，两者都允许为空 |
| `node-bounds` | 默认不限制拖动范围，可指定画布坐标系中的矩形 |
| `min-zoom`、`max-zoom` | 限制滚轮缩放、适应视图和重置视图的缩放范围 |
| `fit-view`、`fit-view-options` | 开启初始适应并配置留白和适应时的缩放上限 |
| `placing-node`、`@place` | 开启放置模式后，点击空白处触发事件并返回左上角坐标。父组件创建节点并关闭放置模式 |
| `@edge-dblclick` | 双击连线或标签时返回对应的连线对象 |
| `@node-dblclick` | 返回双击的节点，由应用决定如何编辑 |
| `@node-press` | 返回拖动起始信息，包括节点 ID、指针和节点的起始位置 |
| `#toolbar` | 提供 zoom、busy、canDelete、deleteSelection、fitView 和 resetView |

## 属性与插槽

| 属性 | 类型 | 默认值 |
| --- | --- | --- |
| `nodes`、`edges` | `FlowNode[]`、`FlowEdge[]` | 必填 |
| `nodeTypes` | `Record<string, Component>` | 空对象 |
| [`edgeTypes`](./base-edge.md) | `Record<string, Component>` | 未设置，使用内置渲染 |
| `nodeBounds` | `NodeBounds`（即 `Rect`） | 未设置，无限制 |
| `nodeDragThreshold` | number | 1 个屏幕像素 |
| `defaultEdgeOptions` | `EdgeOptions` | 未设置，单边属性优先 |
| `edgesReconnectable` | boolean | true |
| `isValidConnection` | `ConnectionValidator` | 未设置，见[端口规则](./handle.md) |
| `autoPanOnNodeDrag` | boolean | true |
| [`connectionRadius`](./handle.md#端口吸附) | number | 20 个画布单位，设为 0 仅响应直接命中 |
| `placingNode`、`fitView`、`readOnly` | boolean | false |
| `nodesDraggable`、`nodesConnectable`、`elementsSelectable` | boolean | true |
| `minZoom`、`maxZoom` | number | 0.5、2 |
| `fitViewOptions` | `FitViewOptions` | 默认留白 40px，适应时最高 1 倍 |
| 四个 [before 钩子](./events.md) | `BeforeHook<T>` | 未设置 |

默认插槽位于画布内，可放置背景、小地图和控件。`#toolbar` 位于画布上方，`zoom` 是当前倍率，`busy` 表示正在交互或等待确认。请用 `canDelete` 控制删除按钮，并调用 `deleteSelection()` 删除选中项。

[基础示例](../examples/basic.md) · [实例方法](./methods.md) · [交互事件](./events.md)

<PlaygroundLink example="basic" />

## 画布与视口

[试用画布操作](../examples/pane.md) · [定位与适应视图](./methods.md)

画布填满父容器。父容器没有确定高度时，画布默认高 320px。容器尺寸变化后，小地图和可见范围同步更新，已有视图不会反复自动适应。

| 属性 | 默认值 | 操作 |
| --- | --- | --- |
| `onlyRenderVisibleElements` | `false` | 仅挂载视口及缓冲区内的节点和可能经过该区域的连线 |
| `renderBuffer` | `100` | 开启裁剪后，视口四周额外保留的屏幕像素数。设为 0 可取消缓冲 |
| `snapToGrid`、`snapGrid` | `false`、`[16, 16]` | 按横纵步长吸附节点左上角，单位为画布坐标。多选拖动按抓取的节点吸附，其他节点保持相对位置。节点边界优先 |
| `panOnDrag` | `true` | 默认左键平移。可关闭或传鼠标按键数组，如 `[1, 2]` 表示中键和右键 |
| `selectionOnDrag` | `false` | 开启后左键直接框选。Shift 拖动也可框选，空格加左键临时平移 |
| `paneDragThreshold` | `1` | 移动距离超过指定屏幕像素才平移或框选 |
| `defaultViewport` | `{ x: 0, y: 0, zoom: 1 }` | 仅初始化时读取。开启 `fitView` 后首次测量完成会按节点范围定位 |
| `viewport` | 未设置 | 受控视口，优先于首次适应和初始值。手势和方法通过 `viewport-change` 请求变更，父组件回写后生效，外部传值不会重复发事件 |
| `translateExtent` | 不限 | 以画布坐标传入 `[[左, 上], [右, 下]]`。约束手动和自动平移、滚轮及 API 定位。范围小于视野时在对应轴居中 |
| `zoomOnScroll` | `true` | 滚轮以指针为中心缩放 |
| `panOnScroll` | `false` | 普通滚轮优先平移，按缩放激活键时改为缩放 |
| `panOnScrollMode`、`panOnScrollSpeed` | `'free'`、`0.5` | 可选 `horizontal` 或 `vertical` 限制方向，速度为滚动距离的倍数 |
| `zoomActivationKeyCode` | `['Control', 'Meta']` | 键名、键码或数组，按住时强制滚轮缩放。传 `null` 禁用 |
| `preventScrolling` | `true` | 设为 false 允许浏览器滚动页面。若想完全交还页面，同时关闭 zoomOnScroll、panOnScroll、zoomOnPinch 并禁用缩放激活键 |

```vue
<MyVueFlow
  v-model:nodes="nodes" v-model:edges="edges"
  :viewport="viewport" @viewport-change="viewport = $event"
  snap-to-grid :snap-grid="[20, 16]" selection-on-drag
  :pan-on-drag="[1, 2]" :translate-extent="[[-500, -400], [1100, 700]]"
>
  <Background variant="lines" />
</MyVueFlow>
```

吸附不依赖背景。放置节点时先将指针位置换算为节点左上角再吸附。从外部拖入时可用 `screenToFlowPosition` 获取吸附后的落点。端口命中、框选和画布点击仍使用精确坐标。

[节点、连线与框选配置](./interactions.md) · [视口手势与动画](./viewport.md)

## 可视区域渲染

当画布只展示大图的一小部分时，可以打开裁剪。平移、缩放或调整容器尺寸都会更新挂载范围。缓冲区越大，边缘元素越少反复挂载，保留的 DOM 也越多。

```vue
<MyVueFlow
  v-model:nodes="nodes" v-model:edges="edges"
  only-render-visible-elements :render-buffer="100"
>
  <MiniMap />
</MyVueFlow>
```

- 部分进入视口的节点也会挂载。拖拽、连线与节点焦点会暂时保留相关元素。选中状态由画布维护，节点再次进入时恢复。
- 连线按包围盒保守筛选。两端都在视口外的跨屏连线仍可显示，部分没有实际穿过视口的边也可能保留。自定义边若大幅偏离端点范围，需增大缓冲区或关闭裁剪。
- 自定义节点首次挂载以注册端口，依赖 CSS 尺寸的节点也需要先测量。移出后使用最近一次的尺寸和端口，重新进入时刷新。需要跨挂载保留的表单值应写回节点数据。
- 裁剪不改变节点和连线数组。小地图、框选、适应视图、连接查询和导出仍使用完整数据。查看全图时裁剪收益会减小。

在大图压测页使用同一组节点数、连线数和种子，分别关闭和开启「可视区域渲染」，每次点击「生成数据」，比较挂载数、首屏和回放记录。

<PlaygroundLink example="performance" />

## 节点拖动与端口

在节点上设置 `dragHandle: '.title'` 可限定从标题栏开始拖动。指针移动距离超过 `nodeDragThreshold` 才开始拖动，按屏幕像素计算，不受画布缩放影响。设为 0 时一有位移即可拖动。

在自定义节点内，用 `nodrag` 保留控件的焦点和点击，用 `nowheel` 将滚轮交给内部列表，用 `nopan` 禁止启动画布平移。节点内部本身也不会触发仅在画布空白处监听的平移。

内置节点的 `targetPosition` 默认为 `'left'`，`sourcePosition` 默认为 `'right'`。均可设为四个方向之一或 `null`。例如开始节点设置 `targetPosition: null` 只保留输出，结束节点设置 `sourcePosition: null` 只保留输入。两者均为 `null` 时没有端口。显式注册的 Handle 优先。

## 连线配置

[试用连线编辑](../examples/connections.md) · [重连事件](./events.md)

```ts
const defaultEdgeOptions: EdgeOptions = {
  type: 'smoothstep', stroke: '#64748b', strokeWidth: 2,
  markerEnd: { type: 'arrowclosed', width: 9, height: 10 },
}
const edges: FlowEdge[] = [
  { source: 'a', target: 'b', strokeDasharray: '5 4', reconnectable: 'target' },
]
```

把默认配置传给画布的 `defaultEdgeOptions`。以下字段可由单条边覆盖。

| 字段 | 行为 |
| --- | --- |
| `type` | 默认贝塞尔曲线，可选 `straight`、`step`、`smoothstep`、`simplebezier`。同名自定义组件优先，自行绘制样式和箭头 |
| `stroke`、`strokeWidth`、`strokeDasharray` | 内置路径的颜色、宽度与虚线间隔。透明点击区默认 14 个屏幕像素 |
| `markerStart`、`markerEnd` | 默认仅有终点箭头。设为 `null` 关闭该端，或指定 `type` 为 `arrow`（开口）或 `arrowclosed`（实心）。可选 `color`、沿线长度 `width` 和横向宽度 `height` |
| `selectable` | 默认跟随 `elementsSelectable`，影响点击、标签和框选 |
| `deletable` | 默认允许。设为 false 后单独删除会失败，批量删除会跳过该边。删除相邻节点仍会级联清理关联边 |
| `reconnectable` | 默认跟随 `edgesReconnectable`。布尔值控制两端，也可用 `source` 或 `target` 只开放一端 |

在单条边上显式设置 `selected` 可从外部选中或取消选中。用户的选择通过 `v-model:edges` 回写该字段，未提供该字段时由画布内部记录选择。

将鼠标移到连线靠近端点的位置，指针变成十字后拖动即可重连。固定端作为发起端，使用与新建连接相同的权限和校验。成功后保留 ID、标签、样式和业务数据。取消、松在空白处或校验失败均保留原边。

## 节点交互权限

在 `FlowNode` 上设置以下可选布尔属性。省略时使用表中的默认值，显式设置 `true` 或 `false` 时优先使用节点值。全局 `readOnly` 始终禁止拖动、连线和删除，选择仍由 `selectable` 控制。

| 节点属性 | 默认值 | 行为 |
| --- | --- | --- |
| `draggable` | `nodesDraggable` | 禁用后不能拖动，多选拖动时也保持原位 |
| `selectable` | `elementsSelectable` | 控制点选、多选和框选。关闭后取消该节点的选中状态，仍可单独允许拖动 |
| `connectable` | `nodesConnectable` | 手动连线要求两端节点都允许连接。关闭后保留已有连线 |
| `deletable` | `true` | 控制键盘删除、工具栏删除和 `removeNode(id)`。受保护的节点仍可被选中 |

```ts
const nodes: FlowNode[] = [
  { id: 'start', x: 0, y: 0, draggable: false, deletable: false },
  { id: 'task', x: 160, y: 0, draggable: true, connectable: true },
]
```

批量删除跳过受保护的节点，删除其余选中节点及其关联边，也会删除单独选中的边。`beforeDelete` 只收到实际要删除的成员。节点保护不阻止应用直接替换 `v-model:nodes`。拖动和连线开关只限制手势，程序仍可通过 `updateNode` 修改位置或通过 `addEdge` 建立连线。

[试用节点交互权限](../examples/permissions.md)

<PlaygroundLink example="permissions" />

## 可选画布组件

`MyVueFlow` 默认只显示画布内容。需要网格、小地图或视图按钮时，从库入口导入对应组件，放在画布的默认插槽内。可以单独使用，也可用 `v-if` 动态切换。

```vue
<script setup>
import { ref } from 'vue'
import { MyVueFlow, Background, MiniMap, Controls, Panel } from 'my-vueflow'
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
    <Panel position="top">{{ nodes.length }} 个节点</Panel>
  </MyVueFlow>
</template>
```

| 组件 | 属性与行为 |
| --- | --- |
| `Background` | `variant` 可选 `dots`（默认点阵）、`lines`（网格）或 `cross`（十字）。`gap` 默认为 16，`size` 为点半径或线宽，默认为 1，`color` 默认取自 `--mvf-grid-color`。背景随视图平移和缩放，不启用网格吸附 |
| `MiniMap` | 默认位于右下角，显示节点、选中状态和当前视野。默认仅作预览，可开启[点击、拖动和缩放](./minimap.md) |
| [Panel](./panel.md) | 在上、下、左、右放置可折叠的自定义面板，支持独立控制显隐 |
| `Controls` | 默认位于左下角，显示缩放比例，提供缩小、放大、适应视图和重置视图。自动遵守缩放范围和忙碌状态 |

`MiniMap` 与 `Controls` 的 `position` 支持 `top-left`、`top-right`、`bottom-left`、`bottom-right`。同时使用时建议放在不同角落。

从旧版本迁移时，显式添加 `<Background />` 和 `<MiniMap />` 即可恢复原先默认显示的点阵与小地图。已有的 `#toolbar` 插槽和编程式视图方法仍可独立使用。

## 节点类型

设置 `type: 'start'` 或 `type: 'end'` 即可使用内置节点。省略 `label` 时分别显示「开始」和「结束」。类型只决定外观，应用可以自由添加、删除或连接这些节点。

通过 `node-types` 注册自定义 Vue 组件，键名对应节点的 `type`。在「在线体验 → 实战案例 → 审批流程」中，将 `App.vue` 替换为以下代码。

```vue
<script setup>
import { ref } from 'vue'
import { MyVueFlow } from 'my-vueflow'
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

画布负责定位、拖动和连接点。内置节点为 98 × 52 px，[自定义节点尺寸](../guide/nodes.md#自定义节点尺寸)由组件根元素的 CSS 决定。节点内部的按钮等控件可用 `@pointerdown.stop` 和 `@dblclick.stop` 避免触发拖动或改名。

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

默认可以把节点拖出当前视口。拖动时，指针靠近画布边缘会带动画布平移。设置 `:auto-pan-on-node-drag="false"` 可关闭自动平移，节点仍可拖出视口。

要限制节点的活动范围，给 `node-bounds` 传入画布坐标系中的矩形。左上角坐标可以为负数，宽高必须为正数。平移或缩放视图不会改变矩形的位置和大小。

```vue
<MyVueFlow
  v-model:nodes="nodes"
  v-model:edges="edges"
  :node-bounds="{ x: -500, y: -300, width: 1000, height: 600 }"
/>
```

多选拖动时，所有节点保持相对位置。任一节点的外框触及矩形边界，整组节点和自动平移都会在该方向停下。修改边界不会立即移动已有节点，越界的节点可以向范围内拖回。

## 缩放与适应视图

`fit-view` 默认关闭。开启后，画布在首次获得有效尺寸和节点数据时自动适应一次。后续拖动、增删节点或调整窗口大小时保留当前视图。可用工具栏按钮或组件引用再次调用。

```vue
<script setup>
import { ref } from 'vue'
import { MyVueFlow } from 'my-vueflow'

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
- `fitView()` 默认根据可见节点的外框居中。每侧默认留白 40 个屏幕像素，默认最多放大到 100%。单次调用的选项覆盖 `fitViewOptions` 中的同名配置。
- 全局缩放范围始终生效。若缩到下限仍放不下，节点整体保持居中，边缘节点可能超出画布，可平移查看或调低 `minZoom`。
- `resetView()` 将平移归零，缩放恢复到范围内最接近 100% 的值。脚本中可调用 `flow.value.fitView()` 和 `flow.value.resetView()`。
