<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import {
  Background, Controls, EdgeToolbar, MiniMap, MyVueFlow, NodeResizer, NodeToolbar,
  type FlowEdge, type FlowNode, type MyVueFlowInstance,
} from 'my-vueflow'

const flow = ref<MyVueFlowInstance>()
const nodes = ref<FlowNode[]>([
  { id: 'draft', x: 0, y: 48, label: '起草', type: 'start', targetPosition: null },
  { id: 'review', x: 228, y: 74, label: '审核', width: 114, height: 64, origin: [0.5, 0.5], selected: true },
  { id: 'done', x: 360, y: 48, label: '归档', type: 'end', sourcePosition: null },
])
const edges = ref<FlowEdge[]>([
  { id: 'submit', source: 'draft', target: 'review', animated: true, type: 'simplebezier' },
  { id: 'pass', source: 'review', target: 'done', type: 'smoothstep', label: '通过' },
])
const saved = shallowRef<ReturnType<MyVueFlowInstance['toObject']>>()
const grid = ref(false)
let sequence = 0

function drop(event: DragEvent) {
  const label = event.dataTransfer?.getData('application/x-mvf-node')
  const api = flow.value
  if (!api || !label) return
  const point = api.screenToFlowPosition({ x: event.clientX, y: event.clientY })
  api.addNode({ id: 'task-' + ++sequence, label, ...point, origin: [0.5, 0.5] })
}

function restore() {
  if (!saved.value || !flow.value?.setViewport(saved.value.viewport)) return
  nodes.value = saved.value.nodes.map(n => ({ ...n }))
  edges.value = saved.value.edges.map(e => ({ ...e }))
}
</script>

<template>
  <div class="workspace">
    <div class="actions">
      <label><input v-model="grid" type="checkbox" /> 网格吸附</label>
      <button @click="flow?.fitView({ duration: 350, padding: 50 })">居中</button>
      <button @click="saved = flow?.toObject()">保存快照</button>
      <button :disabled="!saved" @click="restore">恢复</button>
    </div>
    <div class="stage">
      <aside>
        <strong>拖入节点</strong>
        <div v-for="label in ['处理', '复核', '通知']" :key="label" draggable="true"
          @dragstart="$event.dataTransfer?.setData('application/x-mvf-node', label)">{{ label }}</div>
      </aside>
      <div class="board" @dragover.prevent @drop.prevent="drop">
        <MyVueFlow ref="flow" v-model:nodes="nodes" v-model:edges="edges" fit-view
          :fit-view-options="{ padding: 42 }" :min-zoom="0.2" :snap-to-grid="grid"
          selection-mode="partial" auto-pan-on-selection auto-pan-on-connect connect-on-click zoom-on-double-click>
          <Background :gap="16" />
          <Controls show-interactive />
          <MiniMap clickable pannable zoomable :width="104" :height="60" />
          <NodeResizer node-id="review" :min-width="80" :max-width="220" :min-height="40" :max-height="145" />
          <NodeToolbar node-id="review" :offset="14">
            <button @click="flow?.bringToFront('review')">置顶</button>
            <button @click="flow?.sendToBack('review')">置底</button>
          </NodeToolbar>
          <EdgeToolbar edge-id="submit" :position="0.5" :offset="26">
            <button @click="flow?.updateEdge('submit', { animated: !flow.getEdge('submit')?.animated })">切换动画</button>
          </EdgeToolbar>
          <template #edge-label="{ edge }">
            <button v-if="edge.label" @pointerdown.stop @click.stop="flow?.updateEdge(edge, { animated: !edge.animated })">{{ edge.label }}</button>
          </template>
        </MyVueFlow>
      </div>
    </div>
    <small>拖动审核节点的角点调整尺寸。点击输出端和输入端连线，点击空白处取消。按住 Shift 拖动可框选。</small>
  </div>
</template>

<style scoped>
.workspace { color: #475569; background: #fff; font-size: 13px; line-height: 1.5; }
.actions, .stage { display: flex; gap: 8px; padding: 10px; }
.actions { align-items: center; flex-wrap: wrap; border-bottom: 1px solid #e2e8f0; }
.actions label { margin-right: auto; }
aside { display: flex; flex-direction: column; gap: 10px; padding: 8px 2px; }
aside strong { font-size: 12px; white-space: nowrap; }
button, aside div { background: white; border: 1px solid #d4deeb; border-radius: 6px; padding: 4px 8px; color: #334155; text-align: center; cursor: pointer; white-space: nowrap; }
button:hover:enabled, aside div:hover { color: #2563eb; border-color: #60a5fa; }
button:disabled { opacity: .5; cursor: default; }
aside div { cursor: grab; background: #f8fafc; }
.board { flex: 1; min-width: 0; height: 350px; }
small { display: block; padding: 0 12px 12px; font-size: 12px; }
.workspace :deep(.mvf__edge-label:empty) { display: none; }
.workspace :deep(.mvf__edge-label) { border: none; padding: 0; }
@media (max-width: 540px) {
  .stage { flex-direction: column; }
  aside { flex-direction: row; align-items: center; flex-wrap: wrap; }
  .board { flex: none; }
}
</style>
