import { zoomTransform } from 'd3-zoom'
import { pointer } from 'd3-selection'
import { computed, watch } from 'vue'
import { nodeWidth, nodeHeight } from '../core/geometry.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

export function useCanvasGestures(state: FlowState, selection: Selection) {
  const {
    canMarquee, emit, canvas, canvasPoint, translateTo,
    busy, props, keys, placing, panStart, marquee, suppressClick,
  } = state
  const { selectInBox, requestSelection } = selection

  watch(canMarquee, enabled => {
    if (!enabled) marquee.value = null
  })

  function startPan(event: PointerEvent) {
    const target = event.currentTarget as Element
    const point = pointer(event, target)
    const [x, y] = zoomTransform(target).invert(point)
    panStart.value = { pointerId: event.pointerId, x, y, pointerX: point[0], pointerY: point[1] }
    target.setPointerCapture(event.pointerId)
  }

  function crossed(dx: number, dy: number) {
    if (Math.hypot(dx, dy) > Math.max(0, props.paneDragThreshold ?? 1)) suppressClick.value = true
    return suppressClick.value
  }

  function movePan(event: PointerEvent) {
    const start = panStart.value
    if (start?.pointerId !== event.pointerId) return
    const point = pointer(event, canvas.value!)
    if (!crossed(point[0] - start.pointerX, point[1] - start.pointerY)) return
    translateTo(start.x, start.y, point)
  }

  function endPan(event: PointerEvent) {
    if (panStart.value?.pointerId === event.pointerId) panStart.value = null
  }

  function moveMarquee(event: PointerEvent) {
    if (marquee.value?.pointerId !== event.pointerId) return
    const { pointerStart } = marquee.value
    if (crossed(event.clientX - pointerStart.x, event.clientY - pointerStart.y)) marquee.value.end = canvasPoint(event)
  }

  const box = computed(() => {
    if (!marquee.value || !suppressClick.value) return null
    const { start, end } = marquee.value
    return {
      x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
      width: Math.abs(start.x - end.x), height: Math.abs(start.y - end.y),
    }
  })

  function endCanvasGesture(event: PointerEvent) {
    if (marquee.value?.pointerId === event.pointerId) {
      if (event.type === 'pointerup') {
        moveMarquee(event)
        if (box.value) selectInBox(box.value, marquee.value.additive)
        else if (!marquee.value.additive) requestSelection(new Set(), new Set())
      }
      marquee.value = null
    }
    endPan(event)
  }

  function pressCanvas(event: PointerEvent) {
    if (busy.value || !event.isPrimary || (event.target as Element | null)?.closest?.('.nopan')) return
    const primary = event.button === 0
    const space = primary && keys.has('Space')
    const buttons = props.panOnDrag
    const pan = space || (typeof buttons === 'boolean' ? buttons && primary : buttons?.includes(event.button))
    suppressClick.value = false
    if (!primary && (!pan || placing.value)) return
    canvas.value?.focus({ preventScroll: true })
    if (primary && !space && !placing.value && canMarquee.value && (event.shiftKey || props.selectionOnDrag)) {
      const start = canvasPoint(event)
      marquee.value = {
        start, end: start, pointerStart: { x: event.clientX, y: event.clientY },
        pointerId: event.pointerId, additive: event.metaKey || event.ctrlKey,
      }
      canvas.value?.setPointerCapture(event.pointerId)
      return
    }
    if (primary && !space) requestSelection(new Set(), new Set())
    if (!placing.value) {
      if (pan) {
        if (!primary) event.preventDefault()
        startPan(event)
      }
      return
    }
    suppressClick.value = true
    const point = canvasPoint(event)
    emit('place', state.snap({ x: point.x - nodeWidth / 2, y: point.y - nodeHeight / 2 }))
  }

  function canvasClick(name: 'canvas-click' | 'canvas-dblclick', event: MouseEvent) {
    if (suppressClick.value || busy.value || placing.value) return
    if (name === 'canvas-click') emit('canvas-click', canvasPoint(event), event)
    else emit('canvas-dblclick', canvasPoint(event), event)
  }

  return { pressCanvas, canvasClick, movePan, moveMarquee, endCanvasGesture, box }
}
