<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vitepress'

const router = useRouter()
const bar = ref<HTMLElement>()
let progress: Animation | undefined
let pendingPath: string | undefined

function start(href: string) {
  const path = new URL(href, location.href).pathname
  if (path === pendingPath) return
  progress?.cancel()
  progress = undefined
  pendingPath = undefined
  if (!bar.value || path === router.route.path) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  pendingPath = path
  // * 预留最后一段，等新页面渲染后再走完。
  progress = bar.value.animate(
    [
      { transform: 'scaleX(0.08)', opacity: 1 },
      { transform: 'scaleX(0.9)', opacity: 1 },
    ],
    { duration: 2400, easing: 'cubic-bezier(0.1, 0.8, 0.25, 1)', fill: 'forwards' },
  )
}

onMounted(() => {
  router.onBeforePageLoad = start
})

onUnmounted(() => {
  if (router.onBeforePageLoad === start) router.onBeforePageLoad = undefined
  progress?.cancel()
})

watch(
  () => router.route.path,
  () => {
    if (!pendingPath || !progress || !bar.value) return
    pendingPath = undefined
    const transform = getComputedStyle(bar.value).transform
    progress.cancel()
    progress = bar.value.animate(
      [
        { transform, opacity: 1 },
        { transform: 'scaleX(1)', opacity: 1, offset: 0.65 },
        { transform: 'scaleX(1)', opacity: 0 },
      ],
      { duration: 360, easing: 'ease-out' },
    )
  },
  { flush: 'post' },
)
</script>

<template>
  <div ref="bar" class="route-progress" aria-hidden="true" />
</template>

<style scoped>
.route-progress {
  position: fixed;
  inset: 0 0 auto;
  z-index: 100;
  height: 3px;
  pointer-events: none;
  opacity: 0;
  transform-origin: left;
  background: linear-gradient(90deg, #5267ff, #9854ff 85%, var(--vp-c-brand-1));
  box-shadow: 0 0 8px #7462ff80;
}
</style>
