<script setup lang="ts">
import { computed } from 'vue'
import { screenRect, useOverlay } from './overlayContext.js'
import type { PanelSide } from '../types.js'

const props = withDefaults(defineProps<{ nodeId: string, position?: PanelSide, offset?: number, isVisible?: boolean }>(),
  { position: 'top', offset: 10, isVisible: undefined })
const { state, selectedNodes } = useOverlay()
const style = computed(() => {
  if (!(props.isVisible ?? selectedNodes.value.has(props.nodeId))) return
  const rect = screenRect(state, props.nodeId)
  if (!rect) return
  const { x, y, width, height } = rect
  const { offset, position } = props
  const dx = position === 'left' ? -1 : position === 'right' ? 1 : 0
  const dy = position === 'top' ? -1 : position === 'bottom' ? 1 : 0
  return {
    left: x + width / 2 + dx * (width / 2 + offset) + 'px',
    top: y + height / 2 + dy * (height / 2 + offset) + 'px',
    transform: `translate(${(dx - 1) * 50}%, ${(dy - 1) * 50}%)`,
  }
})
</script>

<template>
  <div v-if="style" class="mvf-toolbar nopan nowheel" :style="style" @pointerdown.stop @dblclick.stop>
    <slot />
  </div>
</template>
