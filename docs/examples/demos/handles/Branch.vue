<script setup lang="ts">
import { Handle } from 'my-vueflow'
</script>

<template>
  <div class="mvf-card">
    审核
    <Handle id="in" type="target" position="left" />
    <Handle id="pass" type="source" position="top" />
    <Handle id="retry" type="source" position="bottom" />
  </div>
</template>

<style scoped>
.mvf-card { width: 128px; height: 64px; }
</style>
