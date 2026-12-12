<script setup lang="ts">
import { positionProp, panelPosition, useFlowContext } from './flowContext.js'

defineProps({ position: positionProp('bottom-left') })
const { viewApi, zoom, busy, nodes, limits } = useFlowContext()
</script>

<template>
  <div class="mvf-controls" :style="panelPosition(position)" role="group" aria-label="视图控制" @wheel.stop>
    <button class="mvf-controls__button" type="button" title="缩小" aria-label="缩小" :disabled="busy || zoom <= limits.min" @click="viewApi.zoomOut()">
      <svg class="mvf-controls__icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg>
    </button>
    <span class="mvf-controls__zoom">{{ Math.round(zoom * 100) }}%</span>
    <button class="mvf-controls__button" type="button" title="放大" aria-label="放大" :disabled="busy || zoom >= limits.max" @click="viewApi.zoomIn()">
      <svg class="mvf-controls__icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M10 4v12" /></svg>
    </button>
    <button class="mvf-controls__button" type="button" title="适应视图" aria-label="适应视图" :disabled="busy || !nodes.length" @click="viewApi.fitView()">
      <svg class="mvf-controls__icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7V3h4m6 0h4v4m0 6v4h-4m-6 0H3v-4" /></svg>
    </button>
    <button class="mvf-controls__button" type="button" title="重置视图" aria-label="重置视图" :disabled="busy" @click="viewApi.resetView()">
      <svg class="mvf-controls__icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 8a6.7 6.7 0 1 1 .5 5M3.5 3v5h5" /></svg>
    </button>
  </div>
</template>
