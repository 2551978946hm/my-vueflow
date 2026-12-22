import { zoomTransform } from 'd3-zoom'
import { pointer } from 'd3-selection'
import { computed, watch } from 'vue'
import { nodeWidth, nodeHeight } from '../core/geometry.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

export function useCanvasGestures(state: FlowState, selection: Selection) {
  const {
    canMarquee, emit, canvas, canvasPoint, translateTo,
    busy, canStart, placing, panStart, marquee, suppressClick,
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

  function movePan(event: PointerEvent) {
    const start = panStart.value
    if (start?.pointerId !== event.pointerId) return
    const point = pointer(event, canvas.value!)
    if (point[0] !== start.pointerX || point[1] !== start.pointerY) suppressClick.value = true
    translateTo(start.x, start.y, point)
  }

  function endPan(event: PointerEvent) {
    if (panStart.value?.pointerId === event.pointerId) panStart.value = null
  }

  function moveMarquee(event: PointerEvent) {
    if (marquee.value?.pointerId === event.pointerId) marquee.value.end = canvasPoint(event)
  }

  const box = computed(() => {
    if (!marquee.value) return null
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
        selectInBox(box.value!, marquee.value.additive)
      }
      marquee.value = null
    }
    endPan(event)
  }

  function pressCanvas(event: PointerEvent) {
    if (!canStart(event) || (event.target as Element | null)?.closest?.('.nopan')) return
    canvas.value?.focus({ preventScroll: true })
    suppressClick.value = placing.value
    if (canMarquee.value && event.shiftKey && !placing.value) {
      const point = canvasPoint(event)
      suppressClick.value = true
      marquee.value = { start: point, end: point, pointerId: event.pointerId, additive: event.metaKey || event.ctrlKey }
      canvas.value?.setPointerCapture(event.pointerId)
      return
    }
    requestSelection(new Set(), new Set())
    if (!placing.value) {
      startPan(event)
      return
    }
    const point = canvasPoint(event)
    emit('place', { x: point.x - nodeWidth / 2, y: point.y - nodeHeight / 2 })
  }

  function canvasClick(name: 'canvas-click' | 'canvas-dblclick', event: MouseEvent) {
    if (suppressClick.value || busy.value || placing.value) return
    if (name === 'canvas-click') emit('canvas-click', canvasPoint(event), event)
    else emit('canvas-dblclick', canvasPoint(event), event)
  }

  return { pressCanvas, canvasClick, movePan, moveMarquee, endCanvasGesture, box }
}
