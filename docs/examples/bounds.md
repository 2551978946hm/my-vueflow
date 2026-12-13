# 节点边界

拖动节点，让外框贴住画布任意一边，再继续向外拖。鼠标还在画布内时，视图就会开始平移。取消勾选「允许拖出视口」后再试，节点会停在视口内。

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
