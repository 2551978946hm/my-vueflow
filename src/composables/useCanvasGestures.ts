import { computed, watch } from 'vue'
import { nodeWidth, nodeHeight } from '../core/geometry.js'
import type { FlowState } from './useFlowState.js'
import type { Selection } from './useSelection.js'

export function useCanvasGestures(state: FlowState, selection: Selection) {
  const {
    props, emit, canvas, canvasPoint, zoom, pan, clampZoom,
    busy, canStart, placing, panStart, marquee, suppressClick,
  } = state
  const { selectInBox, requestSelection } = selection

  watch(() => props.elementsSelectable, enabled => {
    if (!enabled) marquee.value = null
  })

  function wheelZoom(event: WheelEvent) {
    const mode = event.deltaMode
    if (!event.deltaY || busy.value) return
    let distance = event.deltaY
    if (mode === WheelEvent.DOM_DELTA_LINE) distance *= 16
    if (mode === WheelEvent.DOM_DELTA_PAGE) distance *= canvas.value!.clientHeight
    const zoomDelta = Math.max(-0.336, Math.min(0.336, distance * 0.00552))
    const factor = Math.exp(-zoomDelta)
    const nextZoom = clampZoom(zoom.value * factor)
    if (props.zoomAtPointer) {
      const { x: worldX, y: worldY } = canvasPoint(event)

      // * Keep the same scene point under the pointer as its scale changes.
      pan.value.x += worldX * (zoom.value - nextZoom)
      pan.value.y += worldY * (zoom.value - nextZoom)
    }
    zoom.value = nextZoom
  }

  function startPan(event: PointerEvent) {
    panStart.value = {
      pointerId: event.pointerId,
      pointerX: event.clientX,
      pointerY: event.clientY,
      x: pan.value.x,
      y: pan.value.y,
    }
    const target = event.currentTarget as Element
    target.setPointerCapture(event.pointerId)
  }

  function movePan(event: PointerEvent) {
    const start = panStart.value
    if (start?.pointerId !== event.pointerId) return
    if (event.clientX !== start.pointerX || event.clientY !== start.pointerY) suppressClick.value = true
    pan.value.x = start.x + (event.clientX - start.pointerX)
    pan.value.y = start.y + (event.clientY - start.pointerY)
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
    if (!canStart(event)) return
    canvas.value?.focus({ preventScroll: true })
    suppressClick.value = placing.value
    if (props.elementsSelectable && event.shiftKey && !placing.value) {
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

  return { wheelZoom, pressCanvas, canvasClick, movePan, moveMarquee, endCanvasGesture, box }
}
