<script setup lang="ts">
import { Handle, type NodeProps } from 'my-vueflow'

defineProps<NodeProps<{ owner: string }>>()
</script>

<template>
  <div :class="{ selected }">
    <Handle id="in" position="left" type="target" />
    {{ node.label }} {{ data?.owner }}
    <Handle id="out" position="right" type="source" />
  </div>
</template>
