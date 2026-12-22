# 视口与手势

视口 `{ x, y, zoom }` 把画布坐标映射到屏幕。相对画布内沿，节点的显示位置为 `(node.x * zoom + x, node.y * zoom + y)`。例如视图放大到 2 倍并向左平移 100px 时，横坐标为 80 的节点显示在内沿右侧 60px。

## 监听视口

画布首次得到非零宽高时，组件实例的 `viewportInitialized` 变为 `true` 并触发一次 `viewport-init`。此时可以调用视图方法。异步加载节点或测量自定义节点后，初次 `fitView` 仍可能进一步调整视口。

| 事件 | 参数 | 时机 |
| --- | --- | --- |
| `viewport-init` | `viewport` | 视口可用 |
| `viewport-start` | `viewport, source` | 平移、缩放或动画开始，传入开始时的视口 |
| `viewport-change` | `viewport` | 每次平移量或缩放值变化 |
| `viewport-end` | `viewport, source` | 手势结束、动画完成或被中断，传入最后一次变更的视口 |

`source` 为 `'gesture'` 或 `'api'`。鼠标、触摸、交互式小地图和控制按钮属于手势。实例方法和初次适应视图属于程序调用。连续滚轮操作在最后一次变化后约 150ms 结束。

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, type Viewport, type ViewportSource } from 'my-vueflow'

const viewport = ref<Viewport>({ x: 0, y: 0, zoom: 1 })
const saved = ref<Viewport>()

function remember(view: Viewport, source: ViewportSource) {
  if (source === 'gesture') saved.value = view
}
</script>

<template>
  <MyVueFlow
    :nodes="[]" :edges="[]"
    :viewport="viewport"
    @viewport-change="viewport = $event"
    @viewport-end="remember"
  />
</template>
```

受控模式下，`viewport-change` 发出变更请求，`viewport-end` 携带最后一次请求的值。父组件回写 `viewport` 后才更新画面，单独改变外部值不会重复发出事件。恢复已保存的视图时，可传受控 `viewport`，或传 `defaultViewport` 并关闭首次 `fitView`。

## 手势

- `zoomOnPinch` 默认开启。在画布空白处按下双指，改变间距即可缩放，双指中点下的画布位置跟随中点移动。浏览器把触控板捏合报告为带 Ctrl 的滚轮事件，此开关也控制 Ctrl + 滚轮。关闭普通滚轮缩放后，捏合仍可单独使用。
- `zoomOnDoubleClick` 默认关闭。启用后，双击空白画布围绕指针放大到当前的 2 倍，按住 Shift 双击缩小到一半。原有的 `canvas-dblclick` 先触发，返回缩放前的画布坐标。双击节点仍由节点处理。
- 手势、[小地图](./minimap.md)和实例方法均遵守 `minZoom`、`maxZoom` 和 `translateExtent`。其他操作见[画布属性](./flow.md)与[控制按钮](./controls.md)。

## 动画

`ViewportOptions` 支持以下参数。

| 参数 | 说明 |
| --- | --- |
| `duration` | 毫秒，默认 0，立即应用 |
| `ease` | 输入和输出均为 0 到 1 的进度函数，默认平滑加速和减速 |
| `interpolate` | 默认 `'smooth'`，按画布中心与可见范围插值。选 `'linear'` 时直接插值平移量和缩放值 |

```ts
const options = { duration: 400, ease: (t: number) => t, interpolate: 'linear' } as const

api.setViewport({ x: -100, y: 20, zoom: 1.5 }, options)
api.setCenter(320, 180, { zoom: 1.2, duration: 350 })
api.zoomTo(1.5, options)
api.zoomIn(options)
api.zoomOut(options)
api.fitBounds({ x: 0, y: 0, width: 640, height: 360 }, options)
api.fitView({ nodes: ['a', 'b'], padding: 40, duration: 300 })
```

上面每行均是独立调用。`setCenter(x, y, zoom, options)` 也可继续使用数值缩放参数。方法返回 `true` 表示请求已接受，动画完成时可通过 `viewport-end` 获取最终视口。新操作会从当前显示位置接管，打断尚未完成的动画。

[查看实例方法与坐标换算](./methods.md)
