# 只读模式

开启只读后仍可选择、平移和缩放。关闭只读后再尝试拖动节点。

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Example from './demos/readonly/App.vue'
</script>

<DemoBlock :example="Example">

::: code-group

<<< @/examples/demos/readonly/App.vue

:::

</DemoBlock>

[查看相关说明](../guide/interaction.md)
