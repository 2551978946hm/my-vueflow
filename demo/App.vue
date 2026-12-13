<script setup lang="ts">
import ApprovalEdge from './ApprovalEdge.vue'
import ReviewNode from './ReviewNode.vue'
import TaskNode from './TaskNode.vue'
import { nextTick, ref } from 'vue'
import { MyVueFlow, Background, MiniMap, Controls, Panel } from '../src'
import { ElButton, ElCard, ElDescriptions, ElDescriptionsItem, ElMessageBox, ElSwitch, ElText } from 'element-plus'

import type { FlowNode, FlowEdge, NodeDrag, NodePress, Point, FlowSelection, MyVueFlowInstance } from '../src'

const flow = ref<MyVueFlowInstance | null>(null)
const edgeTypes = { approval: ApprovalEdge }
const nodeTypes = { review: ReviewNode, task: TaskNode }
const labels = { start: '开始', review: '审核', task: '任务', end: '结束' }
const nodes = ref<FlowNode[]>([
  { id: 'start', type: 'start', label: '开始', x: 32, y: 40 },
  { id: 'review', type: 'review', label: '审核', data: { owner: '负责人' }, x: 200, y: 132 },
  { id: 'end', type: 'end', label: '结束', x: 368, y: 40 },
])
const edges = ref<FlowEdge[]>([
  { source: 'start', target: 'review', targetHandle: 'in', label: '提交' },
  { source: 'review', sourceHandle: 'pass', target: 'end', type: 'approval', label: '通过', data: { color: '#059669' } },
])
const press = ref<NodePress | null>(null)
const lastEvent = ref('—')
const selection = ref<FlowSelection>({ nodes: [], edges: [] })

function describeEdge(edge: FlowEdge) {
  return [edge.source, edge.sourceHandle].filter(Boolean).join('.') + ' → ' +
    [edge.target, edge.targetHandle].filter(Boolean).join('.')
}

function reportDrag({ node, nodes }: NodeDrag) {
  lastEvent.value = `拖动结束 · ${node.id} (${Math.round(node.x)}, ${Math.round(node.y)}) · 共 ${nodes.length} 个节点`
}

function reportCanvas({ x, y }: Point) {
  lastEvent.value = `点击画布 · (${Math.round(x)}, ${Math.round(y)})`
}
const zoomAtPointer = ref(true)
const panels = ref({ top: true, left: false, right: false, bottom: false })
const freeDrag = ref(true)
const readOnly = ref(false)
const confirmDeletion = ref(false)
const nodesDraggable = ref(true)
const nodesConnectable = ref(true)
const elementsSelectable = ref(true)
const placingType = ref<keyof typeof labels | null>(null)
let nextId = 1

async function beforeDelete({ nodes, edges }: FlowSelection) {
  try {
    await ElMessageBox.confirm(
      `确认删除 ${nodes.length} 个节点和 ${edges.length} 条连线？`,
      '删除选中项',
      { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' },
    )
    return true
  } catch {
    return false
  }
}

async function addNode(position: Point) {
  const type = placingType.value
  if (!type) return
  placingType.value = null
  await nextTick()
  const added = await flow.value?.addNode({
    id: `${type}-${nextId++}`, type, label: labels[type], ...position,
    ...(type === 'review' && { data: { owner: '负责人' } }),
  })
  if (added) lastEvent.value = `添加节点 · ${labels[type]}`
}

async function editLabel(item: FlowNode | FlowEdge) {
  const isEdge = 'source' in item
  try {
    const { value } = await ElMessageBox.prompt(isEdge ? '清空文字并保存即可移除标签' : '节点名称', isEdge ? '编辑连线标签' : '重命名节点', {
      inputValue: item.label ?? '',
      inputValidator: value => isEdge || Boolean(value?.trim()) || '请输入节点名称',
      confirmButtonText: '保存',
      cancelButtonText: '取消',
    })
    const label = value?.trim()
    if (isEdge) await flow.value?.updateEdge(item, { label: label || '' })
    else await flow.value?.updateNode(item.id, { label })
  } catch (action) {
    if (action !== 'cancel' && action !== 'close') throw action
  }
}

</script>

<template>
  <main>
    <h1>my-vueflow</h1>
    <ElCard shadow="never">
      <MyVueFlow
        ref="flow"
        v-model:nodes="nodes"
        v-model:edges="edges"
        :node-types="nodeTypes"
        :edge-types="edgeTypes"
        :read-only="readOnly"
        :before-delete="confirmDeletion ? beforeDelete : undefined"
        :nodes-draggable="nodesDraggable"
        :nodes-connectable="nodesConnectable"
        :elements-selectable="elementsSelectable"
        :node-bounds="freeDrag ? 'unbounded' : 'viewport'"
        :min-zoom="0.1"
        :max-zoom="2"
        fit-view
        :fit-view-options="{ padding: 40, maxZoom: 1 }"
        :placing-node="!!placingType"
        :zoom-at-pointer="zoomAtPointer"
        @place="addNode"
        @node-press="press = $event"
        @node-click="lastEvent = '点击节点 · ' + $event.id"
        @node-drag-stop="reportDrag"
        @edge-click="lastEvent = '点击连线 · ' + describeEdge($event)"
        @connect="lastEvent = '连接完成 · ' + describeEdge($event)"
        @canvas-click="reportCanvas"
        @selection-change="selection = $event"
        @delete="lastEvent = '删除了 ' + $event.nodes.length + ' 个节点和 ' + $event.edges.length + ' 条连线'"
        @update:nodes="items => { if (!items.some(item => item.id === press?.nodeId)) press = null }"
        @node-dblclick="editLabel($event)"
        @edge-dblclick="editLabel($event)"
      >
        <Background variant="dots" :gap="16" :size="1" color="#dcdfe6" />
        <MiniMap position="bottom-right" />
        <Controls position="bottom-left" />
        <Panel position="top" v-model:visible="panels.top">
          {{ nodes.length }} 个节点 · {{ edges.length }} 条连线
        </Panel>
        <Panel
          position="left" v-model:visible="panels.left"
          content-class="node-list" :content-style="{ width: '148px' }"
        >
          <strong>节点列表 · {{ nodes.length }}</strong>
          <div v-for="node in nodes" :key="node.id">{{ node.label || node.id }}</div>
          <template #toggle="{ visible, toggle }">
            <button class="list-toggle" type="button" :aria-expanded="visible" @click="toggle">
              {{ visible ? '收起' : '节点' }}
            </button>
          </template>
        </Panel>
        <Panel position="right" v-model:visible="panels.right">
          <strong>当前选择</strong>
          <div>{{ selection.nodes.length }} 个节点</div>
          <div>{{ selection.edges.length }} 条连线</div>
        </Panel>
        <Panel position="bottom" v-model:visible="panels.bottom">
          最近操作 · {{ lastEvent }}
        </Panel>
        <template #toolbar="{ busy, canDelete, deleteSelection }">
          <div class="toolbar">
            <div class="controls">
              <ElSwitch :model-value="readOnly" @update:model-value="readOnly = Boolean($event)" active-text="只读" aria-label="只读" @change="placingType = null" />
              <ElSwitch :model-value="confirmDeletion" @update:model-value="confirmDeletion = Boolean($event)" :disabled="readOnly || busy" active-text="删除前确认" aria-label="删除前确认" />
              <ElSwitch :model-value="nodesDraggable" @update:model-value="nodesDraggable = Boolean($event)" :disabled="readOnly" active-text="拖动节点" aria-label="拖动节点" />
              <ElSwitch :model-value="nodesConnectable" @update:model-value="nodesConnectable = Boolean($event)" :disabled="readOnly" active-text="创建连线" aria-label="创建连线" />
              <ElSwitch :model-value="elementsSelectable" @update:model-value="elementsSelectable = Boolean($event)" active-text="选择" aria-label="选择" />
            </div>
            <div class="controls">
              <ElButton
                v-for="(label, type) in labels"
                :key="type"
                :disabled="busy || readOnly"
                :aria-pressed="placingType === type"
                :type="placingType === type ? 'primary' : 'default'"
                @click="placingType = placingType === type ? null : type"
              >
                {{ placingType === type ? '取消添加' : '+' + label }}
              </ElButton>
              <ElButton type="danger" plain :disabled="!canDelete" @click="deleteSelection">
                删除选中项
              </ElButton>
              <ElSwitch :model-value="freeDrag" @update:model-value="freeDrag = Boolean($event)" :disabled="busy || readOnly || !nodesDraggable" active-text="允许拖出视口" aria-label="允许拖出视口" />
              <ElSwitch :model-value="zoomAtPointer" @update:model-value="zoomAtPointer = Boolean($event)" active-text="以鼠标位置为中心缩放" aria-label="以鼠标位置为中心缩放" />
            </div>
          </div>
        </template>
      </MyVueFlow>
      <p class="hint">
        <ElText type="info">
          <template v-if="placingType">点击画布空白处放置「{{ labels[placingType] }}」节点。</template>
          <template v-else>
            滚轮缩放，拖动空白处平移。
            <template v-if="elementsSelectable">Shift 拖动框选，⌘ / Ctrl 点选可增减选中项。</template>
            <template v-if="readOnly">只读模式下无法编辑流程。</template>
            <template v-else>
              <template v-if="nodesConnectable">从实心输出点拖到另一节点的空心输入点可创建连线。</template>
              <template v-if="elementsSelectable">Delete 或 Backspace 删除选中项。</template>
              双击节点改名，双击连线或标签编辑文字。
            </template>
          </template>
        </ElText>
      </p>
    </ElCard>
    <ElCard shadow="never">
      <ElDescriptions title="画布交互" :column="1" border>
        <ElDescriptionsItem label="最近操作">{{ lastEvent }}</ElDescriptionsItem>
        <ElDescriptionsItem label="当前选择">{{ selection.nodes.length }} 个节点，{{ selection.edges.length }} 条连线</ElDescriptionsItem>
        <ElDescriptionsItem label="最近按下的节点 ID">{{ press?.nodeId ?? '—' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="指针起点（视口）">{{ press ? [press.pointerStart.x, press.pointerStart.y].join(', ') : '—' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="节点起点（画布）">{{ press ? [press.nodeStart.x, press.nodeStart.y].join(', ') : '—' }}</ElDescriptionsItem>
      </ElDescriptions>
    </ElCard>
  </main>
</template>
