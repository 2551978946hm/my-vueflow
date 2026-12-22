<script setup lang="ts">
import type { BaseEdgeProps } from '../types.js'

defineOptions({ inheritAttrs: false })
defineProps<BaseEdgeProps>()
</script>

<template>
  <path
    v-bind="$attrs" class="mvf__edge-path" :d="path"
    :stroke="stroke" :stroke-width="strokeWidth" :stroke-dasharray="strokeDasharray"
  />
  <path class="mvf__edge-hit" :d="path" :style="{ strokeWidth: interactionWidth }" />
  <text
    v-if="label?.trim() && labelX != null && labelY != null"
    class="mvf__edge-text"
    :x="labelX" :y="labelY"
    text-anchor="middle" dominant-baseline="central"
  >{{ label }}</text>
</template>
