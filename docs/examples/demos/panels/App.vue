<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, Controls, MiniMap, type FlowNode, type FlowEdge } from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'b', type: 'end', x: 240, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
const grid = ref(true)
const map = ref(true)
const controls = ref(true)
</script>

<template>
  <label><input type="checkbox" v-model="grid" /> 网格</label>
  <label><input type="checkbox" v-model="map" /> 小地图</label>
  <label><input type="checkbox" v-model="controls" /> 控件</label>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view>
    <Background v-if="grid" variant="lines" />
    <MiniMap v-if="map" />
    <Controls v-if="controls" />
  </MyVueFlow>
</template>
