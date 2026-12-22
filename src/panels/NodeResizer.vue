<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import { expandParents, nodeExtent } from '../core/nodeLayout.js'
import { screenRect, useOverlay } from './overlayContext.js'
import type { Point, Rect } from '../types.js'

const props = withDefaults(defineProps<{
  nodeId: string
  minWidth?: number
  minHeight?: number
  maxWidth?: number
  maxHeight?: number
  isVisible?: boolean
}>(), { minWidth: 10, minHeight: 10, maxWidth: Infinity, maxHeight: Infinity, isVisible: undefined })
const { state, selectedNodes } = useOverlay()
const { nodes, nodeSize, absolute, activePointer, byId, canvasPoint } = state
const rect = computed(() => {
  if (state.props.readOnly || state.locked.value || !(props.isVisible ?? selectedNodes.value.has(props.nodeId))) return
  return screenRect(state, props.nodeId)
})
let drag: { id: string, pointer: number, side: string, start: Point, box: Rect } | undefined

function start(event: PointerEvent, side: string) {
  const node = absolute.value.get(props.nodeId)
  if (!state.canStart(event) || !node || state.placing.value) return
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  activePointer.value = event.pointerId
  drag = { id: node.id, pointer: event.pointerId, start: canvasPoint(event), side,
    box: { x: node.x, y: node.y, ...nodeSize(node.id) } }
}

function stop(event?: PointerEvent) {
  if (!drag || (event && event.pointerId !== drag.pointer)) return
  activePointer.value = null
  drag = undefined
}
watch([rect, () => props.nodeId], ([visible, id]) => {
  if (!visible || id !== drag?.id) stop()
})
onBeforeUnmount(() => stop())

function move(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointer || !rect.value) return
  const { id, side, start, box } = drag
  const node = byId.value.get(id)
  const current = absolute.value.get(id)
  if (!node || !current) return stop()
  const point = canvasPoint(event)
  const west = side.includes('w'), north = side.includes('n')
  const dx = west ? start.x - point.x : side.includes('e') ? point.x - start.x : 0
  const dy = north ? start.y - point.y : side.includes('s') ? point.y - start.y : 0
  let maxW = props.maxWidth, maxH = props.maxHeight
  for (const limit of [nodeExtent(node, absolute.value, nodeSize), state.props.nodeBounds]) {
    if (!limit) continue
    maxW = Math.min(maxW, west ? box.x + box.width - limit.x : limit.x + limit.width - box.x)
    maxH = Math.min(maxH, north ? box.y + box.height - limit.y : limit.y + limit.height - box.y)
  }
  const width = /[ew]/.test(side) ? Math.max(1, props.minWidth, Math.min(maxW, box.width + dx)) : box.width
  const height = /[ns]/.test(side) ? Math.max(1, props.minHeight, Math.min(maxH, box.height + dy)) : box.height
  const [ox, oy] = node.origin ?? [0, 0]
  const size = nodeSize(id)
  const x = node.x + box.x - current.x + (west ? box.width - width : 0) + ox * (width - size.width)
  const y = node.y + box.y - current.y + (north ? box.height - height : 0) + oy * (height - size.height)
  const next = nodes.value.map(n => n.id === id ? { ...n, x, y, width, height } : n)
  nodes.value = expandParents(next, new Set([id]), nodeSize)
}
</script>

<template>
  <div v-if="rect" class="mvf-resizer" :style="{ left: rect.x + 'px', top: rect.y + 'px', width: rect.width + 'px', height: rect.height + 'px' }">
    <span v-for="side in ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se']" :key="side" :data-side="side"
      class="mvf-resizer__grip"
      :class="{ 'mvf-resizer__grip--horizontal': side === 'n' || side === 's', 'mvf-resizer__grip--vertical': side === 'e' || side === 'w' }"
      :style="{ cursor: side + '-resize', top: side.includes('n') ? '-4.5px' : undefined, bottom: side.includes('s') ? '-4.5px' : undefined,
        left: side.includes('w') ? '-4.5px' : undefined, right: side.includes('e') ? '-4.5px' : undefined }"
      @pointerdown.stop="start($event, side)" @pointermove="move" @pointerup="stop" @pointercancel="stop" @lostpointercapture="stop" />
  </div>
</template>
