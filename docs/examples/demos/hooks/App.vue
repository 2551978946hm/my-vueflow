<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, type FlowSelection, type FlowNode, type FlowEdge } from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'b', type: 'end', x: 240, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
function confirmDelete({ nodes, edges }: FlowSelection) {
  return window.confirm(`删除 ${nodes.length} 个节点和 ${edges.length} 条连线？`)
}
</script>

<template>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    :before-delete="confirmDelete"
    :before-connect="edge => edge.target !== 'a'"
  >
    <Background />
    <template #toolbar="{ canDelete, deleteSelection }">
      <button :disabled="!canDelete" @click="deleteSelection()">删除选中项</button>
    </template>
  </MyVueFlow>
</template>
