<script setup lang="ts">
import { computed, useId, type PropType } from 'vue'
import type { BackgroundVariant } from '../types.js'
import { useFlowContext } from './flowContext.js'

const props = defineProps({
  variant: { type: String as PropType<BackgroundVariant>, default: 'dots', validator: (value: string) => ['dots', 'lines', 'cross'].includes(value) },
  gap: { type: Number, default: 16 },
  size: { type: Number, default: 1 },
  color: { type: String, default: 'var(--mvf-grid-color)' },
})
const { pan, zoom } = useFlowContext()
const patternId = 'flow-grid-' + useId()
const step = computed(() => Math.max(1, props.gap * zoom.value))
const half = computed(() => step.value / 2)
const arm = computed(() => props.variant === 'lines' ? half.value : step.value / 4)
</script>

<template>
  <svg class="mvf-background" aria-hidden="true" width="100%" height="100%">
    <defs>
      <pattern :id="patternId" patternUnits="userSpaceOnUse"
        :x="pan.x % step" :y="pan.y % step" :width="step" :height="step">
        <circle v-if="variant === 'dots'" :cx="half" :cy="half" :r="Math.min(size, step / 4)" :fill="color" />
        <path v-else :d="`M ${half - arm} ${half} h ${arm * 2} M ${half} ${half - arm} v ${arm * 2}`"
          :stroke="color" :stroke-width="size" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" :fill="`url(#${patternId})`" />
  </svg>
</template>
