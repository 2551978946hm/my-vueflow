<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, type MyVueFlowInstance, type FlowNode, type FlowEdge } from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'b', type: 'end', x: 240, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
const flow = ref<MyVueFlowInstance>()
const result = ref('')
async function change(action: 'add' | 'edit' | 'remove') {
  const api = flow.value
  if (!api) return
  const ok = action === 'add'
    ? await api.addNode({ id: 'task', label: '新任务', x: 120, y: 100 })
    : action === 'edit'
      ? await api.updateNode('task', { label: '归档' })
      : await api.removeNode('task')
  result.value = ok ? '操作成功' : '请检查任务是否存在'
  if (ok) api.fitView()
}
</script>

<template>
  <button @click="change('add')">添加</button>
  <button @click="change('edit')">改名</button>
  <button @click="result = flow?.getNode('task')?.label ?? '未找到'">查询</button>
  <button @click="change('remove')">移除</button>
  <output>{{ result }}</output>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view
    ref="flow"
  >
    <Background />
  </MyVueFlow>
</template>
