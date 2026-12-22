<script setup lang="ts">
import { useNodeInteraction } from './composables/useNodeInteraction.js'
import { useFlowApi } from './composables/useFlowApi.js'
import { overlayKey } from './panels/overlayContext.js'
import { ancestors } from './core/nodeLayout.js'
import { intersects } from './core/visibility.js'
import { computed, provide, ref, h, type FunctionalComponent, type HTMLAttributes } from 'vue'
import { flowKey } from './panels/flowContext.js'
import { nodeWidth, nodeHeight } from './core/geometry.js'
import BaseEdge from './edges/BaseEdge.vue'
import DefaultNode from './nodes/DefaultNode.vue'
import NodeContent from './nodes/NodeContent.vue'
import { useFlowState } from './composables/useFlowState.js'
import { useSelection } from './composables/useSelection.js'
import { useNodeDrag } from './composables/useNodeDrag.js'
import { useCanvasGestures } from './composables/useCanvasGestures.js'
import { useEdgeLayout } from './composables/useEdgeLayout.js'
import { useConnections } from './composables/useConnections.js'
import { useGraphApi } from './composables/useGraphApi.js'
import type { EdgeProps, FlowNode, FlowEdge, FlowOptions, MyVueFlowEvents, MyVueFlowInstance, MyVueFlowSlots } from './types.js'

const nodes = defineModel<FlowNode[]>('nodes', { required: true })
const edges = defineModel<FlowEdge[]>('edges', { required: true })
const props = withDefaults(defineProps<FlowOptions>(), {
  nodeTypes: () => ({}),
  autoPanOnNodeDrag: true,
  autoPanOnNodeFocus: true,
  zoomOnPinch: true,
  selectNodesOnDrag: true,
  elevateNodesOnSelect: true,
  elevateEdgesOnSelect: true,
  nodesFocusable: true,
  edgesFocusable: true,
  panOnDrag: true,
  zoomOnScroll: true,
  preventScrolling: true,
  nodesDraggable: true,
  edgesReconnectable: true,
  nodesConnectable: true,
  elementsSelectable: true,
  minZoom: 0.5,
  maxZoom: 2,
})
const emit = defineEmits<Omit<MyVueFlowEvents, 'update:nodes' | 'update:edges'>>()
const slots = defineSlots<MyVueFlowSlots>()

const EdgeLabel: FunctionalComponent<{ line: EdgeProps, key?: string } & HTMLAttributes> = ({ line }, { attrs }) =>
  h('span', attrs, slots['edge-label']?.(line) ?? line.edge.label)
EdgeLabel.props = ['line']
EdgeLabel.inheritAttrs = false

function nodeStyle(node: FlowNode) {
  const { x, y } = state.absolute.value.get(node.id)!
  const parents = ancestors(node, byId.value)
  const selected = selectedNodes.value.has(node.id) || parents.some(n => selectedNodes.value.has(n.id))
  const layer = parents.reduceRight((level, n) => Math.max(level + 1, n.zIndex ?? 0), -Infinity)
  const zIndex = Math.max(node.zIndex ?? 0, layer + 1)
  const position = {
    left: x + 'px', top: y + 'px',
    zIndex: selected && props.elevateNodesOnSelect ? topLayer.value + zIndex + 1 : zIndex,
    '--mvf-node-cursor': canDrag(node) ? 'grab' : canSelect(node) ? 'pointer' : 'default',
    '--mvf-handle-cursor': canConnect(node) ? 'crosshair' : 'default',
  }
  const custom = customRenderer(node)
  return {
    ...node.style, ...position,
    width: node.width != null ? node.width + 'px' : node.style?.width ?? (custom ? 'max-content' : nodeWidth + 'px'),
    height: node.height != null ? node.height + 'px' : node.style?.height ?? (custom ? undefined : nodeHeight + 'px'),
  }
}

const state = useFlowState(props, nodes, edges, emit)
const {
  nodeSize, customRenderer, vMeasure, canvas, byId, canWrite, placing, busy, canSelect, canDrag, canConnect, suppressClick,
  grid, panStart, pan, zoom, visibleArea, limits, viewApi,
} = state
const { fitView, resetView } = viewApi

const selection = useSelection(state)
const { selectedNodes, selectedEdges, selectEdge, canDelete, deleteSelection, removeItems, deleteKey, edgeKeydown } = selection
const { press, dragGroup, dragging, recordPress, moveNode, endDrag } = useNodeDrag(state, selection)
const {
  pressCanvas, canvasClick, movePan, moveMarquee, endCanvasGesture, box, hits,
} = useCanvasGestures(state, selection)

const { nodeKey, focusNode, groupAnchor, groupBounds } = useNodeInteraction(state, selection)
const layout = useEdgeLayout(state, selectedEdges)
const { register, unregister, handlesReady, ports, edgeKey, lines } = layout
const labeledLines = computed(() => slots['edge-label'] ? lines.value : layout.labeledLines.value)
const topLayer = computed(() => {
  let highest = nodes.value.length
  for (const node of nodes.value) highest = Math.max(highest, Math.abs(node.zIndex ?? 0) + nodes.value.length)
  for (const edge of edges.value) highest = Math.max(highest, Math.abs(state.edgeOptions(edge).zIndex ?? 0))
  return highest * 2
})
function edgeLayer(edge: FlowEdge, selected: boolean) {
  return (state.edgeOptions(edge).zIndex ?? 0) + (selected && props.elevateEdgesOnSelect ? topLayer.value + 1 : 0)
}
function paneMove(event: PointerEvent) {
  movePan(event)
  moveMarquee(event)
  if (state.draft.value?.click) moveConnection(event)
  if (event.target === canvas.value) emit('canvas-pointer-move', state.canvasPoint(event), event)
}
function paneMenu(event: MouseEvent) {
  if (Array.isArray(props.panOnDrag) && props.panOnDrag.includes(2)) event.preventDefault()
  emit('canvas-context-menu', state.canvasPoint(event), event)
}
const {
  preview, reconnectable, startReconnect, connectionState, editEdge, replaceEdge, saveConnection,
  startConnection, moveConnection, finishConnection, cancelConnection, cancelClick, stopClickPan,
} = useConnections(state, selection, layout)

const graphApi = useGraphApi({
  nodes, edges, byId, edgeKey, canWrite, replaceEdge, remove: removeItems, connect: saveConnection,
})
defineExpose(useFlowApi(state, graphApi, layout) satisfies MyVueFlowInstance)

const focusedNode = ref<string>()
const nodeBoxes = computed(() => {
  const absolute = state.absolute.value
  return nodes.value.map(node => {
    const position = absolute.get(node.id)!
    if (position.hidden) return
    const { width, height } = nodeSize(node.id)
    return { node, id: node.id, x: position.x, y: position.y, width, height,
      ready: state.ready(node) && handlesReady(node) }
  })
})
const visibleNodes = computed(() => {
  const area = state.renderArea.value
  if (!area) return nodes.value.filter(node => !state.absolute.value.get(node.id)?.hidden)
  const pressed = press.value?.nodeId, connecting = state.draft.value?.nodeId
  const result: FlowNode[] = []
  for (const box of nodeBoxes.value) {
    if (!box) continue
    // * 首次挂载以测量和注册端口。移出视口时仍保留持有指针或键盘焦点的节点。
    if (!box.ready || intersects(area, box) || box.id === pressed || box.id === connecting
      || box.id === focusedNode.value || (dragGroup.size && dragGroup.has(box.id))) result.push(box.node)
  }
  return result
})
const mapNodes = computed(() => state.positioned.value.filter(node => !node.hidden))
provide(overlayKey, { state, lines, selectedNodes })
provide(flowKey, { locked: state.locked, viewportGesture: state.viewportGesture, grid, nodes: mapNodes, nodeSize, selectedNodes, pan, zoom, visibleArea, busy, limits, viewApi })
</script>

<template>
  <slot name="toolbar" v-bind="{ zoom, busy, canDelete, deleteSelection, resetView, fitView }" />
  <section
    ref="canvas"
    tabindex="0"
    @keydown.self="deleteKey"
    class="mvf"
    data-mvf-canvas
    :class="{
      'mvf--panning': panStart,
      'mvf--placing': placing,
      'mvf--selectable': elementsSelectable,
    }"
    aria-label="节点画布"
    @contextmenu.self="paneMenu"
    @pointerenter.self="emit('canvas-pointer-enter', state.canvasPoint($event), $event)"
    @pointerleave.self="stopClickPan(); emit('canvas-pointer-leave', state.canvasPoint($event), $event)"
    @wheel.self="emit('canvas-wheel', state.canvasPoint($event), $event)"
    @pointerdown.self="state.draft.value?.click ? cancelClick() : pressCanvas($event)"
    @click.self="canvasClick('canvas-click', $event)"
    @dblclick.self="canvasClick('canvas-dblclick', $event)"
    @pointermove="paneMove"
    @pointerup="endCanvasGesture"
    @pointercancel="endCanvasGesture"
    @lostpointercapture="endCanvasGesture"
  >
    <div class="mvf__viewport" :style="{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }">
      <!-- * 独立 SVG 允许单条连线跨过节点层，选中时保留原来的事件目标和自定义组件实例。 -->
      <svg
        v-for="{ id, renderer, options, markers, controls, props: line } in lines" :key="id"
        class="mvf__edges"
        :class="{ 'mvf__edges--raised': line.selected && elevateEdgesOnSelect }"
        :style="{ zIndex: edgeLayer(line.edge, line.selected) }"
        :aria-label="line.edge.label || '节点连线'"
      >
        <g
          class="mvf__edge"
          :class="{ 'mvf__edge--selected': hits?.links.has(line.edge) ?? line.selected, 'mvf__edge--animated': options.animated }"
          :tabindex="(options.focusable ?? edgesFocusable) ? 0 : undefined"
          role="group"
          :aria-label="options.ariaLabel ?? line.edge.label ?? '节点连线'"
          @keydown.self="edgeKeydown(line.edge, $event)"
          @pointerenter="emit('edge-pointer-enter', line.edge, $event)"
          @pointermove="emit('edge-pointer-move', line.edge, $event)"
          @pointerleave="emit('edge-pointer-leave', line.edge, $event)"
          @contextmenu="emit('edge-context-menu', line.edge, $event)"
          @pointerdown="selectEdge(line.edge, $event)"
          @click="emit('edge-click', line.edge, $event)"
          @dblclick.stop="editEdge(line.edge)"
        >
          <component v-if="renderer" :is="renderer" v-bind="line" />
          <template v-else>
            <BaseEdge :interaction-width="options.interactionWidth" :path="line.path" :stroke="options.stroke" :stroke-width="options.strokeWidth"
              :stroke-dasharray="options.strokeDasharray" />
            <path v-for="marker in markers" :key="marker.path" :d="marker.path"
              :stroke="marker.color ?? options.stroke" :stroke-width="options.strokeWidth"
              :fill="marker.closed ? marker.color ?? options.stroke ?? 'currentColor' : 'none'" />
          </template>
          <template v-for="end in controls" :key="end.type">
            <circle
              v-if="reconnectable(line.edge, end.type)"
              class="mvf__reconnect"
              :data-mvf-end="end.type"
              :cx="end.x"
              :cy="end.y"
              :r="options.reconnectRadius ?? reconnectRadius ?? 8"
              @pointerdown.stop="startReconnect(line.edge, end.type, $event)"
              @pointermove="moveConnection"
              @pointerup="finishConnection"
              @pointercancel="cancelConnection"
              @lostpointercapture="cancelConnection"
              @click.stop
              @dblclick.stop
            />
          </template>
        </g>
      </svg>
      <svg v-if="box || preview" class="mvf__edges" :style="{ zIndex: topLayer * 2 + 2 }" aria-hidden="true">
        <rect v-if="box" class="mvf__selection" v-bind="box" />
        <component v-if="preview && connectionLineComponent" :is="connectionLineComponent" v-bind="preview" :style="connectionLineStyle" />
        <path v-else-if="preview" class="mvf__preview" :style="connectionLineStyle" :d="preview.path" />
      </svg>
      <EdgeLabel
        :line="line"
        v-for="{ id, props: line, options } in labeledLines"
        :key="id"
        class="mvf__edge-label"
        :class="{ 'mvf__edge-label--selected': line.selected }"
        :style="{ ...options.labelBgStyle, ...options.labelStyle, left: line.labelX + 'px', top: line.labelY + 'px',
          zIndex: edgeLayer(line.edge, line.selected), padding: options.labelBgPadding && options.labelBgPadding[1] + 'px ' + options.labelBgPadding[0] + 'px',
          borderRadius: options.labelBgBorderRadius != null ? options.labelBgBorderRadius + 'px' : undefined }"
        @pointerenter="emit('edge-pointer-enter', line.edge, $event)"
        @pointermove="emit('edge-pointer-move', line.edge, $event)"
        @pointerleave="emit('edge-pointer-leave', line.edge, $event)"
        @contextmenu="emit('edge-context-menu', line.edge, $event)"
        :title="line.edge.label"
        @pointerdown.stop="selectEdge(line.edge, $event)"
        @click="emit('edge-click', line.edge, $event)"
        @dblclick.stop="editEdge(line.edge)"
      />
      <div v-if="groupBounds" class="mvf__group"
        :class="{ 'mvf__group--draggable': groupAnchor }"
        :style="{ left: groupBounds.x + 'px', top: groupBounds.y + 'px', width: groupBounds.width + 'px', height: groupBounds.height + 'px' }"
        @pointerdown="groupAnchor && recordPress(groupAnchor, $event, true)"
        @pointermove="groupAnchor && moveNode(groupAnchor, $event)"
        @pointerup="endDrag" @pointercancel="endDrag" @lostpointercapture="endDrag"
        @contextmenu="emit('selection-context-menu', selection.currentSelection.value, $event)"
      />
      <div
        v-for="node in visibleNodes"
        :key="node.id"
        v-measure="customRenderer(node) || node.style || node.class ? node.id : undefined"
        class="mvf__node"
        :class="[node.class, {
          'mvf__node--selected': hits?.ids.has(node.id) ?? selectedNodes.has(node.id),
          'mvf__node--dragging': dragging && dragGroup.has(node.id),
        }]"
        role="group"
        :aria-label="node.ariaLabel ?? node.label ?? node.id"
        :tabindex="(node.focusable ?? nodesFocusable) ? 0 : undefined"
        @focus="focusNode(node)"
        @focusin="focusedNode = node.id"
        @focusout="focusedNode = undefined"
        @keydown.self="nodeKey(node, $event)"
        @pointerenter="emit('node-pointer-enter', node, $event)"
        @pointerleave="emit('node-pointer-leave', node, $event)"
        @contextmenu="emit('node-context-menu', node, $event)"
        :style="nodeStyle(node)"
        @click="!suppressClick && emit('node-click', node, $event)"
        @dblclick="canWrite() && emit('node-dblclick', node)"
        @pointerdown="recordPress(node, $event)"
        @dragstart.prevent
        @pointermove="moveNode(node, $event); emit('node-pointer-move', node, $event)"
        @pointerup="endDrag"
        @pointercancel="endDrag"
        @lostpointercapture="endDrag"
      >
        <NodeContent
          @register="handles => register(node.id, handles)"
          @unregister="unregister(node.id)"
        >
          <component
            :is="customRenderer(node) ?? DefaultNode"
            :node="node"
            :data="node.data"
            :selected="selectedNodes.has(node.id)"
            :dragging="dragging && dragGroup.has(node.id)"
            v-bind="nodeSize(node.id)"
            :draggable="canDrag(node)"
            :selectable="canSelect(node)"
            :connectable="canConnect(node)"
            :deletable="!readOnly && !state.locked.value && node.deletable !== false"
          />
        </NodeContent>
        <span
          v-for="port in ports.get(node.id)"
          :key="JSON.stringify([port.type, port.id])"
          class="mvf__handle"
          :class="[`mvf__handle--${port.type}`, connectionState(node.id, port)]"
          :style="{
            left: port.x + 'px', top: port.y + 'px',
            '--mvf-port-size': port.size ? port.size + 'px' : undefined,
            minWidth: port.size ? port.size + 'px' : undefined,
            minHeight: port.size ? port.size + 'px' : undefined,
          }"
          :data-mvf-output="port.type === 'source' ? node.id : undefined"
          :data-mvf-input="port.type === 'target' ? node.id : undefined"
          :data-mvf-handle="port.id"
          :title="(port.type === 'source' ? '输出' : '输入') + (port.id ? ' · ' + port.id : '')"
          @click.stop
          @dblclick.stop
          @pointerdown.stop="startConnection(node, port, $event)"
          @pointermove="moveConnection"
          @pointerup="finishConnection"
          @pointercancel="cancelConnection"
          @lostpointercapture="cancelConnection"
        ><span class="mvf__port" :style="port.style" /></span>
      </div>
    </div>
    <slot />
  </section>
</template>

<style src="./styles/index.css"></style>
