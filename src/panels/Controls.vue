<script setup lang="ts">
import type { ControlsProps } from '../types.js'
import { panelPosition, useFlowContext } from './flowContext.js'

withDefaults(defineProps<ControlsProps>(), {
  position: 'bottom-left',
  showZoom: true,
  showFitView: true,
})
const emit = defineEmits<{ 'interactive-change': [interactive: boolean] }>()
const { viewApi, viewportGesture, zoom, busy, nodes, limits, locked } = useFlowContext()

function toggleLock() {
  if (busy.value) return
  locked.value = !locked.value
  emit('interactive-change', !locked.value)
}
</script>

<template>
  <div class="mvf-controls" :style="panelPosition(position)" role="group" aria-label="视图控制" @wheel.stop>
    <button v-if="showZoom" class="mvf-controls__button" type="button" title="缩小" aria-label="缩小" :disabled="busy || zoom <= limits.min" @click="viewportGesture.run(() => viewApi.zoomOut())">
      <svg class="mvf-controls__icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg>
    </button>
    <span v-if="showZoom" class="mvf-controls__zoom">{{ Math.round(zoom * 100) }}%</span>
    <button v-if="showZoom" class="mvf-controls__button" type="button" title="放大" aria-label="放大" :disabled="busy || zoom >= limits.max" @click="viewportGesture.run(() => viewApi.zoomIn())">
      <svg class="mvf-controls__icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M10 4v12" /></svg>
    </button>
    <button v-if="showFitView" class="mvf-controls__button" type="button" title="适应视图" aria-label="适应视图" :disabled="busy || !nodes.length" @click="viewportGesture.run(() => viewApi.fitView(fitViewOptions))">
      <svg class="mvf-controls__icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7V3h4m6 0h4v4m0 6v4h-4m-6 0H3v-4" /></svg>
    </button>
    <button class="mvf-controls__button" type="button" title="重置视图" aria-label="重置视图" :disabled="busy" @click="viewportGesture.run(() => viewApi.resetView())">
      <svg class="mvf-controls__icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 8a6.7 6.7 0 1 1 .5 5M3.5 3v5h5" /></svg>
    </button>
    <button v-if="showInteractive" class="mvf-controls__button" type="button" :disabled="busy"
      :title="locked ? '解锁交互' : '锁定交互'" :aria-label="locked ? '解锁交互' : '锁定交互'" :aria-pressed="locked" @click="toggleLock">
      <svg class="mvf-controls__icon" viewBox="0 0 20 20" aria-hidden="true">
        <rect x="4" y="9" width="12" height="8" rx="2" />
        <path :d="locked ? 'M6 9V7a4 4 0 0 1 8 0v2' : 'M6 9V7a4 4 0 0 1 8 0'" />
      </svg>
    </button>
  </div>
</template>
