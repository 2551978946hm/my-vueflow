<script setup lang="ts">
import { ref } from 'vue'
import { Background, MyVueFlow, type FlowNode, type FlowEdge } from 'my-vueflow'
import Review from './Review.vue'

const nodes = ref<FlowNode[]>([
  { id: 'start', type: 'start', x: 0, y: 74, targetPosition: null },
  { id: 'review', type: 'review', x: 184, y: 48, dragHandle: '.title' },
  { id: 'approve', label: '通过', x: 448, y: 0, sourcePosition: null },
  { id: 'retry', label: '退回', x: 448, y: 148, sourcePosition: null },
  { id: 'archive', label: '归档', x: 448, y: 74, sourcePosition: null },
])
const edges = ref<FlowEdge[]>([
  { id: 'submit', source: 'start', target: 'review', type: 'straight', deletable: false, reconnectable: false },
  { id: 'accept', source: 'review', sourceHandle: 'yes', target: 'approve', type: 'smoothstep',
    stroke: '#168463', label: '通过', reconnectable: 'target', selected: true,
    markerEnd: { type: 'arrowclosed', width: 9, height: 10 } },
  { id: 'reject', source: 'review', sourceHandle: 'no', target: 'retry', type: 'step',
    stroke: '#b45309', strokeDasharray: '5 4', markerStart: { type: 'arrow' } },
])
</script>

<template>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    :node-types="{ review: Review }" :node-drag-threshold="4"
    :default-edge-options="{ stroke: '#64748b', strokeWidth: 2 }"
    :is-valid-connection="edge => edge.target !== 'archive' || edge.source === 'review'"
  >
    <Background />
  </MyVueFlow>
</template>
