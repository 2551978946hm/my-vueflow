<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { ElButton, ElDrawer, ElMessage, ElSwitch } from 'element-plus'
import PreviewConsole from './Console.vue'
import ExampleMenu from './ExampleMenu.vue'
import type Workbench from './Workbench.vue'
import { catalog } from './examples'

const route = useRoute()
const id = computed(() => String(route.name))
const workbench = ref<InstanceType<typeof Workbench>>()
const revision = ref(0)
const wide = ref(false)
const viewport = matchMedia('(max-width: 1023px)')
const compact = ref(viewport.matches)
const drawer = ref(false)
const sidebar = ref(true)
try {
  sidebar.value = localStorage.getItem('mvf:playground:sidebar') !== 'false'
} catch { /* ! 禁用存储时保留默认侧栏。 */ }

watch(() => route.fullPath, () => {
  drawer.value = false
  wide.value = false
})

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
        <template v-if="id !== 'performance'">
          <ElButton :disabled="!workbench?.ready" @click="workbench?.reset()">重置</ElButton>
          <ElButton type="primary" :disabled="!workbench?.ready" @click="workbench?.share()">分享</ElButton>
        </template>
      </nav>
    </header>
    <div class="workspace">
      <ElDrawer v-if="compact" v-model="drawer" title="示例目录" direction="ltr" size="min(310px, 88vw)">
        <ExampleMenu :current="id" @select="drawer = false" />
      </ElDrawer>
      <ExampleMenu v-else v-show="sidebar && !wide" :current="id" />
      <RouterView v-slot="{ Component }">
        <!-- * 每次导航使用独立的编辑器和草稿，保留外层目录与工具栏。 -->
        <component :is="Component" :key="route.fullPath + ':' + revision" ref="workbench"
          :theme="theme" @reset="revision++" />
      </RouterView>
    </div>
    <footer v-if="workbench?.ready">
      <span role="status">{{ workbench.status || '修改源码即可实时预览' }}</span>
      <PreviewConsole />
      <ElButton text @click="workbench.reload()">↻ 刷新预览</ElButton>
      <ElButton text class="expand" :aria-pressed="wide" @click="wide = !wide">{{ wide ? '返回编辑' : '全屏预览' }}</ElButton>
    </footer>
  </main>
</template>
