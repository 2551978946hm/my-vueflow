# Background

`variant` 可选 `dots`（默认）、`lines`、`cross`。网格间距 `gap` 默认为 16，点半径或线宽 `size` 默认为 1。默认颜色取自 `--mvf-grid-color`，传入 `color` 可覆盖。网格跟随视图移动，不改变节点位置。

[网格颜色变量](./styles.md)

作为 MyVueFlow 的子组件使用。

```vue
<MyVueFlow v-model:nodes="nodes" v-model:edges="edges">
  <Background variant="lines" :gap="24" />
</MyVueFlow>
```

[切换画布组件](../examples/panels.md) · [查看完整导入示例](./flow.md#可选画布组件)

<PlaygroundLink example="panels" />
