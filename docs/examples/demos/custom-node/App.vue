<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import { MyVueFlow, Background, MiniMap, Controls, type FlowNode, type FlowEdge } from 'my-vueflow'

import ReviewNode from './ReviewNode.vue'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'review', type: 'review', label: '审核', x: 156, y: 44 },
  { id: 'b', type: 'end', x: 416, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'review' }, { source: 'review', target: 'b' }])
const owner = ref('小林')
const expanded = ref(false)
watchEffect(() => {
  const review = nodes.value.find(node => node.id === 'review')
  if (review) review.data = { owner: owner.value, expanded: expanded.value }
})
</script>

<template>
  <label>负责人 <input v-model="owner" maxlength="8" /></label>
  <label><input v-model="expanded" type="checkbox" /> 展开审核详情</label>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    :node-types="{ review: ReviewNode }"
  >
    <Background />
    <MiniMap />
    <Controls />
  </MyVueFlow>
</template>
