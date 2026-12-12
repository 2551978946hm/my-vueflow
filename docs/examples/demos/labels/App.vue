<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, type FlowNode, type FlowEdge } from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'b', type: 'end', x: 240, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b', label: '已通过' }])
</script>

<template>
  <label v-if="edges[0]">连线文字 <input v-model="edges[0].label" /></label>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view>
    <Background />
  </MyVueFlow>
</template>
