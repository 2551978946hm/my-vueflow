<script setup lang="ts">
import { computed, h, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  ElButton, ElCollapse, ElCollapseItem, ElInput, ElLink, ElMessage, ElMessageBox,
  ElDrawer, ElSwitch, type CollapseModelValue,
} from 'element-plus'
import { File, Repl, useStore } from '@vue/repl'
import PreviewConsole from './Console.vue'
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
import ExampleMenu from './ExampleMenu.vue'
import { catalog, loadExample } from './examples'
import { parseFiles, readHash, shareHash, type Files } from './share'

const requested = new URLSearchParams(location.search).get('example') || 'basic'
const id = Object.hasOwn(catalog, requested) ? requested : 'basic'
const draftKey = 'mvf:playground:' + id
const shared = location.hash.startsWith('#code=')
const review = ref<Files>()
const expanded = ref<CollapseModelValue>([])
const ready = ref(false)
const failed = ref(false)
const status = ref('')
const wide = ref(false)
const viewport = matchMedia('(max-width: 1023px)')
const compact = ref(viewport.matches)
const drawer = ref(false)
const sidebar = ref(true)
function toggleMenu() {
  if (compact.value) {
    drawer.value = true
    return
  }
  sidebar.value = !sidebar.value
  try {
    localStorage.setItem('mvf:playground:sidebar', String(sidebar.value))
  } catch { ElMessage.warning('无法保存侧栏状态') }
}

function resize() {
  compact.value = viewport.matches
  drawer.value = false
  wide.value = false
}
viewport.addEventListener('change', resize)
onUnmounted(() => viewport.removeEventListener('change', resize))

const repl = ref<InstanceType<typeof Repl>>()
// * 与官网共用 VitePress 的外观偏好，未指定时跟随系统。
const appearanceKey = 'vitepress-theme-appearance'
const systemTheme = matchMedia('(prefers-color-scheme: dark)')
function readTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(appearanceKey)
    if (saved === 'dark' || saved === 'light') return saved
  } catch { /* ! 禁用存储时仍可使用系统主题。 */ }
  return systemTheme.matches ? 'dark' : 'light'
}
const theme = ref(readTheme())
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
    sidebar.value = localStorage.getItem('mvf:playground:sidebar') !== 'false'
  } catch { status.value = '浏览器已禁用本地存储' }
  try {
    if (shared) {
      // ! 预览会运行任意代码，分享链接须经读者检查后才能启动。
      review.value = await readHash(location.hash)
      expanded.value = Object.keys(review.value)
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

watch(theme, value => {
  document.documentElement.classList.toggle('dark', value === 'dark')
}, { immediate: true })

function changeTheme(dark: boolean) {
  theme.value = dark ? 'dark' : 'light'
  try { localStorage.setItem(appearanceKey, theme.value) } catch { ElMessage.warning('无法保存主题') }
}

function syncTheme(event: StorageEvent | MediaQueryListEvent) {
  if ('key' in event && event.key && event.key !== appearanceKey) return
  theme.value = readTheme()
}
window.addEventListener('storage', syncTheme)
systemTheme.addEventListener('change', syncTheme)
onUnmounted(() => {
  window.removeEventListener('storage', syncTheme)
  systemTheme.removeEventListener('change', syncTheme)
})

async function reset() {
  try {
    await ElMessageBox.confirm(
      shared ? '离开分享副本并打开本地示例？' : '清除当前示例的编辑并恢复初始代码？',
      shared ? '离开分享副本' : '重置示例',
      { confirmButtonText: shared ? '离开' : '确认重置', cancelButtonText: '取消', type: 'warning' },
    )
  } catch { return }
  if (shared) return openExample(id)
  try {
    localStorage.removeItem(draftKey)
  } catch {
    ElMessage.error('无法清除本地草稿')
    return
  }
  location.reload()
}

async function share() {
  const url = new URL(location.href)
  try {
    url.hash = await shareHash(source.value)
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
</script>

<template>
  <main :class="[theme, { wide }]">
    <header>
      <a class="brand" href="../" aria-label="返回 my-vueflow 首页">
        <img src="../docs/public/flow.svg" width="30" height="30" alt="">
        <strong>my-vueflow</strong><span>Playground</span>
      </a>
      <ElButton text class="menu-toggle" aria-label="切换示例目录"
        :aria-expanded="compact ? drawer : sidebar && !wide"
        @click="toggleMenu" :disabled="wide && !compact">
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
          <rect x="2" y="3" width="16" height="14" rx="2" />
          <path d="M8 3v14" />
        </svg>
        <span>目录</span>
      </ElButton>
      <strong class="current">{{ catalog[id] }}</strong>
      <nav>
        <ElSwitch :model-value="theme === 'dark'" aria-label="切换明暗主题" @change="changeTheme(!!$event)">
          <template #inactive-action>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5" />
            </svg>
          </template>
          <template #active-action>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z" />
            </svg>
          </template>
        </ElSwitch>
        <ElButton :disabled="!ready" @click="reset">重置</ElButton>
        <ElButton type="primary" :disabled="!ready" @click="share">分享</ElButton>
      </nav>
    </header>
    <div class="workspace">
      <ElDrawer v-if="compact" v-model="drawer" title="示例目录" direction="ltr" size="min(310px, 88vw)">
        <ExampleMenu :current="id" />
      </ElDrawer>
      <ExampleMenu v-else-if="sidebar && !wide" :current="id" />
      <div class="workbench">
        <section v-if="failed" class="message">
          <p>{{ shared ? '分享链接无效或内容过大。' : '示例加载失败，请刷新重试。' }}</p>
          <ElLink type="primary" href="?example=basic">打开基础示例</ElLink>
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
          <ElLink type="primary" href="?example=basic">返回基础示例</ElLink>
        </section>
        <Repl v-else-if="ready" ref="repl" :store="store" :editor="CodeMirror" :theme="theme"
          :preview-theme="!id.startsWith('learn-')" :preview-options="previewOptions" :show-import-map="false" :show-ts-config="false"
          :show-compile-output="false" :show-ssr-output="false" :clear-console="false"
          :editor-options="{ autoSaveText: false, showErrorText: '显示错误' }"
          :split-pane-options="{ codeTogglerText: '编辑代码', outputTogglerText: '查看预览' }" />
        <section v-else class="message">正在加载示例…</section>
      </div>
    </div>
    <footer v-if="ready">
      <span role="status">{{ status || '修改源码即可实时预览' }}</span>
      <PreviewConsole />
      <ElButton text @click="repl?.reload()">↻ 刷新预览</ElButton>
      <ElButton text class="expand" :aria-pressed="wide" @click="wide = !wide">{{ wide ? '返回编辑' : '全屏预览' }}</ElButton>
    </footer>
  </main>
</template>
