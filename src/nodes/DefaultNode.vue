<script setup lang="ts">
import type { FlowNode } from '../types.js'
import { computed } from 'vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ node: FlowNode }>()
const label = computed(() => {
  const { label, type, id } = props.node
  return label ?? (type === 'start' ? '开始' : type === 'end' ? '结束' : id)
})
</script>

<template>
  <div class="mvf-card" :class="{ 'mvf-card--start': node.type === 'start', 'mvf-card--end': node.type === 'end' }">
    <span class="mvf-card__label" :title="label">{{ label }}</span>
  </div>
</template>
