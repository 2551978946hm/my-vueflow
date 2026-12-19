<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { File, Repl, useStore } from '@vue/repl'
import PreviewConsole from './Console.vue'
import CodeMirror from '@vue/repl/codemirror-editor'
import vueUrl from 'vue/dist/vue.runtime.esm-browser.js?url'
import shimsUrl from 'es-module-shims?url'
import elementUrl from 'element-plus/dist/index.full.min.mjs?url'
import elementCss from 'element-plus/dist/index.css?url'
import demoCss from '../demo/style.css?url'
import flowUrl from '../dist/my-vueflow.js?url'
import flowCss from '../dist/style.css?url'
import { catalog, lessons, loadExample } from './examples'
import { parseFiles, readHash, shareHash, type Files } from './share'

const requested = new URLSearchParams(location.search).get('example') || 'basic'
const id = Object.hasOwn(catalog, requested) || Object.hasOwn(lessons, requested) ? requested : 'basic'
const draftKey = 'mvf:playground:' + id
const shared = location.hash.startsWith('#code=')
const review = ref<Files>()
const ready = ref(false)
const failed = ref(false)
const status = ref('')
const notice = ref('')
const wide = ref(false)
const repl = ref<InstanceType<typeof Repl>>()
const theme = ref<'dark' | 'light'>('light')
let original = ''
const store = useStore({
  builtinImportMap: ref({ imports: { vue: vueUrl, 'my-vueflow': flowUrl, 'element-plus': elementUrl } }),
  resourceLinks: ref({ esModuleShims: shimsUrl }),
})

const styles = id === 'approval' ? [flowCss, elementCss, demoCss] : id.startsWith('learn-') ? [] : [flowCss]
const previewOptions = {
  headHTML: styles.map(url => `<link rel="stylesheet" href="${url}">`).join('') + `
    <style>
      body { margin: 0; font: 14px/1.6 system-ui, sans-serif; color: #161a32; background: white; }
      #app > :is(label, button, output) { display: inline-flex; align-items: center; gap: 4px; margin: 10px 0 10px 10px; }
      #app > .mvf { height: calc(100dvh - 72px); min-height: 320px; border-radius: 0; }
      #app > .mvf:only-child { height: 100dvh; border: 0; }
      html.dark body { background: #171a2a; color: #f2f4ff; }
      html.dark .mvf { --mvf-background: #171a2a; --mvf-grid-color: #393e59; --mvf-edge-color: #abb6d9; }
      input { accent-color: #635bff; }
    </style>`,
}

function openExample(example: string) {
  location.assign('?example=' + encodeURIComponent(example))
}

function start(files: Files) {
  for (const [name, code] of Object.entries(files)) {
    const path = 'src/' + name
    store.files[path] = new File(path, code)
  }
  review.value = undefined
  ready.value = true
}

onMounted(async () => {
  try {
    if (localStorage.getItem('mvf:theme') === 'dark') theme.value = 'dark'
  } catch { status.value = '浏览器已禁用本地存储' }
  try {
    if (shared) {
      // ! 预览会运行任意代码，分享链接须经读者检查后才能启动。
      review.value = await readHash(location.hash)
      status.value = '分享副本 · 不覆盖本地草稿'
      return
    }
    let files = await loadExample(id)
    original = JSON.stringify(files)
    try {
      const draft = localStorage.getItem(draftKey)
      if (draft) {
        files = parseFiles(draft)
        status.value = '已恢复本地草稿'
      }
    } catch { status.value = '无法读取本地草稿' }
    start(files)
  } catch { failed.value = true }
})

const source = computed(() => {
  const files = store.getFiles()
  delete files['import-map.json']
  delete files['tsconfig.json']
  return files
})

watch(source, files => {
  if (!ready.value || shared) return
  try {
    const json = JSON.stringify(files)
    if (json === original) {
      localStorage.removeItem(draftKey)
      status.value = ''
    } else {
      localStorage.setItem(draftKey, json)
      status.value = '已保存到本机'
    }
  } catch { status.value = '本地保存失败' }
}, { flush: 'sync' })

function toggleTheme() {
  theme.value = theme.value === 'light' ? 'dark' : 'light'
  try { localStorage.setItem('mvf:theme', theme.value) } catch { status.value = '无法保存主题' }
}

function reset() {
  if (!confirm(shared ? '离开分享副本并打开本地示例？' : '清除当前示例的编辑并恢复初始代码？')) return
  if (shared) return openExample(id)
  try { localStorage.removeItem(draftKey) } catch { status.value = '本地草稿清理失败' }
  location.reload()
}

let timer: number
async function share() {
  const url = new URL(location.href)
  try {
    url.hash = await shareHash(source.value)
    try {
      await navigator.clipboard.writeText(url.href)
    } catch {
      prompt('复制分享链接', url.href)
      return
    }
    notice.value = '分享链接已复制'
  } catch {
    notice.value = '无法生成分享链接，请检查源码大小或浏览器支持'
  }
  clearTimeout(timer)
  timer = window.setTimeout(() => { notice.value = '' }, 3000)
}
</script>

<template>
  <main :class="[theme, { wide }]">
    <header>
      <a class="brand" href="../" aria-label="返回 my-vueflow 首页">
        <img src="../docs/public/flow.svg" width="30" height="30" alt="">
        <strong>my-vueflow</strong><span>Playground</span>
      </a>
      <select aria-label="选择示例" :value="id" @change="openExample(($event.target as HTMLSelectElement).value)">
        <optgroup label="组件示例">
          <option v-for="(label, key) in catalog" :key="key" :value="key">{{ label }}</option>
        </optgroup>
        <optgroup label="手写教程">
          <option v-for="(label, key) in lessons" :key="key" :value="key">{{ label }}</option>
        </optgroup>
      </select>
      <nav>
        <a href="../demo/index.html" target="_blank" rel="noopener">完整 Demo ↗</a>
        <button aria-label="切换明暗主题" @click="toggleTheme">{{ theme === 'light' ? '☾' : '☀' }}</button>
        <button :disabled="!ready" @click="reset">重置</button>
        <button class="share" :disabled="!ready" @click="share">分享</button>
      </nav>
    </header>
    <section v-if="failed" class="message">
      <p>{{ shared ? '分享链接无效或内容过大。' : '示例加载失败，请刷新重试。' }}</p>
      <a href="?example=basic">打开基础示例</a>
    </section>
    <section v-else-if="review" class="message">
      <h2>检查分享的代码</h2>
      <p>预览可以访问本站数据和网络。请检查所有文件，仅运行可信代码。</p>
      <details v-for="(code, name) in review" :key="name" open>
        <summary>{{ name }}</summary>
        <pre>{{ code }}</pre>
      </details>
      <button class="share" @click="start(review)">信任并运行</button>
      <a href="?example=basic">返回基础示例</a>
    </section>
    <Repl v-else-if="ready" ref="repl" :store="store" :editor="CodeMirror" :theme="theme"
      :preview-theme="!id.startsWith('learn-') && id !== 'approval'" :preview-options="previewOptions" :show-import-map="false" :show-ts-config="false"
      :show-compile-output="false" :show-ssr-output="false" :clear-console="false"
      :editor-options="{ autoSaveText: false, showErrorText: '显示错误' }"
      :split-pane-options="{ codeTogglerText: '编辑代码', outputTogglerText: '查看预览' }" />
    <section v-else class="message">正在加载示例…</section>
    <footer v-if="ready">
      <span role="status">{{ notice || status || '修改源码即可实时预览' }}</span>
      <PreviewConsole />
      <button @click="repl?.reload()">↻ 刷新预览</button>
      <button class="expand" :aria-pressed="wide" @click="wide = !wide">{{ wide ? '返回编辑' : '全屏预览' }}</button>
    </footer>
  </main>
</template>
