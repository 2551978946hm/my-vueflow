<script setup lang="ts">
import type { NodeProps } from 'my-vueflow'
defineProps<NodeProps>()
</script>

<template>
  <div class="task" :title="node.label">{{ node.label }}</div>
</template>

<style scoped>
.task {
  box-sizing: border-box;
  width: 128px;
  height: 52px;
  padding: 0 12px;
  line-height: 50px;
  text-align: center;
  color: #215ca9;
  background: #eef6ff;
  border: 1px solid #82b6f4;
  border-radius: 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
