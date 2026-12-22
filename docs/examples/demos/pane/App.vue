<script setup lang="ts">
import { ref } from 'vue'
import { Background, Controls, MiniMap, MyVueFlow, type FlowNode, type FlowEdge, type MyVueFlowInstance } from 'my-vueflow'

const flow = ref<MyVueFlowInstance>()
const nodes = ref<FlowNode[]>([
  { id: 'start', type: 'start', x: 0, y: 48, targetPosition: null },
  { id: 'review', label: '审核', x: 200, y: 112 },
  { id: 'finish', type: 'end', x: 400, y: 48, sourcePosition: null },
])
const edges = ref<FlowEdge[]>([
  { source: 'start', target: 'review' },
  { source: 'review', target: 'finish' },
])
const viewport = ref({ x: 60, y: 36, zoom: 1 })
const snap = ref(true)
const background = ref(true)
const select = ref(true)
const tall = ref(false)
</script>

<template>
  <div class="options">
    <label><input v-model="snap" type="checkbox" /> 吸附</label>
    <label><input v-model="background" type="checkbox" /> 网格</label>
    <label><input v-model="select" type="checkbox" /> 左键框选</label>
    <button @click="flow?.fitView({ nodes: ['review'], maxZoom: 2, padding: { right: 120 } })">聚焦审核</button>
    <button @click="tall = !tall">切换高度</button>
  </div>
  <div :style="{ height: tall ? '460px' : '300px' }">
    <MyVueFlow ref="flow" v-model:nodes="nodes" v-model:edges="edges"
      :viewport="viewport" @viewport-change="viewport = $event"
      :translate-extent="[[-500, -400], [1100, 700]]"
      :snap-to-grid="snap" :snap-grid="[20, 16]"
      :selection-on-drag="select" :pan-on-drag="[0, 1, 2]" :pane-drag-threshold="4"
      pan-on-scroll zoom-activation-key-code="Shift"
    >
      <Background v-if="background" variant="lines" :gap="[20, 16]" />
      <Controls />
      <MiniMap />
    </MyVueFlow>
  </div>
</template>

<style scoped>
.options { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px; font-size: 14px; }
label { display: inline-flex; align-items: center; gap: 4px; }
button { padding: 3px 9px; border: 1px solid #94a3b8; border-radius: 6px; cursor: pointer; }
</style>
