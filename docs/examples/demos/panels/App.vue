<script setup lang="ts">
import { ref } from 'vue'
import { MyVueFlow, Background, Controls, MiniMap, Panel, type FlowNode, type FlowEdge } from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'a', type: 'start', x: 0, y: 0 },
  { id: 'b', type: 'end', x: 240, y: 0 },
])
const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
const sides = { top: '上', bottom: '下', left: '左', right: '右' }
const panels = ref({ top: true, bottom: false, left: false, right: false })
const grid = ref(true)
const map = ref(true)
const controls = ref(true)
</script>

<template>
  <label><input type="checkbox" v-model="grid" /> 网格</label>
  <label><input type="checkbox" v-model="map" /> 小地图</label>
  <label><input type="checkbox" v-model="controls" /> 控件</label>
  <label v-for="(label, side) in sides" :key="side">
    <input type="checkbox" v-model="panels[side]" /> {{ label }}面板
  </label>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view>
    <Background v-if="grid" variant="lines" />
    <MiniMap v-if="map" />
    <Controls v-if="controls" />
    <Panel
      position="top" v-model:visible="panels.top"
      content-class="flow-title" :content-style="{ padding: '8px 24px' }"
    >
      审批流程
      <template #toggle="{ visible, toggle }">
        <button class="title-toggle" type="button" :aria-expanded="visible" @click="toggle">
          {{ visible ? '收起标题' : '显示标题' }}
        </button>
      </template>
    </Panel>
    <Panel position="left" v-model:visible="panels.left">{{ nodes.length }} 个节点</Panel>
    <Panel position="right" v-model:visible="panels.right">{{ edges.length }} 条连线</Panel>
    <Panel position="bottom" v-model:visible="panels.bottom" :show-toggle="false">草稿</Panel>
  </MyVueFlow>
</template>

<style scoped>
:deep(.flow-title) {
  background: #eef2ff;
  color: #3730a3;
  font-weight: 600;
  border-radius: 0 0 10px 10px;
}
.title-toggle {
  border: 0;
  border-radius: 0 0 8px 8px;
  padding: 4px 12px;
  color: white;
  background: #5046ce;
  cursor: pointer;
}
</style>
