import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import type { FlowOptions, Point, Viewport } from '../types.js'
import type { useViewportMotion } from './useViewportMotion.js'

export interface PaneInput {
  pinching: Ref<boolean>
  panStart: Ref<{ pointerId: number } | null>
  marquee: Ref<{ pointerId: number } | null>
  cancelMarquee?: (event: PointerEvent) => void
  suppressClick: Ref<boolean>
}

export function useViewportInput(props: FlowOptions, canvas: Ref<HTMLElement | null>, busy: Ref<boolean>,
  getViewport: () => Viewport, motion: ReturnType<typeof useViewportMotion>, clampZoom: (k: number) => number, pane?: PaneInput) {
  const keys = new Set<string>()
  function down(event: KeyboardEvent) {
    if ((event.target as Element | null)?.closest?.('input, textarea, select, button, [contenteditable]')) return
    keys.add(event.key)
    keys.add(event.code)
    if (event.code === 'Space' && (event.target === canvas.value || canvas.value?.matches(':hover'))) {
      event.preventDefault()
    }
  }
  function up(event: KeyboardEvent) {
    keys.delete(event.key)
    keys.delete(event.code)
  }
  function clear() {
    keys.clear()
    stopPinch()
  }

  function activation(event: WheelEvent) {
    const key = props.zoomActivationKeyCode
    const names = key === undefined ? ['Control', 'Meta'] : typeof key === 'string' ? [key] : key
    return names?.some(name => keys.has(name) || (name === 'Control' && event.ctrlKey)
      || (name === 'Meta' && event.metaKey) || (name === 'Alt' && event.altKey) || (name === 'Shift' && event.shiftKey))
  }

  function wheel(event: WheelEvent) {
    const el = canvas.value
    if (!el || (event.target as Element | null)?.closest?.('.nowheel')) return
    if (props.preventScrolling) event.preventDefault()
    if (busy.value) return
    const { x, y, zoom } = getViewport()
    if (event.ctrlKey && !props.zoomOnPinch) return
    const forceZoom = event.ctrlKey || activation(event)
    if (props.panOnScroll && !forceZoom) {
      const mode = props.panOnScrollMode
      const speed = props.panOnScrollSpeed ?? 0.5
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientHeight : 1
      const dx = mode === 'vertical' ? 0 : event.deltaX || (mode === 'horizontal' ? event.deltaY : 0)
      const dy = mode === 'horizontal' ? 0 : event.deltaY
      motion.move({ x: x - dx * speed * unit, y: y - dy * speed * unit, zoom }, 'wheel')
      return
    }
    if ((!props.zoomOnScroll && !forceZoom) || !event.deltaY) return
    // * 触控板捏合也会触发浏览器整页缩放，交给画布处理时需单独阻止。
    if (event.ctrlKey) event.preventDefault()
    const unit = event.deltaMode === 1 ? 0.05 : event.deltaMode === 2 ? 1 : 0.002
    const pinch = event.ctrlKey && navigator.userAgent.includes('Mac') ? 10 : 1
    const scale = clampZoom(zoom * 2 ** (-event.deltaY * unit * pinch))
    zoomAt(event, scale, 'wheel')
  }

  function local(event: MouseEvent) {
    const el = canvas.value!
    const rect = el.getBoundingClientRect()
    return { x: event.clientX - rect.left - el.clientLeft, y: event.clientY - rect.top - el.clientTop }
  }

  function zoomAt(event: MouseEvent, scale: number, interaction: 'gesture' | 'wheel') {
    const { x, y, zoom } = getViewport()
    const point = local(event)
    // * 缩放前后指针下的画布坐标保持不变。
    motion.move({
      x: point.x - (point.x - x) * scale / zoom,
      y: point.y - (point.y - y) * scale / zoom,
      zoom: scale,
    }, interaction)
  }

  function zoomOnDoubleClick(event: MouseEvent) {
    if (!props.zoomOnDoubleClick || busy.value || !canvas.value) return
    zoomAt(event, clampZoom(getViewport().zoom * (event.shiftKey ? 0.5 : 2)), 'gesture')
  }

  const touches = new Map<number, Point>()
  let pinch: { anchor: Point, distance: number, zoom: number } | undefined
  function fingers() {
    const [a, b] = touches.values()
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) }
  }

  function touchDown(event: PointerEvent) {
    if (!pane || !props.zoomOnPinch || event.pointerType !== 'touch' || event.target !== canvas.value || pinch) return
    if (busy.value && !pane.panStart.value && !pane.marquee.value) return
    touches.set(event.pointerId, local(event))
    if (touches.size < 2) return
    const { x, y, distance } = fingers()
    if (!distance) {
      touches.delete(event.pointerId)
      return
    }
    const view = getViewport()
    pinch = { anchor: { x: (x - view.x) / view.zoom, y: (y - view.y) / view.zoom }, distance, zoom: view.zoom }
    // * 第二指接管单指手势，避免松手后继续框选或恢复旧的平移起点。
    pane.pinching.value = true
    if (pane.marquee.value) pane.cancelMarquee?.(event)
    pane.panStart.value = pane.marquee.value = null
    pane.suppressClick.value = true
    for (const id of touches.keys()) canvas.value!.setPointerCapture(id)
  }

  function touchMove(event: PointerEvent) {
    if (!touches.has(event.pointerId)) return
    touches.set(event.pointerId, local(event))
    if (!pinch) return
    const { x, y, distance } = fingers()
    const zoom = clampZoom(pinch.zoom * distance / pinch.distance)
    motion.move({ x: x - pinch.anchor.x * zoom, y: y - pinch.anchor.y * zoom, zoom }, 'pointer')
  }

  function stopPinch() {
    touches.clear()
    pinch = undefined
    if (pane) pane.pinching.value = false
  }

  function touchUp(event: PointerEvent) {
    if (touches.delete(event.pointerId) && pinch) stopPinch()
  }

  watch(() => props.zoomOnPinch, enabled => { if (!enabled) stopPinch() })
  const listeners = { pointerdown: touchDown, pointermove: touchMove, pointerup: touchUp, pointercancel: touchUp, lostpointercapture: touchUp }
  const events = Object.keys(listeners) as (keyof typeof listeners)[]
  onMounted(() => {
    for (const type of events) canvas.value?.addEventListener(type, listeners[type], true)
    canvas.value?.addEventListener('wheel', wheel, { passive: false })
    if (typeof window === 'undefined') return
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
  })
  onBeforeUnmount(() => {
    for (const type of events) canvas.value?.removeEventListener(type, listeners[type], true)
    canvas.value?.removeEventListener('wheel', wheel)
    if (typeof window === 'undefined') return
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', clear)
  })
  return { keys, zoomOnDoubleClick }
}
