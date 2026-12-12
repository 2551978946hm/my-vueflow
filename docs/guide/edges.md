# 连线与标签

从实心输出拖到空心输入创建一条有向连线。自连接和相同端口组合的重复连接会被拒绝。不同输出可以连向相同目标。

## 给分支命名

审核节点可以把两个出口分别命名为 pass 和 retry，连线用 `sourceHandle` 选择出口，用 `targetHandle` 指明输入。省略时选择对应方向的第一个端口。

### 连线文字标签

为连线设置可选的字符串 `label`，文字会显示在贝塞尔曲线上，并随节点拖动、画布平移和缩放更新。省略该字段或只填空白字符时不显示标签。

```js
const edges = ref([
  { source: 'start', target: 'review', targetHandle: 'in', label: '提交' },
  { source: 'review', sourceHandle: 'pass', target: 'end', label: '通过' },
])
```

点击标签可选中对应的连线。双击连线或标签会触发 `edge-dblclick`，由应用决定如何编辑。Demo 中可在弹窗中修改文字，清空后保存即可移除标签并保留连线。

[修改连线标签](../examples/labels.md) · [端口规则](../api/handle.md)
