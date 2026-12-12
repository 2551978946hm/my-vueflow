<script setup lang="ts">
import type { FlowNode } from 'my-vueflow'
defineProps<{ node: FlowNode; data?: { owner: string }; selected: boolean }>()
</script>

<template>
  <div class="review" :class="{ selected }">
    <strong>{{ node.label }}</strong>
    <small>{{ data?.owner || '未分配' }}</small>
  </div>
</template>

<style scoped>
.review {
  display: grid;
  align-content: center;
  text-align: center;
  height: 100%;
  background: #ede9fe;
  color: #5431b4;
  border: 1px solid #b69cf5;
  border-radius: 8px;
  line-height: 20px;
}
.selected { background: #ddd6fe; }
small { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
</style>
