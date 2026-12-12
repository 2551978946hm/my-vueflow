# 自定义节点

点选审核卡片查看选中状态，再编辑负责人。切换到 ReviewNode.vue 查看卡片如何接收业务数据。

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Example from './demos/custom-node/App.vue'
</script>

<DemoBlock :example="Example">

::: code-group

<<< @/examples/demos/custom-node/App.vue

<<< @/examples/demos/custom-node/ReviewNode.vue

:::

</DemoBlock>

[查看相关说明](../guide/nodes.md)
