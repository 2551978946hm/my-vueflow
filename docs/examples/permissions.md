# 节点交互权限

画布默认禁止拖动，只有审核节点允许拖动。试着把审核连到结束，再切换连线权限，已有连线会保留。勾选「删除」后选中审核，点击「删除选中项」。开启全局只读后，仍可选择节点。

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Example from './demos/permissions/App.vue'
</script>

<DemoBlock :example="Example">

::: code-group

<<< @/examples/demos/permissions/App.vue

:::

</DemoBlock>

[查看相关说明](../api/flow.md#节点交互权限)
