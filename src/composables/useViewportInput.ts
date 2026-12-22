import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import type { FlowOptions, Viewport } from '../types.js'

export function useViewportInput(props: FlowOptions, canvas: Ref<HTMLElement | null>, busy: Ref<boolean>,
  getViewport: () => Viewport, setViewport: (view: Viewport) => boolean, clampZoom: (k: number) => number) {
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
  function clear() { keys.clear() }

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
    const forceZoom = activation(event)
    if (props.panOnScroll && !forceZoom) {
      const mode = props.panOnScrollMode
      const speed = props.panOnScrollSpeed ?? 0.5
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientHeight : 1
      const dx = mode === 'vertical' ? 0 : event.deltaX || (mode === 'horizontal' ? event.deltaY : 0)
      const dy = mode === 'horizontal' ? 0 : event.deltaY
      setViewport({ x: x - dx * speed * unit, y: y - dy * speed * unit, zoom })
      return
    }
    if ((!props.zoomOnScroll && !forceZoom) || !event.deltaY) return
    const unit = event.deltaMode === 1 ? 0.05 : event.deltaMode === 2 ? 1 : 0.002
    const pinch = event.ctrlKey && navigator.userAgent.includes('Mac') ? 10 : 1
    const scale = clampZoom(zoom * 2 ** (-event.deltaY * unit * pinch))
    const rect = el.getBoundingClientRect()
    const px = event.clientX - rect.left - el.clientLeft
    const py = event.clientY - rect.top - el.clientTop
    // * 缩放前后指针下的画布坐标保持不变。
    setViewport({ x: px - (px - x) * scale / zoom, y: py - (py - y) * scale / zoom, zoom: scale })
  }

  onMounted(() => {
    canvas.value?.addEventListener('wheel', wheel, { passive: false })
    if (typeof window === 'undefined') return
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
  })
  onBeforeUnmount(() => {
    canvas.value?.removeEventListener('wheel', wheel)
    if (typeof window === 'undefined') return
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', clear)
  })
  return keys
}
