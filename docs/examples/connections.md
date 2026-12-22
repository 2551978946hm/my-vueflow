# 连线编辑

将鼠标移到绿色连线的终点箭头前，等指针变成十字后拖动，把「通过」改接到「归档」。松在空白处会保留原连线。也可以从「归档」的输入端反向拖到审核节点的绿色输出端。再次连接同一对端口时会看到红色提示。

拖动审核标题可以移动节点，在输入框里编辑审核人不会拖动节点。下方输出端发起的连线只能指向「退回」。

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Example from './demos/connections/App.vue'
</script>

<DemoBlock :example="Example">

::: code-group

<<< @/examples/demos/connections/App.vue

<<< @/examples/demos/connections/Review.vue

:::

</DemoBlock>

[连线配置](../api/flow.md#连线配置) · [端口权限](../api/handle.md) · [重连事件](../api/events.md)
