<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import HeroFlow from './HeroFlow.vue'

const ready = ref(false)
const version = ref(0)
onMounted(() => { ready.value = true })

const features = [
  ['自定义节点', '用 Vue 组件展示负责人、状态或表单，让节点承载业务数据。', 'custom-node', 'M3 4h8v8H3z M14 4h7v5h-7z M3 15h8v5H3z M14 12h7v8h-7z'],
  ['多端口连线', '给审核节点添加多个出口，让通过和退回沿着不同的路径流转。', 'handles', 'M3 10h4v4H3z M17 3h4v4h-4z M17 17h4v4h-4z M7 12h2c5 0 1-7 8-7 M9 12c5 0 1 7 8 7'],
  ['交互与权限', '拖动、框选、缩放，或在删除节点前请求确认。用一个开关切换只读。', 'hooks', 'M4 3l5 17 3-7 7-3z M13 14l6 6 M14 4l1-2 M18 6l2-2 M20 10l2-1'],
]
</script>

<template>
  <main class="landing">
    <section class="hero">
      <div class="intro">
        <h1><span>my-vueflow</span>轻松构建流程图</h1>
        <p>基于 Vue 3 和 TypeScript 的流程图组件。<br>自定义节点与连线，把业务流程变成可交互的画布。</p>
        <div class="actions">
          <a :href="withBase('/guide/quick-start.html')">快速开始 <span>→</span></a>
          <a :href="withBase('/playground/index.html')" target="_blank" rel="noopener">在线体验 ↗</a>
        </div>
      </div>
      <div class="play">
        <div class="play-title"><b>审批流程</b><button @click="version++"><span aria-hidden="true">↻　</span>重置示例</button></div>
        <HeroFlow v-if="ready" :key="version" />
        <div class="play-hint">拖动节点 · 滚轮缩放</div>
      </div>
    </section>
    <section class="feature-grid">
      <a v-for="[name, description, slug, icon] in features" :key="slug" :href="withBase('/examples/' + slug + '.html')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path :d="icon" /></svg>
        <h2>{{ name }} <span>↗</span></h2>
        <p>{{ description }}</p>
      </a>
    </section>
    <footer><a :href="withBase('/examples/')">浏览全部示例 →</a><a href="https://github.com/2551978946hm/my-vueflow">GitHub ↗</a></footer>
  </main>
</template>
