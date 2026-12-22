# Background

`variant` 可选 `dots`（默认）、`lines`、`cross`。网格间距 `gap` 支持数值或 `[横向间距, 纵向间距]`，默认为 16，点半径或线宽 `size` 默认为 1。默认颜色取自 `--mvf-grid-color`，传入 `color` 可覆盖。网格跟随视图移动，不改变节点位置。

开启 [网格吸附](./flow.md#画布与视口) 后，未传 `gap` 的背景会使用 `snapGrid` 的横纵步长，网格交点对齐画布原点。显式指定的 `gap` 只改变显示间距。

[网格颜色变量](./styles.md)

作为 MyVueFlow 的子组件使用。

```vue
<MyVueFlow v-model:nodes="nodes" v-model:edges="edges">
  <Background variant="lines" :gap="24" />
</MyVueFlow>
```

[切换画布组件](../examples/panels.md) · [查看完整导入示例](./flow.md#可选画布组件)

<PlaygroundLink example="panels" />

`offset` 可用单个数值或 `[x, y]` 指定画布单位的网格偏移，默认为 0。`lineWidth` 单独控制线条和十字的线宽，省略时沿用 `size`。偏移只改变背景显示。
