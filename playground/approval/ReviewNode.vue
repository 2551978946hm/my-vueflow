<script setup lang="ts">
import { Handle, type NodeProps } from 'my-vueflow'

defineProps<NodeProps<{ owner: string }>>()
</script>

<template>
  <div class="review" :class="{ active: selected }">
    <Handle id="in" type="target" position="left" />
    <Handle id="extra" type="target" position="top" />
    <Handle id="pass" type="source" position="right" />
    <Handle id="retry" type="source" position="bottom" />
    <Handle id="reject" type="source" position="bottom" />
    <strong :title="node.label">{{ node.label }}</strong>
    <small>{{ data?.owner }}</small>
  </div>
</template>

<style scoped>
.review {
  display: grid;
  align-content: center;
  text-align: center;
  width: 144px;
  height: 76px;
  padding: 0 12px;
  box-sizing: border-box;
  color: #53389e;
  background: #f5f3ff;
  border: 1px solid #b69cf5;
  border-radius: 6px;
}
.active { background: #ede9fe; }
strong { font-size: 14px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
small { font-size: 12px; }
</style>
