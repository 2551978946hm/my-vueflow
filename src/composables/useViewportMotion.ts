import { onBeforeUnmount, watch, type Ref } from 'vue'
import type { MyVueFlowEvents, Viewport, ViewportOptions } from '../types.js'

export type ViewportEmit = <K extends 'viewport-init' | 'viewport-start' | 'viewport-end'>(name: K, ...args: MyVueFlowEvents[K]) => void
type Interaction = 'api' | 'gesture' | 'wheel' | 'pointer' | 'minimap'

function same(a: Viewport, b: Viewport) {
  return a.x === b.x && a.y === b.y && a.zoom === b.zoom
}

export function useViewportMotion(
  busy: Ref<boolean>, getViewport: () => Viewport, constrain: (view: Viewport) => Viewport,
  apply: (view: Viewport, external: boolean) => void, smooth: (start: Viewport, end: Viewport) => (t: number) => Viewport,
  emit?: ViewportEmit,
) {
  let active: Interaction | undefined
  let last: Viewport | undefined
  let frame: number | undefined
  let timeout: ReturnType<typeof setTimeout> | undefined
  let command: 'gesture' | 'api' = 'api'

  function end() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    clearTimeout(timeout)
    frame = undefined
    const previous = active
    const view = last
    active = last = undefined
    if (previous && view) emit?.('viewport-end', { ...view }, previous === 'api' ? 'api' : 'gesture')
  }

  function move(view: Viewport, interaction: Interaction = command, options?: ViewportOptions) {
    const single = interaction === 'api' || interaction === 'gesture'
    if (single || interaction !== active) end()
    const start = getViewport()
    const target = constrain(view)
    if (![target.x, target.y, target.zoom].every(Number.isFinite) || same(start, target)) return
    if (!active) {
      active = interaction
      last = start
      emit?.('viewport-start', { ...start }, interaction === 'api' ? 'api' : 'gesture')
    }
    function update(next: Viewport) {
      last = next
      apply(next, false)
    }
    const { duration = 0, ease = (t: number) => t * t * (3 - 2 * t), interpolate } = options ?? {}
    if (Number.isFinite(duration) && duration > 0 && typeof requestAnimationFrame === 'function') {
      const tween = interpolate === 'linear'
        ? (t: number) => ({
            x: start.x + (target.x - start.x) * t,
            y: start.y + (target.y - start.y) * t,
            zoom: start.zoom + (target.zoom - start.zoom) * t,
          })
        : smooth(start, target)
      let first: number | undefined
      function tick(time: number) {
        first ??= time
        const progress = (time - first) / duration
        if (progress >= 1) {
          frame = undefined
          update(constrain(target))
          end()
          return
        }
        frame = requestAnimationFrame(tick)
        const t = ease(progress)
        if (Number.isFinite(t) && progress > 0) update(constrain(tween(Math.min(1, Math.max(0, t)))))
      }
      frame = requestAnimationFrame(tick)
      return
    }
    update(target)
    if (single) end()
    if (interaction === 'wheel') {
      clearTimeout(timeout)
      timeout = setTimeout(end, 150)
    }
  }

  function sync(view: Viewport) {
    const next = constrain(view)
    // * 受控模式下父组件逐帧回写同一视图，只有外部替换视图才应打断动画。
    if (last && !same(last, next)) end()
    apply(next, true)
  }

  function run(action: () => void) {
    command = 'gesture'
    try {
      action()
    } finally {
      command = 'api'
    }
  }

  watch(busy, value => {
    if (value || active === 'pointer') end()
  }, { flush: 'sync' })
  onBeforeUnmount(end)
  return { move, end, run, sync }
}
