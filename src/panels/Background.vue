<script setup lang="ts">
import { computed, useId, type PropType } from 'vue'
import type { BackgroundVariant, SnapGrid } from '../types.js'
import { useFlowContext } from './flowContext.js'

const props = defineProps({
  variant: { type: String as PropType<BackgroundVariant>, default: 'dots', validator: (value: string) => ['dots', 'lines', 'cross'].includes(value) },
  gap: [Number, Array] as PropType<number | SnapGrid>,
  offset: [Number, Array] as PropType<number | SnapGrid>,
  lineWidth: Number,
  size: { type: Number, default: 1 },
  color: { type: String, default: 'var(--mvf-grid-color)' },
})
const { pan, zoom, grid } = useFlowContext()
const patternId = 'flow-grid-' + useId()
const step = computed(() => {
  const gap = props.gap ?? grid.value ?? 16
  const [x, y] = typeof gap === 'number' ? [gap, gap] : gap
  return { x: Math.max(1, x * zoom.value), y: Math.max(1, y * zoom.value) }
})
const pattern = computed(() => {
  const { x: width, y: height } = step.value
  const cx = width / 2, cy = height / 2
  const offset = props.offset ?? 0
  const [ox, oy] = typeof offset === 'number' ? [offset, offset] : offset
  const x = (pan.value.x + ox * zoom.value - (grid.value ? cx : 0)) % width
  const y = (pan.value.y + oy * zoom.value - (grid.value ? cy : 0)) % height
  const arm = Math.min(cx, cy) / 2
  const dx = props.variant === 'lines' ? cx : arm
  const dy = props.variant === 'lines' ? cy : arm
  const path = `M ${cx - dx} ${cy} h ${dx * 2} M ${cx} ${cy - dy} v ${dy * 2}`
  return { x, y, width, height, cx, cy, arm, path }
})
</script>

<template>
  <svg class="mvf-background" aria-hidden="true" width="100%" height="100%">
    <defs>
      <pattern :id="patternId" patternUnits="userSpaceOnUse"
        :x="pattern.x" :y="pattern.y" :width="pattern.width" :height="pattern.height">
        <circle v-if="variant === 'dots'" :cx="pattern.cx" :cy="pattern.cy" :r="Math.min(size, pattern.arm)" :fill="color" />
        <path v-else :d="pattern.path"
          :stroke="color" :stroke-width="lineWidth ?? size" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" :fill="`url(#${patternId})`" />
  </svg>
</template>
