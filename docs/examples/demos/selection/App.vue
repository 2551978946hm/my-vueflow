<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, type FlowNode, type FlowEdge } from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'b', type: 'end', x: 240, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
const count = ref(0)
</script>

<template>
  <output>已选中 {{ count }} 个节点</output>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    @selection-change="count = $event.nodes.length"
  >
    <Background />
  </MyVueFlow>
</template>
