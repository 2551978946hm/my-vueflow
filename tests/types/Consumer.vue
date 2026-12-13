<script setup lang="ts">
import { ref } from 'vue'
import ApprovalEdge from './ApprovalEdge.vue'
import ReviewNode from './ReviewNode.vue'
import { Background, MiniMap, Controls, Panel, MyVueFlow, type FlowNode, type FlowEdge, type MyVueFlowInstance } from 'my-vueflow'

const flow = ref<InstanceType<typeof MyVueFlow> | null>(null)
const nodes = ref<FlowNode[]>([{ id: 'a', x: 0, y: 0 }])
const edges = ref<FlowEdge[]>([])
const visible = ref(false)
const message = ref('')
function center(api: MyVueFlowInstance) {
  api.fitView({ padding: 20 })
}
</script>

<template>
  <MyVueFlow
    ref="flow"
    v-model:nodes="nodes"
    v-model:edges="edges"
    :node-types="{ review: ReviewNode }"
    :edge-types="{ approval: ApprovalEdge }"
    :node-bounds="{ x: 0, y: 0, width: 800, height: 600 }"
    :before-delete="async ({ nodes }) => nodes.length < 2"
    :before-connect="edge => edge.source !== edge.target"
    :before-drag="({ node }) => node.type !== 'fixed'"
    :before-select="({ edges }) => edges.length === 0"
    fit-view
    @node-click="(node, event) => message = node.id + event.clientX"
    @node-drag-stop="message = $event.node.id"
    @edge-click="message = $event.source"
    @connect-end="message = $event?.target ?? ''"
    @viewport-change="message = $event.zoom.toFixed(1)"
    @selection-change="message = $event.nodes.length.toString()"
  >
    <Background variant="lines" :gap="24" :size="1" color="#dcdfe6" />
    <MiniMap position="top-right" />
    <Panel position="right" v-model:visible="visible" content-class="details" :content-style="{ width: '180px' }">
      {{ message }}
      <template #toggle="{ visible: open, toggle, position }">
        <button :aria-expanded="open" @click="toggle">{{ position }}</button>
      </template>
    </Panel>
    <Controls position="bottom-left" />
    <template #toolbar="{ busy, zoom, fitView, deleteSelection, canDelete }">
      <button :disabled="busy" @click="fitView()">{{ zoom.toFixed(2) }}</button>
      <button :disabled="!canDelete" @click="deleteSelection()">删除</button>
    </template>
  </MyVueFlow>
  <button v-if="flow" @click="center(flow)">{{ message }}</button>
</template>
