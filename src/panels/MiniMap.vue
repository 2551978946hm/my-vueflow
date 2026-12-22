<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import type { FlowNode, MiniMapNodeAttribute, MiniMapProps, Point, Viewport } from '../types.js'
import { panelPosition, useFlowContext } from './flowContext.js'

const props = withDefaults(defineProps<MiniMapProps>(), {
  position: 'bottom-right',
  nodeBorderRadius: 4,
  offsetScale: 5,
})
const emit = defineEmits<{
  click: [point: Point, event: MouseEvent]
  'node-click': [node: FlowNode, event: MouseEvent]
}>()
const { nodes, nodeSize, selectedNodes, visibleArea, viewApi, viewportGesture, busy, limits } = useFlowContext()

const style = computed(() => ({
  ...panelPosition(props.position),
  ...(props.width && { width: props.width + 'px' }),
  ...(props.height && { height: props.height + 'px' }),
  ...(props.bgColor && { backgroundColor: props.bgColor }),
}))

function attr(value: MiniMapNodeAttribute | undefined, node: FlowNode) {
  return typeof value === 'function' ? value(node) : value
}

const mapViewBox = computed(() => {
  const view = visibleArea.value
  if (!view.width || !view.height) return '0 0 1 1'
  let left = view.x, top = view.y
  let right = left + view.width, bottom = top + view.height
  for (const node of nodes.value) {
    left = Math.min(left, node.x)
    top = Math.min(top, node.y)
    right = Math.max(right, node.x + nodeSize(node.id).width)
    bottom = Math.max(bottom, node.y + nodeSize(node.id).height)
  }
  const padding = Math.max(right - left, bottom - top) * Math.max(0, props.offsetScale) / 100
  return [left - padding, top - padding, right - left + 2 * padding, bottom - top + 2 * padding].join(' ')
})

function matrix(event: MouseEvent) {
  return (event.currentTarget as SVGSVGElement).getScreenCTM()?.inverse()
}

function project(event: MouseEvent, inverse: DOMMatrix) {
  return {
    x: event.clientX * inverse.a + event.clientY * inverse.c + inverse.e,
    y: event.clientX * inverse.b + event.clientY * inverse.d + inverse.f,
  }
}

let drag: { id: number, inverse: DOMMatrix, origin: Point, start: Viewport } | undefined
let moved = false

function startDrag(event: PointerEvent) {
  if (drag || event.button !== 0 || busy.value) return
  moved = false
  if (!props.pannable) return
  const inverse = matrix(event)
  if (!inverse) return
  drag = { id: event.pointerId, origin: project(event, inverse), inverse, start: viewApi.getViewport() }
  const target = event.target as Element
  target.setPointerCapture(event.pointerId)
}

function moveDrag(event: PointerEvent) {
  if (event.pointerId !== drag?.id || busy.value) return
  // * 视野移动会改变 viewBox，整次拖动都用按下时的矩阵换算位移。
  const { origin, inverse, start } = drag
  const point = project(event, inverse)
  if (point.x === origin.x && point.y === origin.y && !moved) return
  moved = true
  viewportGesture.move({
    x: start.x - (point.x - origin.x) * start.zoom,
    y: start.y - (point.y - origin.y) * start.zoom,
    zoom: start.zoom,
  }, 'minimap')
}

function endDrag(event?: PointerEvent) {
  if (!drag || (event && drag.id !== event.pointerId)) return
  drag = undefined
  if (moved) viewportGesture.end()
}

watch([busy, () => props.pannable], ([blocked, enabled]) => {
  if (blocked || !enabled) endDrag()
})
onBeforeUnmount(() => endDrag())

function click(event: MouseEvent) {
  if (busy.value || moved) return
  const inverse = matrix(event)
  if (!inverse) return
  const point = project(event, inverse)
  emit('click', point, event)
  if (props.clickable) viewportGesture.run(() => viewApi.setCenter(point.x, point.y))
}

function wheel(event: WheelEvent) {
  if (!props.zoomable || busy.value || !event.deltaY || drag) return
  event.preventDefault()
  const inverse = matrix(event)
  if (!inverse) return
  const { x, y, zoom } = viewApi.getViewport()
  const point = project(event, inverse)
  const scale = Math.max(limits.value.min, Math.min(limits.value.max, zoom * (event.deltaY < 0 ? 1.2 : 1 / 1.2)))
  viewportGesture.move({ x: x + point.x * (zoom - scale), y: y + point.y * (zoom - scale), zoom: scale }, 'wheel')
}
</script>

<template>
  <svg class="mvf-minimap" :class="{ 'mvf-minimap--interactive': clickable || pannable || zoomable }"
    :style="style" :viewBox="mapViewBox" role="img" aria-label="小地图：节点位置和当前视野"
    @click="click" @wheel.stop="wheel" @pointerdown="startDrag" @pointermove="moveDrag"
    @pointerup="endDrag" @pointercancel="endDrag" @lostpointercapture="endDrag">
    <rect v-for="node in nodes" :key="node.id" :x="node.x" :y="node.y"
      :width="nodeSize(node.id).width" :height="nodeSize(node.id).height" :rx="nodeBorderRadius" class="mvf-minimap__node"
      :class="[attr(nodeClassName, node), { 'mvf-minimap__node--selected': selectedNodes.has(node.id) }]"
      :style="{ fill: attr(nodeColor, node), stroke: attr(nodeStrokeColor, node), strokeWidth: nodeStrokeWidth }"
      @click="!moved && !busy && emit('node-click', node, $event)" />
    <rect class="mvf-minimap__viewport" v-bind="visibleArea"
      :style="{ fill: maskColor, fillOpacity: maskColor ? 1 : undefined, stroke: maskStrokeColor, strokeWidth: maskStrokeWidth }" />
  </svg>
</template>
