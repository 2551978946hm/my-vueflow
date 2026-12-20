<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { ElButton } from 'element-plus'

const open = ref(false)
const logs = ref<string[]>([])

function format(value: unknown) {
  if (value instanceof Error) return value.message
  if (typeof value !== 'object') return String(value)
  try { return JSON.stringify(value) } catch { return '[对象]' }
}

function receive(event: MessageEvent) {
  // * 只接收 REPL 预览窗口发出的控制台消息。
  const frame = document.querySelector<HTMLIFrameElement>('.vue-repl iframe')
  if (!frame || event.source !== frame.contentWindow || event.data?.action !== 'console') return
  const { level, args } = event.data
  if (level === 'clear') logs.value = []
  else if (Array.isArray(args) && typeof level === 'string') {
    logs.value.push(`[${level}] ${args.map(format).join(' ')}`.slice(0, 4000))
    if (logs.value.length > 100) logs.value.shift()
  }
}

onMounted(() => window.addEventListener('message', receive))
onUnmounted(() => window.removeEventListener('message', receive))
</script>

<template>
  <ElButton text :aria-expanded="open" @click="open = !open">控制台 {{ logs.length || '' }} {{ open ? '⌄' : '⌃' }}</ElButton>
  <section v-if="open" class="logs">
    <ElButton text @click="logs = []">清空</ElButton>
    <pre>{{ logs.join('\n') || '暂无输出' }}</pre>
  </section>
</template>

<style scoped>
.logs { order: 1; width: 100%; border-top: 1px solid var(--line); }
.logs button { float: right; }
pre { margin: 0; padding: 10px 0; height: 18vh; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
