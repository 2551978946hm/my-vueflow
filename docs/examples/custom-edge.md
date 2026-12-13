# 自定义连线

拖动弧高滑块，观察标签沿着曲线移动。点击虚线或文字，选中后变成橙色实线。切换为默认连线可对比内置箭头和标签。

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Example from './demos/custom-edge/App.vue'
</script>

<DemoBlock :example="Example">

::: code-group

<<< @/examples/demos/custom-edge/App.vue

<<< @/examples/demos/custom-edge/ArchEdge.vue

:::

</DemoBlock>

App.vue 通过 `edgeTypes` 注册组件。ArchEdge.vue 根据端口坐标生成新路径，并把同一条路径交给 BaseEdge 处理显示和点击。这个例子只画弧线，不含箭头。

[自定义连线指南](../guide/edges.md#自定义连线) · [BaseEdge 与渲染参数](../api/base-edge.md)
