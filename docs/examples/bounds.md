# 节点边界

示例将节点限制在宽 400、高 200 的矩形内。拖动节点直到它停下，再缩放画布，观察拖动范围是否改变。

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Example from './demos/bounds/App.vue'
</script>

<DemoBlock :example="Example">

::: code-group

<<< @/examples/demos/bounds/App.vue

:::

</DemoBlock>

[查看相关说明](../guide/canvas.md)
