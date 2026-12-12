<script setup lang="ts">
import { onBeforeUnmount, onMounted, provide, shallowReactive } from 'vue'
import type { HandleProps } from '../types.js'
import { handleKey } from './Handle.js'

const emit = defineEmits<{ register: [handles: Set<HandleProps>], unregister: [] }>()
const handles = shallowReactive(new Set<HandleProps>())
provide(handleKey, handles)
onMounted(() => emit('register', handles))
onBeforeUnmount(() => emit('unregister'))
</script>

<template>
  <slot />
</template>
