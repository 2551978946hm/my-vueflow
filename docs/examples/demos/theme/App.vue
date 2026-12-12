<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, type FlowNode, type FlowEdge } from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'a', label: '提交', x: 0, y: 0 },
  { id: 'b', label: '复核', x: 240, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
const accent = ref('#8054ee')
</script>

<template>
  <label>强调色 <input type="color" v-model="accent" /></label>
  <div class="palette" :style="{ '--accent': accent }">
    <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view>
      <Background />
    </MyVueFlow>
  </div>
</template>

<style scoped>
.palette :deep(.mvf) {
  --mvf-color-primary: var(--accent);
  --mvf-node-border-color: var(--accent);
  --mvf-edge-color: var(--accent);
  --mvf-node-radius: 16px;
}
</style>
