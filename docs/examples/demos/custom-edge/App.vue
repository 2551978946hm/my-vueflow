<script setup lang="ts">
import { reactive, ref } from 'vue'
import { MyVueFlow, Background, type FlowNode, type FlowEdge } from 'my-vueflow'
import ArchEdge from './ArchEdge.vue'

const edgeTypes = { arch: ArchEdge }
const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'b', type: 'end', x: 380, y: 0 },
])
const settings = reactive({ lift: 54 })
const edges = ref<FlowEdge[]>([
  { id: 'ab', type: 'arch', source: 'a', target: 'b', label: '流转', data: settings },
])
</script>

<template>
  <template v-if="edges[0]?.id === 'ab'">
    <label>
      连线样式
      <select v-model="edges[0].type">
        <option value="arch">自定义曲线</option>
        <option value="">默认连线</option>
      </select>
    </label>
    <label v-if="edges[0].type === 'arch'">
      弧高
      <input v-model.number="settings.lift" type="range" min="-80" max="80" />
      {{ settings.lift }}
    </label>
  </template>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" :edge-types="edgeTypes" fit-view>
    <Background />
  </MyVueFlow>
</template>

<style scoped>
select {
  appearance: auto;
  padding: 2px 6px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
}
</style>
