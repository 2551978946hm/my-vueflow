import { onBeforeUnmount, onMounted, provide, ref, shallowRef, toRaw } from 'vue'
import type { FlowEdge, FlowNode, MyVueFlowInstance } from 'my-vueflow'
import { routeProbeKey } from '../../src/composables/routeProbe'
import { generateGraph, initialView, summarize, visibleCount, type Action, type Sample, type Scale } from './benchmark'

export type Settings = { count: Scale, edgeCount: number, seed: number, straight: boolean, noArrow: boolean, cull: boolean }
type Metrics = NonNullable<ReturnType<typeof summarize>>
type Result = Metrics & Settings & { action: Action, size: string, first: number, dom: number }
const duration = 4000

export function useBenchmark() {
  const canvas = ref<HTMLElement>()
  const flow = ref<MyVueFlowInstance>()
  const nodes = ref<FlowNode[]>([])
  const edges = ref<FlowEdge[]>([])
  const settings = shallowRef<Settings>()
  const loading = ref(false)
  const running = ref<Action>()
  const first = ref(0)
  const rendered = ref(0)
  const renderedEdges = ref(0)
  const dom = ref(0)
  const visible = ref(0)
  const zoom = ref(100)
  const live = shallowRef<Metrics | null>(null)
  const history = shallowRef<Result[]>([])
  const trend = shallowRef<number[]>([])
  const size = ref('')
  let original: FlowNode[] = []
  let routes = 0
  let frame = 0
  let previous = 0
  let published = 0
  let windowSamples: Sample[] = []
  let run: { start: number, samples: Sample[], target?: Element, finishing: boolean } | undefined

  // * 计数不参与响应式更新，避免测量本身触发画布渲染。
  provide(routeProbeKey, () => { routes++ })

  function inspect() {
    const el = canvas.value!
    const view = flow.value!.getViewport()
    // * 裁剪会改变挂载集合，按面板采样频率统计，避免每帧查询 DOM。
    if (settings.value?.cull || !dom.value) {
      dom.value = el.getElementsByTagName('*').length
      rendered.value = el.getElementsByClassName('mvf__node').length
      renderedEdges.value = el.getElementsByClassName('mvf__edge').length
    }
    zoom.value = Math.round(view.zoom * 100)
    size.value = el.clientWidth + ' × ' + el.clientHeight
    visible.value = visibleCount(toRaw(nodes.value), view, el.clientWidth, el.clientHeight)
  }

  function resetSamples() {
    routes = previous = published = 0
    windowSamples = []
    live.value = null
    trend.value = []
  }

  function afterPaint(callback: () => void) {
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(callback)
    })
  }

  function generate(config: Settings) {
    cancelAnimationFrame(frame)
    loading.value = true
    settings.value = undefined
    size.value = ''
    zoom.value = 100
    first.value = dom.value = rendered.value = renderedEdges.value = visible.value = 0
    resetSamples()
    // * 先卸载上一张图，让旧 DOM 的清理耗时留在首屏计时之外。
    afterPaint(() => {
      const start = performance.now()
      const graph = generateGraph(config.count, config.edgeCount, config.seed)
      original = graph.nodes
      nodes.value = original
      edges.value = graph.edges
      settings.value = config
      afterPaint(() => {
        first.value = performance.now() - start
        inspect()
        loading.value = false
        resetSamples()
        frame = requestAnimationFrame(tick)
      })
    })
  }

  function pointer(target: Element, type: string, dx = 0, dy = 0) {
    target.dispatchEvent(new PointerEvent(type, {
      bubbles: true, pointerId: 10001, isPrimary: true, pointerType: 'mouse',
      buttons: type === 'pointerup' ? 0 : 1, clientX: 100 + dx, clientY: 80 + dy,
    }))
  }

  function play(action: Action) {
    if (!flow.value?.setViewport(initialView)) return
    nodes.value = original
    running.value = action
    resetSamples()
    // * 等待重置视口和节点位置的渲染结束，再记录第一帧。
    run = { start: 0, samples: [], finishing: false }
  }

  function stop() {
    if (run?.target) pointer(run.target, 'pointerup')
    run = undefined
    running.value = undefined
  }

  function advance(now: number) {
    if (!run || !running.value) return
    if (!run.start) {
      run.start = now
      if (running.value === '拖拽') {
        run.target = canvas.value!.getElementsByClassName('mvf__node')[0]
        pointer(run.target, 'pointerdown')
      }
    }
    if (run.finishing) {
      const result = summarize(run.samples)
      inspect()
      if (result) history.value = [{
        ...settings.value!, ...result, size: size.value, first: first.value, dom: dom.value, action: running.value,
      }, ...history.value].slice(0, 5)
      stop()
      return
    }
    const progress = Math.min(1, (now - run.start) / duration)
    const distance = Math.sin(progress * Math.PI) ** 2
    if (run.target) pointer(run.target, 'pointermove', distance * 135, Math.sin(progress * Math.PI * 2) * 32)
    else if (running.value === '平移') {
      flow.value!.setViewport({ x: initialView.x - distance * 720, y: initialView.y - distance * 360 })
    } else {
      flow.value!.setViewport({ zoom: 1 - distance * 0.76 })
    }
    // * 最后一次移动的成本要到下一帧才能观测到。
    run.finishing = progress === 1
  }

  function tick() {
    const now = performance.now()
    if (previous && now > previous) {
      const sample = { ms: now - previous, routes }
      windowSamples.push(sample)
      if (run?.start) run.samples.push(sample)
    }
    routes = 0
    previous = now
    if (!published) published = now
    if (now - published >= 500) {
      inspect()
      live.value = summarize(windowSamples)
      trend.value = [...trend.value.slice(-39), live.value?.fps ?? 0]
      published = now
      windowSamples = []
    }
    advance(now)
    frame = requestAnimationFrame(tick)
  }

  function visibilityChanged() {
    if (document.hidden) stop()
    resetSamples()
  }
  onMounted(() => document.addEventListener('visibilitychange', visibilityChanged))
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange', visibilityChanged)
    stop()
  })

  return {
    canvas, flow, nodes, edges, settings, loading, running, generate, play, stop,
    first, rendered, renderedEdges, dom, visible, zoom, live, trend, history, size,
  }
}
