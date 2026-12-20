<script setup lang="ts">
import { BaseEdge, type EdgeProps } from 'my-vueflow'

defineProps<EdgeProps<{ color: string }>>()
</script>

<template>
  <g :style="{ color: selected ? 'var(--mvf-color-primary)' : data?.color }" stroke="currentColor">
    <BaseEdge :path="path" :label="edge.label" :label-x="labelX" :label-y="labelY" />
    <circle :cx="labelX" :cy="labelY - 20" r="8" fill="currentColor" stroke="none" />
    <path :d="`M ${labelX - 3.5} ${labelY - 20} l 2.5 2.5 4.5 -5`" stroke="white" stroke-width="1.8" />
  </g>
</template>
