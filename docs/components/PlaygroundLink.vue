<script setup lang="ts">
import { examplePath } from '../../playground/paths'
import { withBase } from 'vitepress'

defineProps<{ example: string }>()
</script>

<template>
  <a :href="withBase('/playground/index.html#' + examplePath(example))"
    target="_blank" rel="noopener">在 Playground 中打开 ↗</a>
</template>
