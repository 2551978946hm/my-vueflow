<script setup lang="ts">
import { computed } from 'vue'
import { positionProp, panelPosition, useFlowContext } from './flowContext.js'

defineProps({ position: positionProp('bottom-right') })
const { nodes, nodeSize, selectedNodes, visibleArea } = useFlowContext()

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
  const padding = Math.max(right - left, bottom - top) * 0.05
  return [left - padding, top - padding, right - left + 2 * padding, bottom - top + 2 * padding].join(' ')
})
</script>

<template>
  <svg class="mvf-minimap" :style="panelPosition(position)" :viewBox="mapViewBox" role="img" aria-label="小地图：节点位置和当前视野">
    <rect v-for="node in nodes" :key="node.id" :x="node.x" :y="node.y"
      :width="nodeSize(node.id).width" :height="nodeSize(node.id).height" rx="4" class="mvf-minimap__node"
      :class="{ 'mvf-minimap__node--selected': selectedNodes.has(node.id) }" />
    <rect class="mvf-minimap__viewport" v-bind="visibleArea" />
  </svg>
</template>
