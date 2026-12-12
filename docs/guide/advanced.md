# 进阶用法

## 在外部按钮中修改流程

持有 `ref<MyVueFlowInstance>()`，挂载后通过实例增删节点。示例在成功后重新居中，失败时保留视图。

```ts
const api = flow.value
if (api && await api.addNode({ id: 'audit', label: '审核', x: 160, y: 20 })) {
  api.fitView()
}
```

[操作编程式 API](../examples/methods.md) · [实例方法](../api/methods.md)

## 给业务数据加类型

使用 `FlowNode<{ owner: string }>` 约束审核节点。data 本身可选，渲染时用 `node.data?.owner` 读取。不同类型混用时先做类型收窄。

[查看完整 TypeScript 用例](../api/types.md)

## 调整局部主题

给画布添加外层容器，在容器内覆盖 `.mvf` 的 CSS 变量。同页的其他画布会保持原样。查看[主题示例](../examples/theme.md)和[变量列表](../api/styles.md)。
