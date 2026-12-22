import { nextTick, onBeforeUnmount } from 'vue'
import type { FlowState } from './useFlowState.js'

function edgeSpeed(position: number, size: number) {
  const margin = Math.min(40, size / 2)
  if (position < margin) return Math.min(1, (margin - position) / margin)
  if (position > size - margin) return -Math.min(1, (position - size + margin) / margin)
  return 0
}

export function useAutoPan({ props, canvas, pan, translateTo }: FlowState) {
  let frame: number | undefined
  let last: number | undefined
  let generation = 0
  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = last = undefined
    generation++
  }
  onBeforeUnmount(stop)

  function schedule(event: PointerEvent, update: () => void, limit = (x: number, y: number) => ({ x, y })) {
    const rect = canvas.value?.getBoundingClientRect()
    if (!rect?.width || !rect.height) return stop()
    const vx = edgeSpeed(event.clientX - rect.left, rect.width)
    const vy = edgeSpeed(event.clientY - rect.top, rect.height)
    if (!vx && !vy) return stop()
    if (frame !== undefined) cancelAnimationFrame(frame)
    const token = ++generation
    frame = requestAnimationFrame(time => {
      frame = undefined
      const step = Math.max(0, props.autoPanSpeed ?? 15) * (last === undefined ? 1 : Math.min(32, time - last) * 0.06)
      last = time
      const { x, y } = limit(vx * step, vy * step)
      if (!x && !y) return stop()
      const previous = pan.value
      translateTo(0, 0, [previous.x + x, previous.y + y])
      // * 受控视口回写后，按实际位移重新命中。
      nextTick(() => {
        if (token !== generation) return
        if (previous.x === pan.value.x && previous.y === pan.value.y) return stop()
        update()
      })
    })
  }
  return { schedule, stop }
}
