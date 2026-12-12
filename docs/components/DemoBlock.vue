<script setup lang="ts">
import { onMounted, ref, type Component } from 'vue'

defineProps<{ example: Component }>()
const ready = ref(false)
onMounted(() => { ready.value = true })
const revision = ref(0)
const expanded = ref(false)
const source = ref<HTMLElement>()
const message = ref('')

async function copy() {
  expanded.value = true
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
      <button @click="revision++; message = ''">重置示例</button>
      <button @click="copy">复制源码</button>
      <button :aria-expanded="expanded" @click="expanded = !expanded; message = ''">
        {{ expanded ? '收起源码' : '展开源码' }}
      </button>
    </div>
    <div v-show="expanded" ref="source" class="sample-source" @change="message = ''"><slot /></div>
  </section>
</template>
