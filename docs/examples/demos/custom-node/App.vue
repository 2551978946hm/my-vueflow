<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import { MyVueFlow, Background, type FlowNode, type FlowEdge } from 'my-vueflow'

import ReviewNode from './ReviewNode.vue'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'review', type: 'review', label: '审核', x: 180, y: 72 },
  { id: 'b', type: 'end', x: 360, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'review' }, { source: 'review', target: 'b' }])
const owner = ref('小林')
watchEffect(() => {
  const review = nodes.value.find(node => node.id === 'review')
  if (review) review.data = { owner: owner.value }
})
</script>

<template>
  <label>负责人 <input v-model="owner" maxlength="8" /></label>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    :node-types="{ review: ReviewNode }"
  >
    <Background />
  </MyVueFlow>
</template>
