# Controls

默认位于左下角。可缩小、放大、适应视图或重置平移和缩放。达到缩放上下限或交互忙碌时，相应按钮会禁用。

`MiniMap` 与 `Controls` 的 `position` 支持 `top-left`、`top-right`、`bottom-left`、`bottom-right`。同时使用时建议放在不同角落。

作为 MyVueFlow 的子组件使用。

```vue
<MyVueFlow v-model:nodes="nodes" v-model:edges="edges">
  <Controls position="top-right" />
</MyVueFlow>
```

[切换画布组件](../examples/panels.md) · [查看完整导入示例](./flow.md#可选画布组件)

<PlaygroundLink example="panels" />
