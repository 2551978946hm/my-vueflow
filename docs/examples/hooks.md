# 前置钩子

选中节点后按 Delete，分别尝试取消和确认。反向连接到开始节点会被拒绝。

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Example from './demos/hooks/App.vue'
</script>

<DemoBlock :example="Example">

::: code-group

<<< @/examples/demos/hooks/App.vue

:::

</DemoBlock>

[查看相关说明](../api/events.md)
