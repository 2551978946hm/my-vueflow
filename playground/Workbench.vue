<script setup lang="ts">
import { computed, h, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  ElButton, ElCollapse, ElCollapseItem, ElInput, ElMessage, ElMessageBox, type CollapseModelValue,
} from 'element-plus'
import { File, Repl, useStore } from '@vue/repl'
import CodeMirror from '@vue/repl/codemirror-editor'
import vueUrl from 'vue/dist/vue.runtime.esm-browser.js?url'
import shimsUrl from 'es-module-shims?url'
import elementUrl from 'element-plus/dist/index.full.min.mjs?url'
import elementCss from 'element-plus/dist/index.css?url'
import siteCss from '../theme/site.css?inline'
import controlsCss from './controls.css?inline'
import elementDarkCss from 'element-plus/theme-chalk/dark/css-vars.css?url'
import approvalCss from './approval/style.css?url'
import flowUrl from '../dist/my-vueflow.js?url'
import flowCss from '../dist/style.css?url'
import { loadExample } from './examples'
import { examplePath } from './paths'
import { parseFiles, readCode, shareCode, type Files } from './share'

const { id } = defineProps<{ id: string, theme: 'dark' | 'light' }>()
const emit = defineEmits<{ reset: [] }>()
const router = useRouter()
const code = useRoute().query.code
const shared = code !== undefined
const draftKey = 'mvf:playground:' + id
const repl = ref<InstanceType<typeof Repl>>()
const review = ref<Files>()
const expanded = ref<CollapseModelValue>([])
const ready = ref(false)
const failed = ref(false)
const status = ref('')
let original = ''
const store = useStore({
  builtinImportMap: ref({ imports: { vue: vueUrl, 'my-vueflow': flowUrl, 'element-plus': elementUrl } }),
  resourceLinks: ref({ esModuleShims: shimsUrl }),
})

const styles = id === 'approval' ? [flowCss, elementCss, elementDarkCss, approvalCss] : id.startsWith('learn-') ? [] : [flowCss]
const previewOptions = {
  headHTML: styles.map(url => `<link rel="stylesheet" href="${url}">`).join('') + `
    <style>
      ${siteCss}
      ${id === 'approval' ? controlsCss : ''}
      body { margin: 0; font: 14px/1.6 var(--site-font); color: var(--vp-c-text-1); background: var(--vp-c-bg); }
      #app > :is(label, button, output) { display: inline-flex; align-items: center; gap: 4px; margin: 10px 0 10px 10px; }
      #app > .mvf { height: calc(100dvh - 72px); min-height: 320px; border-radius: 0; }
      #app > .mvf:only-child { height: 100dvh; border: 0; }
      input { accent-color: var(--vp-c-brand-1); }
    </style>`,
}

function start(files: Files) {
  for (const [name, code] of Object.entries(files)) {
    const path = 'src/' + name
    store.files[path] = new File(path, code)
  }
  review.value = undefined
  ready.value = true
}

let disposed = false
onUnmounted(() => { disposed = true })

onMounted(async () => {
  try {
    if (shared) {
      // ! 预览会运行任意代码，分享链接须经读者检查后才能启动。
      if (typeof code !== 'string') throw new Error('无效的分享链接')
      review.value = await readCode(code)
      expanded.value = Object.keys(review.value)
      status.value = '分享副本 · 不覆盖本地草稿'
      return
    }
    let files = await loadExample(id)
    if (disposed) return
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

async function reset() {
  try {
    await ElMessageBox.confirm(
      shared ? '离开分享副本并打开本地示例？' : '清除当前示例的编辑并恢复初始代码？',
      shared ? '离开分享副本' : '重置示例',
      { confirmButtonText: shared ? '离开' : '确认重置', cancelButtonText: '取消', type: 'warning' },
    )
  } catch { return }
  if (disposed) return
  if (shared) return router.push(examplePath(id))
  try {
    localStorage.removeItem(draftKey)
  } catch {
    ElMessage.error('无法清除本地草稿')
    return
  }
  emit('reset')
}

async function share() {
  const url = new URL(location.href)
  try {
    const code = await shareCode(source.value)
    if (disposed) return
    url.hash = router.resolve({ path: examplePath(id), query: { code } }).fullPath
  } catch {
    ElMessage.error('无法生成分享链接，请检查源码大小或浏览器支持')
    return
  }
  try {
    await navigator.clipboard.writeText(url.href)
    ElMessage.success('分享链接已复制')
  } catch {
    const link = h(ElInput, {
      modelValue: url.href, readonly: true, ariaLabel: '分享链接',
      onFocus: (event: FocusEvent) => (event.target as HTMLInputElement).select(),
    })
    await ElMessageBox.alert(link, '请手动复制分享链接', { confirmButtonText: '关闭' }).catch(() => {})
  }
}

defineExpose({ ready, status, share, reset, reload: () => repl.value?.reload() })
</script>

<template>
  <div class="workbench">
    <section v-if="failed" class="message">
      <p>{{ shared ? '分享链接无效或内容过大。' : '示例加载失败，请刷新重试。' }}</p>
      <RouterLink :to="examplePath('basic')">打开基础示例</RouterLink>
    </section>
    <section v-else-if="review" class="message">
      <h2>检查分享的代码</h2>
      <p>预览可以访问本站数据和网络。请检查所有文件，仅运行可信代码。</p>
      <ElCollapse v-model="expanded">
        <ElCollapseItem v-for="(code, name) in review" :key="name" :title="name" :name="name">
          <pre>{{ code }}</pre>
        </ElCollapseItem>
      </ElCollapse>
      <ElButton type="primary" @click="start(review)">信任并运行</ElButton>
      <RouterLink :to="examplePath('basic')">返回基础示例</RouterLink>
    </section>
    <Repl v-else-if="ready" ref="repl" :store="store" :editor="CodeMirror" :theme="theme"
      :preview-theme="!id.startsWith('learn-')" :preview-options="previewOptions" :show-import-map="false" :show-ts-config="false"
      :show-compile-output="false" :show-ssr-output="false" :clear-console="false"
      :editor-options="{ autoSaveText: false, showErrorText: '显示错误' }"
      :split-pane-options="{ codeTogglerText: '编辑代码', outputTogglerText: '查看预览' }" />
    <section v-else class="message">正在加载示例…</section>
  </div>
</template>
