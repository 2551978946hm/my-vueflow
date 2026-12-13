# 自定义节点

点选审核卡片查看选中状态，再编辑负责人。勾选「展开审核详情」，卡片从 144 × 68 变为 200 × 108，观察端口、连线和小地图如何同步。切换到 ReviewNode.vue 查看两组 CSS。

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
