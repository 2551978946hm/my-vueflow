<script setup lang="ts">
import { computed } from 'vue'
import type { PanelProps, PanelSlots } from '../types.js'
import { useFlowContext } from './flowContext.js'

useFlowContext()
const props = withDefaults(defineProps<Omit<PanelProps, 'visible'>>(), { position: 'top', showToggle: true })
defineSlots<PanelSlots>()
const visible = defineModel<boolean>('visible', { default: true })
const sides = { top: '顶部', bottom: '底部', left: '左侧', right: '右侧' }
const angles = { top: 0, bottom: 180, left: -90, right: 90 }
const action = computed(() => (visible.value ? '收起' : '展开') + sides[props.position] + '面板')

function toggle() {
  visible.value = !visible.value
}
</script>

<template>
  <div class="mvf-panel" :class="`mvf-panel--${position}`" @wheel.stop>
    <div
      class="mvf-panel__content" :class="contentClass" :hidden="!visible"
      :style="[contentStyle, !visible && { display: 'none' }]"
    >
      <slot />
    </div>
    <slot v-if="showToggle" name="toggle" :visible="visible" :position="position" :toggle="toggle">
      <button
        type="button" class="mvf-panel__toggle"
        :class="{ 'mvf-panel__toggle--side': position === 'left' || position === 'right' }"
        :aria-expanded="visible" :aria-label="action" :title="action"
        @click="toggle"
      >
        <svg class="mvf-panel__icon" viewBox="0 0 16 16" aria-hidden="true">
          <path :transform="`rotate(${angles[position] + (visible ? 180 : 0)} 8 8)`" d="m4 6 4 4 4-4" />
        </svg>
      </button>
    </slot>
  </div>
</template>
