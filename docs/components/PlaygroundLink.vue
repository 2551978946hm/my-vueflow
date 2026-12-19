<script setup lang="ts">
import { withBase } from 'vitepress'

defineProps<{ example: string }>()
</script>

<template>
  <a :href="withBase('/playground/index.html?example=' + encodeURIComponent(example))"
    target="_blank" rel="noopener">在 Playground 中打开 ↗</a>
</template>
