<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, type FlowNode, type FlowEdge } from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'b', type: 'end', x: 240, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
const locked = ref(true)
</script>

<template>
  <label><input type="checkbox" v-model="locked" /> 只读</label>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    :read-only="locked"
  >
    <Background />
  </MyVueFlow>
</template>
