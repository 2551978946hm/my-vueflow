# MiniMap

默认位于右下角。小地图显示可见节点、选择和视野范围。默认仅预览，不接管指针。

`MiniMap` 与 `Controls` 的 `position` 支持 `top-left`、`top-right`、`bottom-left`、`bottom-right`。同时使用时建议放在不同角落。

作为 MyVueFlow 的子组件使用。

```vue
<MyVueFlow v-model:nodes="nodes" v-model:edges="edges">
  <MiniMap
    position="top-right"
    :width="200" :height="120"
    clickable pannable zoomable
    :node-color="node => node.type === 'start' ? '#15803d' : '#64748b'"
    mask-stroke-color="#0369a1"
  />
</MyVueFlow>
```

## 交互

三个开关默认均为 `false`。启用任意一项后，小地图开始接收指针事件。

| 属性 | 操作 |
| --- | --- |
| `clickable` | 点击小地图，将对应画布位置移至主视图中心 |
| `pannable` | 拖动小地图中的视野框或空白区域，移动主视图 |
| `zoomable` | 滚动时围绕指针指向的画布位置缩放 |

点击时触发 `click(point, event)`，其中 `point` 是画布坐标。点击节点还会触发 `node-click(node, event)`。拖动后松开不会触发点击定位。视图调整受主画布的缩放范围和平移边界约束。

## 外观

| 属性 | 说明 |
| --- | --- |
| `width`、`height` | 尺寸，单位为像素。默认宽度为画布的 20%，最多 150px，高度 72px |
| `offsetScale` | 在节点与当前视野的联合范围外留白，默认每侧为较长边的 5%，设为 0 可取消 |
| `nodeColor`、`nodeStrokeColor`、`nodeClassName` | 节点填充色、描边色、类名。可传字符串或接收节点并返回字符串的函数 |
| `nodeBorderRadius`、`nodeStrokeWidth` | 节点圆角半径和描边宽度 |
| `bgColor` | 小地图背景色 |
| `maskColor`、`maskStrokeColor`、`maskStrokeWidth` | 当前视野框的填充色、描边色和描边宽度。填充色支持带透明度的颜色值 |

[切换画布组件](../examples/panels.md) · [查看完整导入示例](./flow.md#可选画布组件)

<PlaygroundLink example="panels" />
