# 交互与权限

## 批量操作

按住 Shift 从空白处框选，或用 Ctrl / ⌘ 逐项调整。画布聚焦时按 Delete 或 Backspace 会删除选中项和关联线。可在[选择示例](../examples/selection.md)中观察选中数量。

## 保护数据

先用[只读模式](../examples/readonly.md)限制整体编辑。用 `nodes-draggable` 配置默认拖动权限，也可以[为单个节点设置交互权限](../api/flow.md#节点交互权限)。应用还需要控制自定义节点里的输入框和外部表单。

## 在操作前校验

需要确认时给 `before-delete` 传入返回布尔值或 Promise 的函数。只有明确同意才会删除。用 `delete` 事件记录实际删除的成员。

[试用前置钩子](../examples/hooks.md) · [事件参数和触发时机](../api/events.md)
