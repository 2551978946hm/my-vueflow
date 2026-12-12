<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, type FlowNode, type FlowEdge } from 'my-vueflow'

import Branch from './Branch.vue'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'c', type: 'branch', x: 180, y: 64 },
  { id: 'b', type: 'end', x: 360, y: 0 },
])
const edges = ref<FlowEdge[]>([
  { source: 'a', target: 'c', targetHandle: 'in' },
  { source: 'c', sourceHandle: 'pass', target: 'b' },
])
</script>

<template>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    :node-types="{ branch: Branch }"
  >
    <Background />
  </MyVueFlow>
</template>
