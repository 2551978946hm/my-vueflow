<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, Controls, type FlowNode, type FlowEdge } from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'b', type: 'end', x: 240, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
const zoom = ref(1)
</script>

<template>
  <output>当前比例 {{ Math.round(zoom * 100) }}%</output>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    :min-zoom="0.25" :max-zoom="3" @viewport-change="zoom = $event.zoom"
  >
    <Background />
    <Controls />
  </MyVueFlow>
</template>
