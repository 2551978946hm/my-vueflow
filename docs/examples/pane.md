# 画布操作

拖动节点，观察左上角如何对齐间距为 20 × 16 的网格。关闭「网格」后仍会吸附。左键拖动空白处框选，按住空格或用鼠标右键拖动可平移。滚轮平移，按住 Shift 滚轮缩放。

点击「聚焦审核」只适应审核节点，并在右侧留出空间。切换高度后观察小地图的视野框。

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Example from './demos/pane/App.vue'
</script>

<DemoBlock :example="Example">

::: code-group

<<< @/examples/demos/pane/App.vue

:::

</DemoBlock>

[画布配置](../api/flow.md#画布与视口) · [视口方法](../api/methods.md)
