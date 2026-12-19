<script setup lang="ts">
import { computed, ref } from 'vue'
import type { FlowEdge, FlowNode, HandleProps, PendingConnection, Point, Viewport } from './types'

const viewport = ref<Viewport>({ x: 0, y: 0, zoom: 1 })

const handles: HandleProps[] = [
  { id: 'in', type: 'target', position: 'left' },
  { id: 'out', type: 'source', position: 'right' },
]

const nodes = ref<FlowNode[]>([
  { id: 'a', label: '提交', x: 16, y: 136 },
  { id: 'b', label: '审核', x: 184, y: 40 },
  { id: 'c', label: '抄送', x: 184, y: 232 },
])

const edges = ref<FlowEdge[]>([
  { id: 'review', source: 'a', target: 'b' },
  { id: 'copy', source: 'a', target: 'c' },
])
const pending = ref<PendingConnection | null>(null)

const edgePoints = computed(() => {
  const byId = new Map(nodes.value.map(node => [node.id, node]))
  return edges.value.flatMap(edge => {
    const source = byId.get(edge.source)
    const target = byId.get(edge.target)
    if (!source || !target) return []

    const start = { x: source.x + 83, y: source.y + 21 }
    const end = { x: target.x + 1, y: target.y + 21 }
    return [{ id: edge.id, start, end }]
  })
})

function getPath(start: Point, end: Point) {
  const offset = Math.max(40, Math.abs(end.x - start.x) / 2)
  const c1 = { x: start.x + offset, y: start.y }
  const c2 = { x: end.x - offset, y: end.y }
  return `M ${start.x} ${start.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${end.x} ${end.y}`
}

type Selection = { type: 'node' | 'edge', id: string }
const selection = ref<Selection[]>([])

function isSelected(type: Selection['type'], id: string) {
  return selection.value.some(item => item.type === type && item.id === id)
}

type DragStart = {
  id: number
  clientX: number
  clientY: number
} & (
  | { type: 'marquee', origin: Point }
  | { type: 'pan', x: number, y: number }
  | { type: 'nodes', origins: { node: FlowNode, x: number, y: number }[] }
)

let drag: DragStart | null = null

type Rect = Point & { width: number, height: number }
const marquee = ref<Rect | null>(null)

function getRect(start: Point, end: Point): Rect {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  }
}

function intersects(rect: Rect, node: FlowNode) {
  return rect.width > 0 && rect.height > 0 &&
    rect.x < node.x + 84 && rect.x + rect.width > node.x &&
    rect.y < node.y + 42 && rect.y + rect.height > node.y
}

const hits = computed(() => {
  const box = marquee.value
  if (!box) return []
  const { zoom } = viewport.value
  const rect = {
    ...toFlow(box),
    width: box.width / zoom,
    height: box.height / zoom,
  }
  return nodes.value.filter(node => intersects(rect, node))
})

function boardPoint(e: MouseEvent): Point {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}

function toFlow(point: Point): Point {
  const { x, y, zoom } = viewport.value
  return { x: (point.x - x) / zoom, y: (point.y - y) / zoom }
}

function onWheel(e: WheelEvent) {
  if (drag || pending.value || e.deltaY === 0) return
  const step = e.deltaY < 0 ? 0.1 : -0.1
  const zoom = Math.min(2, Math.max(0.5, viewport.value.zoom + step))
  const mouse = boardPoint(e)
  const anchor = toFlow(mouse)
  viewport.value = {
    x: mouse.x - anchor.x * zoom,
    y: mouse.y - anchor.y * zoom,
    zoom,
  }
}

function beginConnection(e: PointerEvent, node: FlowNode, handle: HandleProps) {
  if (handle.type !== 'source' || e.button !== 0) return
  if (drag || pending.value) return

  const start = { x: node.x + 83, y: node.y + 21 }
  pending.value = { pointerId: e.pointerId, source: node.id, start, end: start }
}

function moveConnection(e: PointerEvent) {
  const current = pending.value
  if (!current || current.pointerId !== e.pointerId) return
  current.end = toFlow(boardPoint(e))
  current.target = e.target instanceof HTMLElement ? e.target.dataset.target : undefined
}

let nextEdgeId = 1

type ConnectionRule = (source: string, target: string) => boolean

const rules: ConnectionRule[] = [
  // * 「提交」是流程入口，只能作为起点。
  (_source, target) => target !== 'a',
]

function canConnect(source: string, target: string) {
  if (source === target) return false
  if (edges.value.some(edge => edge.source === source && edge.target === target)) return false
  return rules.every(rule => rule(source, target))
}

function targetClass(handle: HandleProps, id: string) {
  if (handle.type !== 'target' || pending.value?.target !== id) return
  return canConnect(pending.value.source, id) ? 'valid' : 'invalid'
}

function finishConnection(e: PointerEvent) {
  const current = pending.value
  if (!current || current.pointerId !== e.pointerId) return

  const target = e.target instanceof HTMLElement ? e.target.dataset.target : undefined
  if (target && canConnect(current.source, target)) {
    edges.value.push({ id: `edge-${nextEdgeId++}`, source: current.source, target })
  }
  clearConnection(e)
}

function clearConnection(e: PointerEvent) {
  if (pending.value?.pointerId === e.pointerId) pending.value = null
}

function toggleSelection(type: Selection['type'], id: string) {
  const index = selection.value.findIndex(item => item.type === type && item.id === id)
  if (index === -1) selection.value.push({ type, id })
  else selection.value.splice(index, 1)
}

function selectEdge(e: PointerEvent, id: string) {
  if (drag || pending.value || e.button !== 0) return
  if (e.ctrlKey || e.metaKey) return toggleSelection('edge', id)
  selection.value = [{ type: 'edge', id }]
}

function start(e: PointerEvent, node?: FlowNode) {
  if (drag || pending.value || e.button !== 0) return
  if (node && (e.ctrlKey || e.metaKey)) return toggleSelection('node', node.id)
  const pointer = { id: e.pointerId, clientX: e.clientX, clientY: e.clientY }
  if (!node && e.shiftKey) {
    drag = { ...pointer, type: 'marquee', origin: boardPoint(e) }
    return
  }
  if (!node) {
    selection.value = []
    const { x, y } = viewport.value
    drag = { ...pointer, type: 'pan', x, y }
    return
  }

  if (!isSelected('node', node.id)) {
    selection.value = [{ type: 'node', id: node.id }]
  }
  const origins = nodes.value
    .filter(item => isSelected('node', item.id))
    .map(node => ({ node, x: node.x, y: node.y }))
  drag = { ...pointer, type: 'nodes', origins }
}

function move(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  if (drag.type === 'marquee') {
    marquee.value = getRect(drag.origin, boardPoint(e))
    return
  }
  const dx = e.clientX - drag.clientX
  const dy = e.clientY - drag.clientY
  if (drag.type === 'pan') {
    viewport.value.x = drag.x + dx
    viewport.value.y = drag.y + dy
    return
  }

  const { zoom } = viewport.value
  for (const { node, x, y } of drag.origins) {
    node.x = x + dx / zoom
    node.y = y + dy / zoom
  }
}

function end(e: PointerEvent) {
  if (drag?.id !== e.pointerId) return
  if (drag.type === 'marquee') {
    marquee.value = getRect(drag.origin, boardPoint(e))
    selection.value = hits.value.map(node => ({ type: 'node', id: node.id }))
  }
  clearDrag(e)
}

function clearDrag(e: PointerEvent) {
  if (drag?.id !== e.pointerId) return
  marquee.value = null
  drag = null
}

function cancelInteraction(e: PointerEvent) {
  clearDrag(e)
  clearConnection(e)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Delete' && e.key !== 'Backspace') return
  if (!selection.value.length || drag || pending.value) return

  e.preventDefault()
  const nodeIds = new Set<string>()
  const edgeIds = new Set<string>()
  for (const { type, id } of selection.value) {
    if (type === 'node') nodeIds.add(id)
    else edgeIds.add(id)
  }

  nodes.value = nodes.value.filter(node => !nodeIds.has(node.id))
  edges.value = edges.value.filter(edge =>
    !edgeIds.has(edge.id) &&
    !nodeIds.has(edge.source) &&
    !nodeIds.has(edge.target)
  )
  selection.value = []
}
</script>

<template>
  <div
    class="board"
    tabindex="0"
    @keydown.self="onKeydown"
    @wheel.prevent="onWheel"
    @pointerdown.self="start($event)"
    @pointermove="pending ? moveConnection($event) : move($event)"
    @pointerup="pending ? finishConnection($event) : end($event)"
    @pointerleave="cancelInteraction"
    @pointercancel="cancelInteraction"
  >
    <div
      class="viewport"
      :style="{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})` }"
    >
      <svg class="edges" aria-hidden="true">
        <g v-for="edge in edgePoints" :key="edge.id">
          <path
            class="edge"
            :class="{ selected: isSelected('edge', edge.id) }"
            :d="getPath(edge.start, edge.end)"
          />
          <path
            class="hit"
            :d="getPath(edge.start, edge.end)"
            @pointerdown="selectEdge($event, edge.id)"
          />
        </g>
        <path
          v-if="pending"
          :d="getPath(pending.start, pending.end)"
          stroke-dasharray="6 4"
        />
      </svg>
      <div
        v-for="node in nodes"
        :key="node.id"
        class="card"
        :class="{ selected: marquee ? hits.includes(node) : isSelected('node', node.id) }"
        :style="{ left: node.x + 'px', top: node.y + 'px' }"
        @pointerdown="start($event, node)"
      >
        {{ node.label }}
        <span
          v-for="handle in handles"
          :key="handle.id"
          class="handle"
          :data-target="handle.type === 'target' ? node.id : undefined"
          :class="[handle.type, handle.position, targetClass(handle, node.id), {
            connecting: handle.type === 'source' && pending?.source === node.id
          }]"
          @pointerdown.stop="beginConnection($event, node, handle)"
        />
      </div>
    </div>
    <div
      v-if="marquee"
      class="marquee"
      :style="{
        left: marquee.x + 'px', top: marquee.y + 'px',
        width: marquee.width + 'px', height: marquee.height + 'px',
      }"
    />
  </div>
</template>

<style scoped>
.board {
  position: relative;
  height: 320px;
  overflow: hidden;
  background: white radial-gradient(#ccd3e8 1px, transparent 1px) 0 0 / 16px 16px;
}
.marquee {
  position: absolute;
  pointer-events: none;
  box-sizing: border-box;
  border: 1px solid #635bff;
  background: #635bff1a;
}
.viewport {
  transform-origin: 0 0;
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.edges {
  overflow: visible;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  fill: none;
  stroke: #635bff;
  stroke-width: 2;
}
.hit {
  stroke: transparent;
  stroke-width: 16;
  pointer-events: stroke;
  cursor: pointer;
}
.edge.selected { stroke: #dc4a24; }
.card {
  pointer-events: auto;
  position: absolute;
  cursor: grab;
  user-select: none;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: 84px;
  height: 42px;
  border: 1px solid #9489ef;
  border-radius: 9px;
  background: white;
  color: #253456;
  font: 600 14px system-ui;
  box-shadow: 0 3px 8px #534ca817;
}
.card:active { z-index: 1; cursor: grabbing; }
.card.selected {
  border-color: #635bff;
  background: #eeedff;
  box-shadow: 0 0 0 3px #635bff33;
}
.handle {
  position: absolute;
  box-sizing: border-box;
  width: 12px;
  height: 12px;
  border: 2px solid white;
  border-radius: 50%;
  transform: translate(-50%, -50%);
}
.handle.target { background: #087f73; }
.handle.source { background: #635bff; }
.handle.left   { left: 0; top: 50%; }
.handle.right  { left: 100%; top: 50%; }
.handle.top    { left: 50%; top: 0; }
.handle.bottom { left: 50%; top: 100%; }
.handle.source { cursor: crosshair; }
.handle.connecting { box-shadow: 0 0 0 4px #635bff44; }
.handle.valid {
  box-shadow: 0 0 0 4px #087f7333;
  cursor: crosshair;
}
.handle.invalid {
  background: #c33030;
  border-radius: 3px;
  cursor: not-allowed;
}
</style>
