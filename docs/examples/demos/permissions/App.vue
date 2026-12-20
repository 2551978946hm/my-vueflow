<script setup lang="ts">
import { computed, ref } from 'vue'
import { Background, MyVueFlow, type FlowEdge, type FlowNode } from 'my-vueflow'

const nodes = ref<FlowNode[]>([])
const edges = ref<FlowEdge[]>([])
const task = computed(() => nodes.value.find(node => node.id === 'task'))
const readOnly = ref(false)

function reset() {
  readOnly.value = false
  nodes.value = [
    { id: 'start', type: 'start', x: 0, y: 0, deletable: false },
    {
      id: 'task', label: '审核', x: 160, y: 0,
      draggable: true, selectable: true, connectable: true, deletable: false,
    },
    { id: 'end', type: 'end', x: 320, y: 0, deletable: false },
  ]
  edges.value = [{ source: 'start', target: 'task' }]
}
reset()
</script>

<template>
  <div class="permissions">
    <strong>审核节点</strong>
    <template v-if="task">
      <label><input v-model="task.draggable" type="checkbox" /> 拖动</label>
      <label><input v-model="task.selectable" type="checkbox" /> 选择</label>
      <label><input v-model="task.connectable" type="checkbox" /> 连线</label>
      <label><input v-model="task.deletable" type="checkbox" /> 删除</label>
    </template>
    <span v-else>已删除</span>
    <label><input v-model="readOnly" type="checkbox" /> 全局只读</label>
    <button type="button" @click="reset">恢复初始节点</button>
  </div>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    :nodes-draggable="false" :read-only="readOnly"
  >
    <template #toolbar="{ canDelete, deleteSelection }">
      <button type="button" :disabled="!canDelete" @click="deleteSelection()">删除选中项</button>
    </template>
    <Background />
  </MyVueFlow>
</template>

<style scoped>
.permissions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
.permissions label { display: inline-flex; align-items: center; gap: 4px; }
</style>
