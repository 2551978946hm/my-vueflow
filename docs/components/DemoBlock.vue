<script setup lang="ts">
import { useData } from 'vitepress'
import PlaygroundLink from './PlaygroundLink.vue'
import { computed, nextTick, onMounted, ref, type Component } from 'vue'

const { page } = useData()
const props = defineProps<{ example: Component, playground?: string, loadSource?: () => Promise<void> }>()
const playgroundId = computed(() => props.playground ?? page.value.relativePath.replace(/^examples\/|\.md$/g, ''))
const ready = ref(false)
onMounted(() => { ready.value = true })
const revision = ref(0)
const expanded = ref(false)
const source = ref<HTMLElement>()
const message = ref('')

async function showSource() {
  expanded.value = true
  message.value = ''
  if (!props.loadSource) return true
  try {
    await props.loadSource()
    await nextTick()
    return true
  } catch {
    message.value = '源码加载失败，请重试'
    expanded.value = false
    return false
  }
}

function toggleSource() {
  message.value = ''
  if (expanded.value) expanded.value = false
  else void showSource()
}

async function copy() {
  if (!await showSource()) return
  const code = source.value?.querySelector('.blocks > .active code, .blocks > :only-child code')
  if (!code) return
  try {
    await navigator.clipboard.writeText(code.textContent ?? '')
    message.value = '已复制'
  } catch {
    message.value = '请手动复制下方源码'
  }
}
</script>

<template>
  <section class="sample">
    <div class="sample-preview">
      <component v-if="ready" :is="example" :key="revision" />
    </div>
    <div class="sample-tools">
      <span role="status">{{ message }}</span>
      <PlaygroundLink :example="playgroundId" />
      <button @click="revision++; message = ''">重置示例</button>
      <button @click="copy">复制源码</button>
      <button :aria-expanded="expanded" @click="toggleSource">
        {{ expanded ? '收起源码' : '展开源码' }}
      </button>
    </div>
    <div v-show="expanded" ref="source" class="sample-source" @change="message = ''"><slot /></div>
  </section>
</template>
