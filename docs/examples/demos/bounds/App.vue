<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, Controls, type FlowNode, type FlowEdge } from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'b', type: 'end', x: 240, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
const free = ref(false)
</script>

<template>
  <label><input type="checkbox" v-model="free" /> 允许拖出视口</label>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    :node-bounds="free ? 'unbounded' : 'viewport'"
  >
    <Background />
    <Controls />
  </MyVueFlow>
</template>
