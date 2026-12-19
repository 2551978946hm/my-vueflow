<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, Controls, type FlowNode, type FlowEdge } from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'b', type: 'end', x: 240, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
</script>

<template>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    :node-bounds="{ x: -30, y: -74, width: 400, height: 200 }"
  >
    <Background />
    <Controls />
  </MyVueFlow>
</template>
