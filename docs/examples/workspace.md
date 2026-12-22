# 流程图工作区

把左侧的「处理」拖入画布。先缩放再拖入，观察新节点的中心是否落在指针处。开启网格吸附后，中心会对齐网格。拖到画布外松手会取消放置。

点击「保存快照」，调整审核节点的大小、移动视口，再点「恢复」。示例只在内存中保存最近一次快照，刷新页面即清空。点击「通过」可切换连线动画。双击空白处放大，拖动小地图移动视野。

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Example from './demos/workspace/App.vue'
</script>

<DemoBlock :example="Example">

::: code-group

<<< @/examples/demos/workspace/App.vue

:::

</DemoBlock>

[节点与连线](../api/interactions.md) · [视口与手势](../api/viewport.md) · [小地图](../api/minimap.md)
