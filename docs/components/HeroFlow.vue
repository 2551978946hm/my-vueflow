<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, Controls, type FlowNode, type FlowEdge } from 'my-vueflow'
import HeroNode from './HeroNode.vue'

const nodes = ref<FlowNode[]>([
  { id: 'start', type: 'stage', label: '开始', x: 0, y: 60 },
  { id: 'review', type: 'stage', label: '审核', x: 172, y: 60 },
  { id: 'end', type: 'stage', label: '结束', x: 370, y: 0 },
  { id: 'back', type: 'stage', label: '修改', x: 370, y: 158 },
])
const edges = ref<FlowEdge[]>([
  { source: 'start', target: 'review' },
  { source: 'review', target: 'end', label: '通过' },
  { source: 'review', sourceHandle: 'return', target: 'back', label: '退回' },
])
</script>

<template>
  <MyVueFlow
    v-model:nodes="nodes" v-model:edges="edges" :node-types="{ stage: HeroNode }"
    fit-view :fit-view-options="{ padding: 30, maxZoom: 1.12 }" :min-zoom="0.2"
  >
    <Background :gap="18" />
    <Controls />
  </MyVueFlow>
</template>
