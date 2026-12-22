# 节点、连线与框选

[打开流程图工作区](../examples/workspace.md)试用侧栏拖入、调整尺寸、点击连线和恢复视图。

## 节点定位

`FlowNode.x`、`y` 表示锚点位置。`origin` 默认是左上角 `[0, 0]`。使用中心锚点 `[0.5, 0.5]` 后，一个宽 120、高 60 的节点放在 `(200, 100)`，左上角就在 `(140, 70)`。

`parentId` 指向父节点时，锚点坐标相对父节点左上角计算。移动父节点时，子节点的相对坐标保持不变。父子一起选中时也只移动一次。配置示例见下方。

```ts
const nodes: FlowNode[] = [
  { id: 'group', x: 80, y: 40, width: 360, height: 220, label: '审批组',
    sourcePosition: null, targetPosition: null, zIndex: -1 },
  { id: 'check', parentId: 'group', x: 80, y: 60, origin: [0.5, 0.5], extent: 'parent' },
  { id: 'notify', parentId: 'group', x: 220, y: 120, expandParent: true },
]
```

- `extent: 'parent'` 将拖动范围限制在父节点内。也可以传 `[[左, 上], [右, 下]]` 指定局部范围。全局 `nodeBounds` 仍使用画布坐标。多选时各成员共享允许的位移。
- `expandParent: true` 允许子节点拖出或调整尺寸时扩展父节点，优先于 `extent: 'parent'`。向上或向左扩展时会修正兄弟节点的相对坐标。
- `hidden: true` 隐藏节点、后代和关联边，保留数据。框选、小地图和适应视图默认忽略它们。删除父节点会级联删除后代和关联边，存在受保护的后代时整次删除被拒绝。
- `class` 和 `style` 作用于外框。`width`、`height` 为画布单位，优先于样式中的尺寸。未指定的自定义节点尺寸由画布测量。自定义内容可使用百分比宽高填满外框。
- 自定义节点的 `NodeProps` 包含 `node`、`data`、`selected`、`dragging`、实际 `width` 和 `height`，以及 `draggable`、`selectable`、`connectable`、`deletable`。组件内请声明接收这些属性，避免透传给原生元素。

## 层级、选中和键盘

节点和边均可传 `zIndex`，默认 0。子节点显示在父节点上方。`elevateNodesOnSelect`、`elevateEdgesOnSelect` 默认开启，取消选中恢复原层级。调用 `await api.bringToFront(id)` 或 `await api.sendToBack(id)` 改变节点层级。

在节点或边上显式声明 `selected` 即可通过对应的 v-model 同步选中状态。省略时由画布管理。设置 `:select-nodes-on-drag="false"` 后，拖动未选中的节点会保留原选区，单击仍可选择。

节点和边默认可以用 Tab 聚焦、Enter 或空格选择。使用 `nodesFocusable`、`edgesFocusable` 批量控制，单个元素可传 `focusable`、`ariaLabel`。聚焦节点后，方向键每次移动一个画布单位，开启网格吸附时移动一个网格，按住 Shift 移动十步。输入框内的按键不会移动节点。默认开启 `autoPanOnNodeFocus`，聚焦视野外节点时自动居中。

## 尺寸调整和工具栏

将下列组件放在画布默认插槽中。默认选中对应元素时显示，传 `isVisible` 可显式控制。工具栏按钮不随画布缩放。

```vue
<MyVueFlow v-model:nodes="nodes" v-model:edges="edges">
  <NodeResizer node-id="check" :min-width="80" :max-width="240" :min-height="40" :max-height="120" />
  <NodeToolbar node-id="check" position="top" :offset="12">
    <button @click="inspect('check')">详情</button>
  </NodeToolbar>
  <EdgeToolbar edge-id="submit" :position="0.4" :offset="24">
    <button @click="inspect('submit')">查看条件</button>
  </EdgeToolbar>
</MyVueFlow>
```

`NodeResizer` 支持四边和四角，默认最小尺寸为 10 × 10。只读或锁定时隐藏。`NodeToolbar.position` 支持上下左右四个方向，默认 `top`，`offset` 默认 10 像素。`EdgeToolbar` 使用边 ID 定位，默认显示在标签位置。传入 0 到 1 的 `position` 按路径长度定位，`offset` 表示向上偏移的屏幕像素数。

## 连线显示与路径

以下配置可写在单条边或 `defaultEdgeOptions` 上。

| 属性 | 说明 |
| --- | --- |
| `hidden` | 同时隐藏路径、标签、点击区域和重连控件 |
| `interactionWidth` | 透明点击区域宽度，默认 14 屏幕像素 |
| `reconnectRadius` | 重连端点的命中半径，默认 8 画布单位，也可在画布上统一指定 |
| `animated` | 开启虚线流动动画，尊重系统减少动态效果的偏好 |
| `labelStyle`、`labelBgStyle` | 标签文字和背景的 CSS 样式对象 |
| `labelBgPadding`、`labelBgBorderRadius` | 内边距为横纵数值对，圆角为像素数 |
| `pathOptions` | 贝塞尔曲线的 `curvature` 控制曲率。折线的 `offset` 控制端口外延，`stepPosition` 控制折点比例，`smoothstep` 还支持 `borderRadius` |

`type: 'simplebezier'` 使用简化贝塞尔曲线。自定义边可从包入口导入 `getEdgePath(source, target, options)`，传入 `EdgeProps` 的两个端点，得到 `path`、`labelX`、`labelY` 及标签相对起点的绝对偏移 `offsetX`、`offsetY`。需要计入端口半径、箭头和重连位置时可调用 `routeEdge(source, target, selected, options)`。

`#edge-label` 插槽接收 `EdgeProps`。交互按钮可使用 `@pointerdown.stop` 和 `@click.stop` 保留自己的点击行为，避免选择连线。

## 框选与事件

`selectionMode` 默认为 `'full'`，节点需完全落入选框。改为 `'partial'` 后只需部分相交。拖动时预览命中结果，松开时经过 `beforeSelect` 再提交。选中多个节点后可以拖动选区内的空白处。

`autoPanOnSelection` 和 `autoPanOnConnect` 分别开启框选和拖线时的边缘平移。它们和 `autoPanOnNodeDrag` 共用 `autoPanSpeed`，默认在 60Hz 下每帧最多移动 15 屏幕像素。侧栏拖入时请使用 `screenToFlowPosition` 换算指针坐标，见[工作区源码](../examples/workspace.md)。

| 事件 | 回调参数 |
| --- | --- |
| `node-pointer-enter`、`node-pointer-move`、`node-pointer-leave`、`node-context-menu` | 节点、原始事件 |
| `edge-pointer-enter`、`edge-pointer-move`、`edge-pointer-leave`、`edge-context-menu` | 连线、原始事件 |
| `canvas-pointer-enter`、`canvas-pointer-move`、`canvas-pointer-leave`、`canvas-context-menu`、`canvas-wheel` | 画布坐标、原始事件 |
| `selection-start`、`selection-end` | 起点或结束矩形、原始事件 |
| `selection-drag-start`、`selection-drag`、`selection-drag-stop` | 与节点拖动一致的 `{ node, nodes }` |
| `selection-context-menu` | 当前选区 `{ nodes, edges }`、原始事件 |

[连接方式与校验](./handle.md) · [视口动画](./viewport.md) · [保存和恢复](./methods.md)
