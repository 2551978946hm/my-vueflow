<script setup lang="ts">
import { computed, provide } from 'vue'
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
import type { FlowNode, FlowEdge, FlowOptions, MyVueFlowEvents, MyVueFlowInstance, MyVueFlowSlots } from './types.js'

const nodes = defineModel<FlowNode[]>('nodes', { required: true })
const edges = defineModel<FlowEdge[]>('edges', { required: true })
const props = withDefaults(defineProps<FlowOptions>(), {
  nodeTypes: () => ({}),
  autoPanOnNodeDrag: true,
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
defineSlots<MyVueFlowSlots>()

function nodeStyle(node: FlowNode) {
  const position = {
    left: node.x + 'px', top: node.y + 'px',
    '--mvf-node-cursor': canDrag(node) ? 'grab' : canSelect(node) ? 'pointer' : 'default',
    '--mvf-handle-cursor': canConnect(node) ? 'crosshair' : 'default',
  }
  return !customRenderer(node)
    ? { ...position, width: nodeWidth + 'px', height: nodeHeight + 'px' }
    : { ...position, width: 'max-content' }
}

const state = useFlowState(props, nodes, edges, emit)
const {
  nodeSize, customRenderer, vMeasure, canvas, byId, canWrite, placing, busy, canSelect, canDrag, canConnect, suppressClick,
  grid, panStart, pan, zoom, visibleArea, limits, viewApi,
} = state
const { fitView, resetView } = viewApi

const selection = useSelection(state)
const { selectedNodes, selectedEdges, selectEdge, canDelete, deleteSelection, removeItems } = selection
const { press, dragging, recordPress, moveNode, endDrag } = useNodeDrag(state, selection)
const {
  pressCanvas, canvasClick, movePan, moveMarquee, endCanvasGesture, box,
} = useCanvasGestures(state, selection)

const layout = useEdgeLayout(state, selectedEdges)
const { registry, ports, edgeKey, lines, labeledLines } = layout
const {
  preview, reconnectable, startReconnect, connectionState, editEdge, replaceEdge, saveConnection,
  startConnection, moveConnection, finishConnection, cancelConnection,
} = useConnections(state, selection, layout)

const graphApi = useGraphApi({
  nodes, edges, byId, edgeKey, canWrite, replaceEdge, remove: removeItems, connect: saveConnection,
})
defineExpose({ ...graphApi, ...viewApi } satisfies MyVueFlowInstance)

const visibleNodes = computed(() => nodes.value.filter(node => !node.hidden))
provide(flowKey, { grid, nodes: visibleNodes, nodeSize, selectedNodes, pan, zoom, visibleArea, busy, limits, viewApi })
</script>

<template>
  <slot name="toolbar" v-bind="{ zoom, busy, canDelete, deleteSelection, resetView, fitView }" />
  <section
    ref="canvas"
    tabindex="0"
    @keydown.delete.self.prevent="deleteSelection"
    class="mvf"
    data-mvf-canvas
    :class="{
      'mvf--panning': panStart,
      'mvf--placing': placing,
      'mvf--selectable': elementsSelectable,
    }"
    aria-label="节点画布"
    @contextmenu.self="Array.isArray(panOnDrag) && panOnDrag.includes(2) && $event.preventDefault()"
    @pointerdown.self="pressCanvas"
    @click.self="canvasClick('canvas-click', $event)"
    @dblclick.self="canvasClick('canvas-dblclick', $event)"
    @pointermove="movePan($event); moveMarquee($event)"
    @pointerup="endCanvasGesture"
    @pointercancel="endCanvasGesture"
    @lostpointercapture="endCanvasGesture"
  >
    <div class="mvf__viewport" :style="{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }">
      <!-- * 独立 SVG 允许单条连线跨过节点层，选中时保留原来的事件目标和自定义组件实例。 -->
      <svg
        v-for="{ id, renderer, options, markers, controls, props: line } in lines" :key="id"
        class="mvf__edges"
        :class="{ 'mvf__edges--raised': line.selected }"
        :aria-label="line.edge.label || '节点连线'"
      >
        <g
          class="mvf__edge"
          :class="{ 'mvf__edge--selected': line.selected }"
          @pointerdown="selectEdge(line.edge, $event)"
          @click="emit('edge-click', line.edge, $event)"
          @dblclick.stop="editEdge(line.edge)"
        >
          <component v-if="renderer" :is="renderer" v-bind="line" />
          <template v-else>
            <BaseEdge :path="line.path" :stroke="options.stroke" :stroke-width="options.strokeWidth"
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
              r="8"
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
      <svg v-if="box || preview" class="mvf__edges" aria-hidden="true">
        <rect v-if="box" class="mvf__selection" v-bind="box" />
        <path v-if="preview" class="mvf__preview" :d="preview" />
      </svg>
      <span
        v-for="{ id, props: line } in labeledLines"
        :key="id"
        class="mvf__edge-label"
        :class="{ 'mvf__edge-label--selected': line.selected }"
        :style="{ left: line.labelX + 'px', top: line.labelY + 'px' }"
        :title="line.edge.label"
        @pointerdown.stop="selectEdge(line.edge, $event)"
        @click="emit('edge-click', line.edge, $event)"
        @dblclick.stop="editEdge(line.edge)"
      >{{ line.edge.label }}</span>
      <div
        v-for="node in visibleNodes"
        :key="node.id"
        v-measure="customRenderer(node) ? node.id : undefined"
        class="mvf__node"
        :class="{
          'mvf__node--selected': selectedNodes.has(node.id),
          'mvf__node--dragging': dragging && press?.nodeId === node.id,
        }"
        :style="nodeStyle(node)"
        @click="!suppressClick && emit('node-click', node, $event)"
        @dblclick="!readOnly && !busy && !placing && emit('node-dblclick', node)"
        @pointerdown="recordPress(node, $event)"
        @pointermove="moveNode(node, $event)"
        @pointerup="endDrag"
        @pointercancel="endDrag"
        @lostpointercapture="endDrag"
      >
        <NodeContent
          @register="handles => registry.set(node.id, handles)"
          @unregister="registry.delete(node.id)"
        >
          <component
            :is="customRenderer(node) ?? DefaultNode"
            :node="node"
            :data="node.data"
            :selected="selectedNodes.has(node.id)"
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
