# 节点边界

将节点拖到画布边缘并停留，观察视图持续平移。取消勾选「允许拖出视口」后再试，节点会停在视口内。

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
