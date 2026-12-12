# 节点与连接点

内置 `start` 和 `end` 适合标记流程起止。普通节点直接显示 label 或 ID。想在审核卡上显示负责人，可以把业务数据存进 `data`，再通过 `node-types` 注册组件。

## 显示业务数据

[打开审核节点示例](../examples/custom-node.md)，编辑负责人，观察卡片如何跟随数据变化。在源码面板中，对照 App.vue 的类型注册与 ReviewNode.vue 的模板。

## 声明端口

默认左侧输入、右侧输出。声明自定义端口后，要列出全部需要的端口。用稳定 ID 引用端口，避免业务标签改名影响连接。

[试用自定义端口](../examples/handles.md) · [Handle 参数](../api/handle.md) · [节点注册代码](../api/flow.md#节点类型)
