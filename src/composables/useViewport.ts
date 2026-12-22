import { select } from 'd3-selection'
import { zoom as createZoom, zoomIdentity } from 'd3-zoom'
import type { Ref } from 'vue'
import type { BoundsOptions, FitBoundsOptions, FitViewOptions, Rect, FlowNode, FlowOptions, Point, Viewport, ViewportOptions } from '../types.js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useViewportMotion, type ViewportEmit } from './useViewportMotion.js'
import { useViewportInput, type PaneInput } from './useViewportInput.js'
import type { NodeDimensions } from './useNodeDimensions.js'

function positive(value: number | undefined, fallback: number) {
  return value !== undefined && Number.isFinite(value) && value > 0 ? value : fallback
}

export function useViewport(
  props: FlowOptions, nodes: Ref<FlowNode[]>, canvas: Ref<HTMLElement | null>, busy: Ref<boolean>,
  dimensions: NodeDimensions, change: (view: Viewport) => void, emit?: ViewportEmit, pane?: PaneInput,
) {
  const viewportInitialized = ref(false)
  const pan = ref({ x: 0, y: 0 })
  const size = ref({ width: 0, height: 0 })
  const limits = computed(() => {
    const min = positive(props.minZoom, 0.5)
    return { min, max: Math.max(min, positive(props.maxZoom, 2)) }
  })

  function clampZoom(value: number) {
    return Math.max(limits.value.min, Math.min(limits.value.max, value))
  }

  const zoom = ref(clampZoom(1))

  const behavior = createZoom<HTMLElement, unknown>()
    .extent((): [[number, number], [number, number]] => [[0, 0], [size.value.width, size.value.height]])

  const viewportGesture = useViewportMotion(busy, getViewport, constrain, apply, smooth, emit)
  const { keys, zoomOnDoubleClick } = useViewportInput(props, canvas, busy, getViewport, viewportGesture, clampZoom, pane)
  const steps = computed(() => [positive(props.snapGrid?.[0], 16), positive(props.snapGrid?.[1], 16)] as const)
  const grid = computed(() => props.snapToGrid ? steps.value : null)

  function snap(point: Point, enabled = props.snapToGrid) {
    const step = enabled && steps.value
    if (!step) return point
    return { x: Math.round(point.x / step[0]) * step[0], y: Math.round(point.y / step[1]) * step[1] }
  }

  function constrain(view: Viewport): Viewport {
    const { width, height } = size.value
    const extent = props.translateExtent
    const k = clampZoom(view.zoom)
    if (!extent || !width || !height) return { ...view, zoom: k }
    // * D3 的 transform 不自动限制平移，所有入口在这里统一约束。
    const transform = zoomIdentity.translate(view.x, view.y).scale(k)
    const next = behavior.constrain()(transform, [[0, 0], [width, height]], [[...extent[0]], [...extent[1]]])
    return { x: next.x, y: next.y, zoom: k }
  }

  function apply(view: Viewport, external: boolean) {
    if (!canvas.value || ![view.x, view.y, view.zoom].every(Number.isFinite)) return
    const changed = view.x !== pan.value.x || view.y !== pan.value.y || view.zoom !== zoom.value
    if (!props.viewport || external) {
      select(canvas.value).call(behavior.transform, zoomIdentity.translate(view.x, view.y).scale(view.zoom))
      pan.value = { x: view.x, y: view.y }
      zoom.value = view.zoom
    }
    if (changed && !external) change({ ...view })
  }

  function smooth(start: Viewport, end: Viewport) {
    const { width, height } = size.value
    const side = Math.max(1, width, height)
    // * D3 使用视野中心的世界坐标和可见范围插值。
    function world(view: Viewport): [number, number, number] {
      return [(width / 2 - view.x) / view.zoom, (height / 2 - view.y) / view.zoom, side / view.zoom]
    }
    const tween = behavior.interpolate()(world(start), world(end))
    return (t: number) => {
      const [cx, cy, span] = tween(t)
      const k = clampZoom(side / span)
      return { x: width / 2 - cx * k, y: height / 2 - cy * k, zoom: k }
    }
  }

  function translateTo(x: number, y: number, point: [number, number]) {
    viewportGesture.move({ x: point[0] - x * zoom.value, y: point[1] - y * zoom.value, zoom: zoom.value }, 'pointer')
  }

  function clientOrigin() {
    const el = canvas.value
    if (!el) return null
    const { left, top } = el.getBoundingClientRect()
    // * 视口从画布边框内侧开始，直接读取平移量可避免等待 DOM 更新。
    return { x: left + el.clientLeft + pan.value.x, y: top + el.clientTop + pan.value.y }
  }

  function screenToFlowPosition(point: Point, options: { snapToGrid?: boolean } = {}): Point {
    const origin = clientOrigin()
    if (!origin) return point
    const raw = { x: (point.x - origin.x) / zoom.value, y: (point.y - origin.y) / zoom.value }
    return snap(raw, options.snapToGrid)
  }

  function flowToScreenPosition(point: Point): Point {
    const origin = clientOrigin()
    if (!origin) return point
    return { x: point.x * zoom.value + origin.x, y: point.y * zoom.value + origin.y }
  }

  function getViewport() {
    return { ...pan.value, zoom: zoom.value }
  }

  function setViewport({ x = pan.value.x, y = pan.value.y, zoom: scale = zoom.value }: Partial<Viewport> = {}, options?: ViewportOptions) {
    if (busy.value || ![x, y, scale].every(Number.isFinite) || scale <= 0) return false
    viewportGesture.move({ x, y, zoom: scale }, undefined, options)
    return true
  }

  function setCenter(x: number, y: number, scale: number | (ViewportOptions & { zoom?: number }) = zoom.value, options?: ViewportOptions) {
    const k = typeof scale === 'number' ? scale : scale.zoom ?? zoom.value
    if (!Number.isFinite(k) || k <= 0) return false
    return setViewport({
      x: size.value.width / 2 - x * clampZoom(k), y: size.value.height / 2 - y * clampZoom(k), zoom: k,
    }, typeof scale === 'number' ? options : scale)
  }

  function zoomTo(scale: number, options?: ViewportOptions) {
    const { x, y, width, height } = visibleArea.value
    return setCenter(x + width / 2, y + height / 2, scale, options)
  }

  function resetView() {
    return setViewport({ x: 0, y: 0, zoom: 1 })
  }

  const visibleArea = computed(() => ({
    x: -pan.value.x / zoom.value,
    y: -pan.value.y / zoom.value,
    width: size.value.width / zoom.value,
    height: size.value.height / zoom.value,
  }))

  function syncView(view: Viewport) {
    const { x, y, zoom } = view
    if (![x, y, zoom].every(Number.isFinite) || zoom <= 0) return
    viewportGesture.sync(view)
  }

  watch(() => props.viewport, view => {
    if (view) syncView(view)
  }, { deep: true })

  watch(limits, () => {
    if (props.viewport) return syncView(props.viewport)
    if (clampZoom(zoom.value) === zoom.value) return
    const { x, y, width, height } = visibleArea.value
    const k = clampZoom(zoom.value)
    viewportGesture.move({ x: size.value.width / 2 - (x + width / 2) * k, y: size.value.height / 2 - (y + height / 2) * k, zoom: k })
  })

  watch([size, () => props.translateExtent], () => {
    if (props.viewport) syncView(props.viewport)
    else {
      const view = getViewport()
      const next = constrain(view)
      if (next.x !== view.x || next.y !== view.y) viewportGesture.move(next)
    }
    if (!viewportInitialized.value && size.value.width > 0 && size.value.height > 0) {
      viewportInitialized.value = true
      emit?.('viewport-init', getViewport())
    }
  }, { deep: true, flush: 'sync' })

  function included({ nodes: subset, includeHiddenNodes }: BoundsOptions) {
    const ids = subset && new Set(subset.map(n => typeof n === 'string' ? n : n.id))
    return nodes.value.filter(n => (!ids || ids.has(n.id)) && (includeHiddenNodes || !n.hidden))
  }

  function getNodesBounds(subset?: BoundsOptions['nodes'], options: Pick<BoundsOptions, 'includeHiddenNodes'> = {}): Rect | null {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (const node of included({ ...options, nodes: subset })) {
      const size = dimensions.nodeSize(node.id)
      left = Math.min(left, node.x)
      top = Math.min(top, node.y)
      right = Math.max(right, node.x + size.width)
      bottom = Math.max(bottom, node.y + size.height)
    }
    return left === Infinity ? null : { x: left, y: top, width: right - left, height: bottom - top }
  }

  function fitBounds(rect: Rect, options: FitBoundsOptions = {}) {
    const { width, height } = size.value
    if (busy.value || !width || !height || ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite)
      || rect.width <= 0 || rect.height <= 0) return false
    const { padding = 40 } = options
    function pad(side: 'top' | 'right' | 'bottom' | 'left') {
      const value = typeof padding === 'number' ? padding : padding[side] ?? 0
      return Number.isFinite(value) ? Math.max(0, value) : 40
    }
    const left = pad('left'), right = pad('right'), top = pad('top'), bottom = pad('bottom')
    const w = width - left - right, h = height - top - bottom
    const min = positive(options.minZoom, limits.value.min)
    const scale = clampZoom(Math.max(min, Math.min(w / rect.width, h / rect.height, positive(options.maxZoom, 1))))
    return setViewport({
      x: left + w / 2 - (rect.x + rect.width / 2) * scale,
      y: top + h / 2 - (rect.y + rect.height / 2) * scale,
      zoom: scale,
    }, options)
  }

  function fitView(options: FitViewOptions = {}) {
    const settings = { ...props.fitViewOptions, ...options }
    const rect = getNodesBounds(settings.nodes, settings)
    return !!rect && fitBounds(rect, settings)
  }

  const ready = computed(() => {
    if (!props.fitView || props.viewport || !size.value.width || !size.value.height) return false
    const subset = included(props.fitViewOptions ?? {})
    return subset.length > 0 && subset.every(node => node.hidden || dimensions.ready(node))
  })
  let fitted = false
  watch([() => props.fitView, ready, busy], ([enabled, available, interacting]) => {
    if (!enabled) fitted = false
    else if (!fitted && available && !interacting) fitted = fitView()
  })

  let observer: ResizeObserver | undefined
  onMounted(() => {
    if (!canvas.value) return
    syncView(props.viewport ?? props.defaultViewport ?? getViewport())
    const { clientWidth, clientHeight } = canvas.value
    size.value = { width: clientWidth || 0, height: clientHeight || 0 }
    observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      size.value = { width, height }
    })
    observer.observe(canvas.value)
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
  })

  const viewApi = {
    screenToFlowPosition, flowToScreenPosition,
    getViewport, setViewport, setCenter, zoomTo, getNodesBounds, fitBounds, fitView, resetView,
    zoomIn: (options?: ViewportOptions) => zoomTo(zoom.value * 1.2, options),
    zoomOut: (options?: ViewportOptions) => zoomTo(zoom.value / 1.2, options),
    panBy: (dx: number, dy: number) => setViewport({ x: pan.value.x + dx, y: pan.value.y + dy }),
  }
  return { grid, snap, keys, pan, zoom, visibleArea, translateTo, limits, viewApi, viewportInitialized, zoomOnDoubleClick, viewportGesture }
}
