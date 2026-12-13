<script setup lang="ts">
import { computed } from 'vue'
import { BaseEdge, type EdgeProps } from 'my-vueflow'

const props = defineProps<EdgeProps<{ lift: number }>>()
const arch = computed(() => {
  const { source, target, data } = props
  const x = (source.x + target.x) / 2
  const y = (source.y + target.y) / 2
  const lift = data?.lift ?? 0
  // * 二次贝塞尔曲线中点的偏移量是控制点偏移量的一半。
  return {
    path: `M ${source.x} ${source.y} Q ${x} ${y - lift * 2} ${target.x} ${target.y}`,
    x, y: y - lift,
  }
})
</script>

<template>
  <g :color="selected ? '#ea580c' : '#7060ed'" stroke="currentColor">
    <BaseEdge
      :path="arch.path" :label="edge.label"
      :label-x="arch.x" :label-y="arch.y"
      :stroke-dasharray="selected ? undefined : '7 5'"
    />
  </g>
</template>
