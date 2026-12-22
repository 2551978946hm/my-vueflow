<script setup lang="ts">
import { Handle } from 'my-vueflow'
</script>

<template>
  <div class="review">
    <div class="title">审核</div>
    <input class="nodrag nopan nowheel" aria-label="审核人" placeholder="输入审核人" />
    <Handle id="in" type="target" position="left" :is-connectable-start="false" />
    <Handle id="yes" type="source" position="right" :size="16"
      :offset="{ y: -4 }" :style="{ background: '#168463', borderColor: '#168463' }" />
    <Handle id="no" type="source" position="right" :offset="{ y: 4 }"
      :is-valid-connection="edge => edge.target === 'retry'" />
  </div>
</template>

<style scoped>
.review { width: 144px; padding: 12px; border: 1px solid #94a3b8; border-radius: 10px; background: var(--mvf-surface); }
.title { margin-bottom: 8px; text-align: center; cursor: grab; }
input { width: 100%; box-sizing: border-box; padding: 4px; border: 1px solid #94a3b8; border-radius: 4px; cursor: text; }
</style>
