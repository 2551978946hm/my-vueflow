import { select } from 'd3-selection'
import { zoom as createZoom, zoomIdentity, type D3ZoomEvent, type ZoomTransform } from 'd3-zoom'
import type { Ref } from 'vue'
import type { FitViewOptions, FlowNode, FlowOptions, Point, Viewport } from '../types.js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { NodeDimensions } from './useNodeDimensions.js'

function positive(value: number | undefined, fallback: number) {
  return value !== undefined && Number.isFinite(value) && value > 0 ? value : fallback
}

export function useViewport(props: FlowOptions, nodes: Ref<FlowNode[]>, canvas: Ref<HTMLElement | null>, busy: Ref<boolean>, dimensions: NodeDimensions) {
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
    .touchable(false)
    .filter((event: WheelEvent) => {
      if ((event.target as Element | null)?.closest?.('.nowheel')) return false
      // * 到达缩放边界时也阻止页面滚动。
      event.preventDefault()
      return !busy.value && event.deltaY !== 0
    })
    .on('zoom', ({ transform }: D3ZoomEvent<HTMLElement, unknown>) => {
      pan.value = { x: transform.x, y: transform.y }
      zoom.value = transform.k
    })

  // * 沿用 xyflow 的倍率，仅在 macOS 将 Ctrl + 滚轮视为触控板捏合。
  behavior.wheelDelta((event: WheelEvent) => {
    const unit = event.deltaMode === 1 ? 0.05 : event.deltaMode === 2 ? 1 : 0.002
    return -event.deltaY * unit * (event.ctrlKey && navigator.userAgent.includes('Mac') ? 10 : 1)
  })

  function applyTransform(transform: ZoomTransform) {
    if (canvas.value) select(canvas.value).call(behavior.transform, transform)
  }

  function translateTo(x: number, y: number, point: [number, number]) {
    if (canvas.value) select(canvas.value).call(behavior.translateTo, x, y, point)
  }

  function clientOrigin() {
    const el = canvas.value
    if (!el) return null
    const { left, top } = el.getBoundingClientRect()
    // * 视口从画布边框内侧开始，直接读取平移量可避免等待 DOM 更新。
    return { x: left + el.clientLeft + pan.value.x, y: top + el.clientTop + pan.value.y }
  }

  function screenToFlowPosition(point: Point): Point {
    const origin = clientOrigin()
    if (!origin) return point
    return { x: (point.x - origin.x) / zoom.value, y: (point.y - origin.y) / zoom.value }
  }

  function flowToScreenPosition(point: Point): Point {
    const origin = clientOrigin()
    if (!origin) return point
    return { x: point.x * zoom.value + origin.x, y: point.y * zoom.value + origin.y }
  }

  function getViewport() {
    return { ...pan.value, zoom: zoom.value }
  }

  function setViewport({ x = pan.value.x, y = pan.value.y, zoom: scale = zoom.value }: Partial<Viewport> = {}) {
    if (busy.value || ![x, y, scale].every(Number.isFinite) || scale <= 0) return false
    applyTransform(zoomIdentity.translate(x, y).scale(clampZoom(scale)))
    return true
  }

  function setCenter(x: number, y: number, scale = zoom.value) {
    if (busy.value || ![x, y, scale].every(Number.isFinite) || scale <= 0) return false
    center(x, y, scale)
    return true
  }

  function zoomTo(scale: number) {
    const { x, y, width, height } = visibleArea.value
    return setCenter(x + width / 2, y + height / 2, scale)
  }

  function resetView() {
    return setViewport({ x: 0, y: 0, zoom: 1 })
  }

  function center(x: number, y: number, scale: number) {
    applyTransform(zoomIdentity.translate(size.value.width / 2, size.value.height / 2)
      .scale(clampZoom(scale)).translate(-x, -y))
  }

  const visibleArea = computed(() => ({
    x: -pan.value.x / zoom.value,
    y: -pan.value.y / zoom.value,
    width: size.value.width / zoom.value,
    height: size.value.height / zoom.value,
  }))

  watch(limits, ({ min, max }) => {
    behavior.scaleExtent([min, max])
    if (clampZoom(zoom.value) === zoom.value) return
    const { x, y, width, height } = visibleArea.value
    center(x + width / 2, y + height / 2, zoom.value)
  }, { immediate: true })

  function fitView(options: FitViewOptions = {}) {
    if (busy.value || !nodes.value.length) return false
    const { width, height } = size.value
    if (!width || !height) return false
    const settings = { ...props.fitViewOptions, ...options }
    const padding = settings.padding !== undefined && Number.isFinite(settings.padding) ? Math.max(0, settings.padding) : 40
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (const node of nodes.value) {
      const size = dimensions.nodeSize(node.id)
      left = Math.min(left, node.x)
      top = Math.min(top, node.y)
      right = Math.max(right, node.x + size.width)
      bottom = Math.max(bottom, node.y + size.height)
    }
    const scale = Math.min(
      (width - 2 * padding) / (right - left),
      (height - 2 * padding) / (bottom - top),
      positive(settings.maxZoom, 1),
    )
    center((left + right) / 2, (top + bottom) / 2, scale)
    return true
  }

  // * Wait for both a measurable canvas and initial data without refitting on every edit.
  const ready = computed(() => size.value.width > 0 && size.value.height > 0 && nodes.value.length > 0
    && nodes.value.every(dimensions.ready))
  let fitted = false
  watch([() => props.fitView, ready, busy], ([enabled, available, interacting]) => {
    if (!enabled) fitted = false
    else if (!fitted && available && !interacting) {
      fitView()
      fitted = true
    }
  })

  let observer: ResizeObserver | undefined
  onMounted(() => {
    if (!canvas.value) return
    // * 平移沿用 Pointer Capture，双击交给画布事件，避免 D3 重复处理。
    select(canvas.value).call(behavior).on('mousedown.zoom dblclick.zoom', null)
    applyTransform(zoomIdentity.scale(zoom.value))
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
    if (canvas.value) select(canvas.value).on('.zoom', null)
  })

  const viewApi = {
    screenToFlowPosition, flowToScreenPosition,
    getViewport, setViewport, setCenter, zoomTo, fitView, resetView,
    zoomIn: () => zoomTo(zoom.value * 1.2),
    zoomOut: () => zoomTo(zoom.value / 1.2),
    panBy: (dx: number, dy: number) => setViewport({ x: pan.value.x + dx, y: pan.value.y + dy }),
  }
  return { pan, zoom, visibleArea, translateTo, limits, viewApi }
}
