# 核心概念

## 两个数组描述一张图

```ts
const nodes = [
  { id: 'start', type: 'start', x: 0, y: 0 },
  { id: 'audit', label: '审核', x: 220, y: 40, data: { owner: '小林' } },
]
const edges = [{ source: 'start', target: 'audit', label: '提交' }]
```

节点 ID 在图内唯一。连线用 ID 关联节点，节点改名不会断开连线。父组件持有数组，使用 `v-model:nodes` 和 `v-model:edges` 同步数据。两个数组都可以为空。

## 画布坐标和视口坐标

节点的 x、y 是它左上角的画布坐标。缩放为 2、视口向右平移 30px 时，画布横坐标 100 对应容器内的 230px。平移不会改写节点位置。

## 何时保存

拖动中会连续更新节点。需要持久化时，可以等 `node-drag-stop` 再保存。创建连线后用 `connect` 记录结果，不要把同一条边再插入数组。

[查看事件参数](../api/events.md) · [操作基础流程图](../examples/basic.md)
