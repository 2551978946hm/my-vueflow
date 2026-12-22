<script setup lang="ts">
import { computed } from 'vue'
import { useOverlay } from './overlayContext.js'

const props = withDefaults(defineProps<{ edgeId: string, position?: number, offset?: number, isVisible?: boolean }>(),
  { offset: 0, isVisible: undefined })
const { state, lines } = useOverlay()
const anchor = computed(() => {
  const line = lines.value.find(line => line.props.edge.id === props.edgeId)?.props
  if (!line || !(props.isVisible ?? line.selected)) return
  if (props.position != null && typeof document !== 'undefined' && document.createElementNS) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', line.path.split(' M ')[0])
    if (path.getTotalLength) return path.getPointAtLength(path.getTotalLength() * Math.max(0, Math.min(1, props.position)))
  }
  return { x: line.labelX, y: line.labelY }
})
const style = computed(() => anchor.value && ({
  left: state.pan.value.x + anchor.value.x * state.zoom.value + 'px',
  top: state.pan.value.y + anchor.value.y * state.zoom.value - props.offset + 'px',
  transform: 'translate(-50%, -50%)',
}))
</script>

<template>
  <div v-if="style" class="mvf-toolbar nopan nowheel" :style="style" @pointerdown.stop @dblclick.stop>
    <slot />
  </div>
</template>
