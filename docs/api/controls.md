# Controls

默认位于左下角。可缩小、放大、适应视图或重置平移和缩放。达到缩放上下限或交互忙碌时，相应按钮会禁用。

`MiniMap` 与 `Controls` 的 `position` 支持 `top-left`、`top-right`、`bottom-left`、`bottom-right`。同时使用时建议放在不同角落。

作为 MyVueFlow 的子组件使用。

```vue
<MyVueFlow v-model:nodes="nodes" v-model:edges="edges">
  <Controls
    position="top-right"
    :show-zoom="false"
    :fit-view-options="{ padding: 32, duration: 240 }"
    show-interactive
  />
</MyVueFlow>
```

| 属性 | 默认值 | 用途 |
| --- | --- | --- |
| `showZoom` | `true` | 显示缩小、缩放比例和放大 |
| `showFitView` | `true` | 显示适应视图按钮 |
| `fitViewOptions` | 未设置 | 点击适应视图时使用的参数，支持[动画](./viewport.md#动画) |
| `showInteractive` | `false` | 显示锁定和解锁交互按钮 |

锁定期间可以浏览和调整视图。解锁后沿用画布和节点的权限设置，包括只读状态。`interactive-change` 返回当前开关状态，锁定为 `false`，解锁为 `true`。

[切换画布组件](../examples/panels.md) · [查看完整导入示例](./flow.md#可选画布组件)

<PlaygroundLink example="panels" />
