<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { examplePath } from './paths'
import { ElInput } from 'element-plus'
import { cases, chapters, components } from './examples'

const props = defineProps<{ current: string }>()
const query = ref('')
const list = ref<HTMLElement>()
const key = 'mvf:playground:groups'
const tutorial = '手写教程'
const sections = [
  { title: components.title, groups: [components] },
  { title: tutorial, groups: chapters },
  { title: cases.title, groups: [cases] },
]
const open = ref(new Set([components.title, tutorial, cases.title]))
try {
  const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
  if (Array.isArray(saved)) open.value = new Set(saved)
} catch { /* ! 存储不可用时仍允许切换目录。 */ }

const emit = defineEmits<{ select: [] }>()
watch(() => props.current, async current => {
  for (const section of sections) {
    const active = section.groups.find(group => Object.hasOwn(group.items, current))
    if (active) {
      open.value.add(section.title)
      open.value.add(active.title)
    }
  }
  await nextTick()
  list.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
}, { immediate: true })

function toggle(title: string) {
  if (open.value.has(title)) open.value.delete(title)
  else open.value.add(title)
  try {
    localStorage.setItem(key, JSON.stringify([...open.value]))
  } catch { /* ! 当前页面仍保留展开状态。 */ }
}

const term = computed(() => query.value.trim().toLowerCase())
const isOpen = (title: string) => !!term.value || open.value.has(title)

// * 搜索临时展开命中的分组，清空后恢复读者的目录。
const results = computed(() => sections.map(section => ({
  title: section.title,
  groups: section.groups.map(group => ({
    title: group.title,
    entries: Object.entries(group.items).filter(([, label]) =>
      [section.title, group.title, label].some(text => text.toLowerCase().includes(term.value))),
  })).filter(group => group.entries.length),
})).filter(section => section.groups.length))

</script>

<template>
  <aside aria-label="示例目录">
    <ElInput v-model="query" clearable placeholder="搜索示例或教程" aria-label="搜索示例或教程"
      @keydown.esc="query = ''">
      <template #prefix>
        <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
          <circle cx="8" cy="8" r="6" />
          <path d="m12.5 12.5 5 5" />
        </svg>
      </template>
    </ElInput>
    <div ref="list" class="directory">
      <p v-if="!results.length">未找到匹配的示例或教程</p>
      <section v-for="section in results" :key="section.title">
        <button class="category" :aria-expanded="isOpen(section.title)"
          :disabled="!!term" @click="toggle(section.title)">
          {{ section.title }}
        </button>
        <template v-if="isOpen(section.title)">
          <template v-for="group in section.groups" :key="group.title">
            <button v-if="section.title === tutorial" class="chapter"
              :aria-expanded="isOpen(group.title)"
              :disabled="!!term" @click="toggle(group.title)">
              {{ group.title }}
            </button>
            <template v-if="isOpen(group.title)">
              <RouterLink v-for="[id, label] in group.entries" :key="id" :to="examplePath(id)"
                @click="emit('select')">{{ label }}</RouterLink>
            </template>
          </template>
        </template>
      </section>
    </div>
  </aside>
</template>

<style scoped>
aside { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--soft); }
.el-input { margin: 14px 12px 10px; width: auto; }
.directory { overflow: auto; padding: 0 10px 16px; scrollbar-width: thin; }
section { display: flex; flex-direction: column; gap: 4px; }
section + section { border-top: 1px solid var(--line); margin-top: 8px; padding-top: 8px; }
button, a {
  display: block; box-sizing: border-box; width: 100%; background: none; border: 0;
  border-radius: 8px; padding: 7px 10px; color: var(--muted); text-align: left;
  font: 500 14px/1.5 var(--site-font); text-decoration: none; cursor: pointer;
}
button { display: flex; align-items: center; gap: 9px; }
button:disabled { cursor: default; }
button::before {
  content: ''; flex: none; width: 6px; height: 6px; border: solid currentColor;
  border-width: 0 1.5px 1.5px 0; transform: rotate(-45deg);
}
button[aria-expanded=true]::before { transform: rotate(45deg); }
.category { font-weight: 650; color: var(--ink); }
.chapter { font-size: 13px; padding-left: 16px; }
a { padding-left: 27px; }
.chapter ~ a { padding-left: 32px; font-size: 13px; }
button:enabled:hover, a:hover, a:focus-visible { background: var(--site-hover); color: var(--accent); }
a[aria-current] { color: var(--accent); background: var(--site-active); box-shadow: inset 0 0 0 1px var(--site-outline); }
p { text-align: center; color: var(--muted); font-size: 13px; }
</style>
