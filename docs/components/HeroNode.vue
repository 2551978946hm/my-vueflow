<script setup lang="ts">
import { Handle, type FlowNode } from 'my-vueflow'

defineProps<{ node: FlowNode }>()
const paths: Record<string, string> = {
  start: 'M7 4l12 8-12 8z',
  review: 'M5 4h14v16H5z M9 4V2h6v2 M8 12l3 3 5-6',
  end: 'M4 12l5 5L20 6',
  back: 'M9 5l-6 6 6 6 M3 11h11q6 0 6 7',
}
</script>

<template>
  <div class="stage" :class="node.id">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path :d="paths[node.id]" />
    </svg>
    {{ node.label }}
    <Handle id="in" type="target" position="left" />
    <Handle id="out" type="source" position="right" />
    <Handle v-if="node.id === 'review'" id="return" type="source" position="bottom" />
  </div>
</template>

<style scoped>
.stage {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 98px;
  height: 52px;
  border: 1px solid var(--mvf-border-color);
  background: var(--mvf-surface);
  border-radius: var(--mvf-node-radius);
  box-shadow: 0 5px 14px #38479e14;
  font-size: 15px;
  font-weight: 600;
}
.start svg { color: #5065f8; fill: currentColor; }
.review { color: white; background: linear-gradient(120deg,#525af5,#8643e9); border: none; box-shadow: 0 6px 20px #744bea4d; }
.end svg { color: #0db58c; }
.back svg { color: #ef9039; }
</style>
