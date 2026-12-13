<script setup lang="ts">
import { BaseEdge, type EdgeProps } from 'my-vueflow'
defineProps<EdgeProps<{ color: string }>>()
</script>

<template>
  <BaseEdge
    :path="path" :label="edge.label" :label-x="labelX" :label-y="labelY"
    :stroke="selected ? 'blue' : data?.color"
  />
</template>
