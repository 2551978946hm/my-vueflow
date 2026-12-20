# 自定义连接点

审核节点有上、下两个输出端口。从下方输出端口拖向结束节点的输入端口，看到绿色圆圈就松手。再拖一次，红色虚线圈提示这条连线已存在。

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Example from './demos/handles/App.vue'
</script>

<DemoBlock :example="Example">

::: code-group

<<< @/examples/demos/handles/App.vue

<<< @/examples/demos/handles/Branch.vue

:::

</DemoBlock>

[查看相关说明](../api/handle.md)
