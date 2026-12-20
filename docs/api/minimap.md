# MiniMap

默认位于右下角。小地图显示全部节点、选择和视野范围，只用于预览，不接管指针。

`MiniMap` 与 `Controls` 的 `position` 支持 `top-left`、`top-right`、`bottom-left`、`bottom-right`。同时使用时建议放在不同角落。

作为 MyVueFlow 的子组件使用。

```vue
<MyVueFlow v-model:nodes="nodes" v-model:edges="edges">
  <MiniMap position="top-right" />
</MyVueFlow>
```

[切换画布组件](../examples/panels.md) · [查看完整导入示例](./flow.md#可选画布组件)

<PlaygroundLink example="panels" />
