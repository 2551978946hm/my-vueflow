# Handle

### 自定义连接点 Handle

在通过 `nodeTypes` 注册的组件中声明 `Handle`。未声明时保留左侧输入、右侧输出。声明任意一个后，画布只显示该组件声明的端口，因此也可以创建仅输入或仅输出的节点。

```vue
<script setup>
import { Handle } from 'my-vueflow'
defineProps({ node: Object, data: Object, selected: Boolean })
</script>

<template>
  <div>
    {{ node.label }}
    <Handle id="in" type="target" position="left" />
    <Handle id="extra" type="target" position="top" />
    <Handle id="pass" type="source" position="right" />
    <Handle id="retry" type="source" position="bottom" />
    <Handle id="reject" type="source" position="bottom" />
  </div>
</template>
```

| 属性 | 用途 |
| --- | --- |
| `id` | 同类型只有一个端口时可省略，多个时须提供稳定且唯一的非空字符串 |
| `type` | `source` 为输出（实心），`target` 为输入（空心） |
| `position` | `top`、`right`、`bottom` 或 `left`，同侧多个端口按注册顺序等距排列 |

默认箭头指向输入端口，可在[连线配置](./flow.md#连线配置)中修改。

连线用 `sourceHandle` 和 `targetHandle` 保存端口 ID。例如，两个审核节点间可以同时存在这两条连线。

```js
const edges = ref([
  { source: 'a', sourceHandle: 'pass', target: 'b', targetHandle: 'in' },
  { source: 'a', sourceHandle: 'retry', target: 'b', targetHandle: 'extra' },
])
```

旧连线省略端口 ID 时使用对应方向的第一个端口。指定的端口不存在时，画布暂时隐藏连线并保留数据。完整示例见 [ReviewNode.vue](https://github.com/2551978946hm/my-vueflow/blob/main/playground/approval/ReviewNode.vue)。

[尝试多端口连线](../examples/handles.md)

<PlaygroundLink example="handles" />

## 端口权限和位置

默认严格模式下，从输入端拖向输出端也能连线，保存和校验始终按照输出 → 输入排列节点与端口 ID。以下可选参数用于单个 Handle。

| 参数 | 用途 |
| --- | --- |
| `isConnectable` | 总开关，默认开启，不能绕过节点禁用或画布只读 |
| `isConnectableStart`、`isConnectableEnd` | 是否允许从这里发起、在这里松开，默认均允许，与输入输出类型无关 |
| `isValidConnection` | 同步返回布尔值，发起端的函数优先于画布级函数。拖动时即时判断，松开后仍经过异步 `beforeConnect`，通过后重新检查 |
| `size` | 端口外径，默认 14 个画布单位。箭头位置和命中区域随尺寸调整 |
| `offset` | 相对默认均分位置的偏移，如 `{ y: 12 }` 表示向下移动 12 个画布单位 |
| `style` | 圆点样式，如背景、边框颜色。用 `size` 和 `offset` 调整几何位置以保持连线同步 |

[试用反向连接和重连](../examples/connections.md)

## 端口吸附

从输出端口拖出连线，靠近输入端口时，预览线会吸附到端口中心。默认半径为 20 个画布单位，放大到 2 倍后对应屏幕上的 40 像素。可在 `MyVueFlow` 上设置 `:connection-radius="30"` 调整范围，设为 `0` 时仍可直接拖到端口上。

直接命中的相反类型端口优先，否则选取范围内最近的相反类型端口。绿色实线圈表示可以松手尝试连接。默认情况下，自连接、重复连线和禁用连接的端口显示红色虚线圈，预览线继续跟随指针。松手后仍需通过 [beforeConnect](./events.md) 校验。

[试试端口吸附](../examples/handles.md)

## 点击连线与宽松模式

设置 `connectOnClick` 后依次点击两个端口即可连接，点画布空白处取消。分别触发 `click-connect-start`、`click-connect-end`，参数与拖动连接的开始、结束事件相同。点击和拖动共用校验及 `beforeConnect`。手势位移超过 `connectionDragThreshold` 才开始拖线，单位为屏幕像素，开启点击连接时默认 3，否则默认 0。

- `connectionLineType` 使用内置路径类型。`connectionLineStyle` 控制预览样式。`connectionLineComponent` 接收 `from`、`to`、`path`、`status`，渲染 SVG 内容。两端包含位置和方向。状态为 `'valid'`、`'invalid'` 或尚无候选的 `null`。
- `connectionMode="loose"` 允许两个同类型端口连接。保存时用 `sourceHandleType` 或 `targetHandleType` 记录与边方向不同的端口类型。禁止连回同一个端口。
- `allowSelfConnections` 允许在同一个节点的不同端口之间连线。`allowDuplicateConnections` 允许重复边。新建重复边时自动分配缺失的 ID，初始数据请提供唯一 ID。更新或删除重复边时请使用 ID。

## 查询和刷新

```ts
const query = { nodeId: 'review', type: 'source', handleId: 'pass' } as const
const current = api.getConnections(query)
const stop = api.onConnectionsChange(query, edges => {
  canStart.value = edges.length < 2
})
```

仅 `nodeId` 必填。可用初始查询结果设置 `canStart`，再将其绑定到端口的 `isConnectableStart`。调用 `stop()` 取消监听。挂载、卸载和响应式偏移变化会自动更新端口。节点外框尺寸未变时，也可在改变端口偏移后调用 `api.updateNodeInternals('review')` 强制重算位置。
