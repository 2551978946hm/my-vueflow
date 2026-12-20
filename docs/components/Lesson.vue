<script setup lang="ts">
import { ref, type Component } from 'vue'
import DemoBlock from './DemoBlock.vue'

type Files = Record<string, string>
const props = defineProps<{
  step: { id: string, example: Component, source: () => Promise<{ default: Files }> }
  initial?: string
}>()
const current = ref(props.initial ?? 'App.vue')
const files = ref<Files>()
function selectFile(name: string, event: MouseEvent) {
  current.value = name
  event.currentTarget?.dispatchEvent(new Event('change', { bubbles: true }))
}
async function loadSource() {
  files.value ??= (await props.step.source()).default
}
</script>

<template>
  <DemoBlock :example="step.example" :playground="'learn-' + step.id" :load-source="loadSource">
    <div class="tabs">
      <button v-for="(_, name) in files" :key="name" :aria-pressed="current === name"
        @click="selectFile(name, $event)">{{ name }}</button>
    </div>
    <div class="blocks">
      <pre class="active"><code>{{ files?.[current] }}</code></pre>
    </div>
  </DemoBlock>
</template>

<style scoped>
.tabs { display: flex; overflow: auto; background: var(--vp-c-bg-alt); }
.tabs button { padding: 10px 14px; font: 13px var(--vp-font-family-mono); white-space: nowrap; }
.tabs [aria-pressed=true] { color: var(--vp-c-brand-1); box-shadow: inset 0 -2px; }
.blocks pre { overflow: auto; margin: 0; padding: 16px; background: var(--vp-code-block-bg); }
.blocks pre code { font-size: 13px; white-space: pre; color: var(--vp-c-text-1); }
</style>
