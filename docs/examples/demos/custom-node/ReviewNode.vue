<script setup lang="ts">
import type { FlowNode } from 'my-vueflow'
defineProps<{ node: FlowNode; data?: { owner: string; expanded: boolean }; selected: boolean }>()
</script>

<template>
  <div class="review" :class="{ selected, expanded: data?.expanded }">
    <strong>{{ node.label }}</strong>
    <small>{{ data?.owner || '未分配' }}</small>
    <small v-if="data?.expanded">请核对申请材料</small>
  </div>
</template>

<style scoped>
.review {
  display: grid;
  align-content: center;
  text-align: center;
  width: 144px;
  height: 68px;
  box-sizing: border-box;
  background: #ede9fe;
  color: #5431b4;
  border: 1px solid #b69cf5;
  border-radius: 8px;
  line-height: 20px;
}
.expanded { width: 200px; height: 108px; }
.selected { background: #ddd6fe; }
small { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
</style>
