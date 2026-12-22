# BaseEdge

在自定义连线中传入 SVG 路径。BaseEdge 绘制可见线条和沿同一路径的透明点击区域，点击范围默认宽 14 个屏幕像素，不随画布缩放。需要更复杂的形状时，也可以直接渲染 SVG 元素。

## 属性

| 属性 | 类型 | 用途 |
| --- | --- | --- |
| `path` | `string`，必填 | SVG 的 d 路径。传入画布给出的 path 可保留默认箭头 |
| `interactionWidth` | `number` | 透明点击区域的屏幕像素宽度 |
| `label` | `string` | 可选的单行文字，忽略空白标签 |
| `labelX`、`labelY` | `number` | 文字中心的画布坐标。两个坐标都传入才绘制标签 |

`stroke`、`stroke-width`、`stroke-dasharray` 等 SVG 属性只传给可见路径。需要同时改变文字颜色时，可以在外层 `<g>` 设置 `color` 和 `stroke="currentColor"`。

## 自定义组件收到的参数

通过 [MyVueFlow](./flow.md) 的 `edgeTypes` 注册组件后，画布会传入以下 `EdgeProps<Data>`。所有位置都是画布坐标，无需手动叠加平移和缩放。

| 参数 | 含义 |
| --- | --- |
| `edge`、`data` | 当前连线和它的可选业务数据 `edge.data` |
| `selected` | 是否被选中 |
| `source`、`target` | 起点、终点端口，各自包含中心坐标 x、y，朝外的单位方向 dx、dy，端口类型 type 和可选端口 ID。节点 ID 见 edge.source 和 edge.target |
| `path` | 带终点箭头的默认贝塞尔路径 |
| `interactionWidth` | `number` | 透明点击区域的屏幕像素宽度 |
| `labelX`、`labelY` | 默认曲线的标签坐标。如果自己生成路径，也要自己确定文字位置 |

点击和双击由外层 SVG 分组处理。自定义元素上的事件会冒泡到画布；装饰元素可用 `pointer-events="none"` 让指针穿透。自定义组件负责标签和箭头，画布不会再叠加默认标签。

[运行自定义连线示例](../examples/custom-edge.md) · [查看事件](./events.md)

<PlaygroundLink example="custom-edge" />
