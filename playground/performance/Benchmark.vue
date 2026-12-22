<script setup lang="ts">
import { computed, onMounted, reactive } from 'vue'
import { ElButton, ElInputNumber, ElSegmented, ElSwitch } from 'element-plus'
import 'element-plus/es/components/input-number/style/css'
import 'element-plus/es/components/segmented/style/css'
import { Background, MyVueFlow } from 'my-vueflow'
import 'my-vueflow/style.css'
import { actions, initialView, maxEdges, scales, type Scale } from './benchmark'
import { useBenchmark, type Settings } from './useBenchmark'

defineOptions({ inheritAttrs: false })
const config = reactive<Settings>({ count: 100, edgeCount: 140, seed: 42, straight: false, noArrow: false, cull: false })
const {
  canvas, flow, nodes, edges, settings, loading, running, generate, play, stop,
  first, rendered, renderedEdges, dom, visible, zoom, live, trend, history, size,
} = useBenchmark()

const busy = computed(() => loading.value || !!running.value)
const options = computed(() => ({
  type: settings.value?.straight ? 'straight' : 'bezier',
  markerEnd: settings.value?.noArrow ? null : undefined,
}))
const variants = (s: Settings) => [s.straight ? '直线' : '曲线', s.noArrow ? '无箭头' : '有箭头', s.cull ? '裁剪' : '全量'].join(' · ')
const environment = navigator.userAgent
const peak = computed(() => Math.max(60, ...trend.value))
const points = computed(() => trend.value.map((fps, i) =>
  (40 - trend.value.length + i) * 6 + ',' + (60 - fps / peak.value * 55)).join(' '))

function changeCount(value: Scale) {
  config.edgeCount = Math.min(maxEdges(value), Math.round(config.edgeCount * value / config.count))
  config.count = value
}
onMounted(() => generate({ ...config }))
</script>

<template>
  <section class="benchmark">
    <div class="setup">
      <div class="fields">
        <label>节点数量
          <ElSegmented :model-value="config.count" :options="[...scales]" :disabled="busy"
            aria-label="节点数量" @change="changeCount" />
        </label>
        <label>连线数量
          <ElInputNumber :model-value="config.edgeCount" @update:model-value="config.edgeCount = $event ?? 0" :min="0" :max="maxEdges(config.count)" :precision="0"
            :value-on-clear="0" :step="10" controls-position="right" :disabled="busy" aria-label="连线数量" />
        </label>
        <label>随机种子
          <ElInputNumber :model-value="config.seed" @update:model-value="config.seed = $event ?? 42" :min="0" :max="999999" :precision="0"
            :value-on-clear="42" controls-position="right" :disabled="busy" aria-label="随机种子" />
        </label>
        <ElButton type="primary" :loading="loading" :disabled="!!running" @click="generate({ ...config })">生成数据</ElButton>
      </div>
      <div class="toggles">
        <ElSwitch :model-value="config.cull" @update:model-value="config.cull = !!$event" active-text="可视区域渲染" :disabled="busy" />
        <ElSwitch :model-value="config.straight" @update:model-value="config.straight = !!$event" active-text="简化为直线" :disabled="busy" />
        <ElSwitch :model-value="config.noArrow" @update:model-value="config.noArrow = !!$event" active-text="省略箭头" :disabled="busy" />
        <span>{{ config.count === 10000 ? '万级数据可能暂时阻塞页面，建议从小图开始。' : '修改配置后点击生成数据生效' }}</span>
      </div>
    </div>
    <div class="stage">
      <div class="toolbar">
        <strong>回放 · 4 秒</strong>
        <ElButton v-for="action in actions" :key="action" :disabled="busy" @click="play(action)">
          {{ action }}
        </ElButton>
        <ElButton v-if="running" type="danger" plain @click="stop">停止</ElButton>
        <ElButton v-else text :disabled="loading" @click="flow?.fitView()">查看全图</ElButton>
        <span>{{ zoom }}%</span>
      </div>
      <div ref="canvas" class="canvas" :inert="busy">
        <MyVueFlow v-if="settings" ref="flow" v-model:nodes="nodes" v-model:edges="edges"
          :only-render-visible-elements="settings.cull"
          :default-viewport="initialView" :min-zoom="0.01" :default-edge-options="options"
          :nodes-connectable="false" :edges-reconnectable="false" :elements-selectable="false"
          :auto-pan-on-node-drag="false">
          <Background :gap="20" />
        </MyVueFlow>
      </div>
      <div class="status" role="status">
        <span v-if="loading">正在生成并渲染画布…</span>
        <template v-else-if="settings">
          <strong>{{ running ? running + '回放中' : '当前画布' }}</strong>
          {{ settings.count }} 节点 · {{ settings.edgeCount }} 条边 · 种子 {{ settings.seed }} · {{ variants(settings) }}
        </template>
      </div>
    </div>
    <aside class="monitor" aria-label="实时性能监控">
      <div class="heading"><strong>实时性能</strong><span>{{ loading ? '准备中' : '实时采样' }}</span></div>
      <div class="numbers">
        <div>帧率 FPS<b>{{ live?.fps.toFixed(1) ?? '—' }}</b></div>
        <div>帧间隔 P95<b>{{ live?.p95.toFixed(1) ?? '—' }} <small>ms</small></b></div>
      </div>
      <svg class="plot" viewBox="0 0 234 64" preserveAspectRatio="none" role="img" aria-label="最近 40 次帧率采样">
        <path d="M0 5H234 M0 32.5H234 M0 60H234" stroke="var(--line)" stroke-dasharray="3 3" />
        <polygon v-if="trend.length" :points="(40 - trend.length) * 6 + ',60 ' + points + ' 234,60'" fill="var(--site-hover)" />
        <polyline :points="points" fill="none" stroke="var(--accent)" stroke-width="2" />
      </svg>
      <dl>
        <dt>首屏耗时</dt><dd>{{ first ? Math.round(first) + ' ms' : '—' }}</dd>
        <dt>每帧路径重算均值</dt><dd>{{ live?.routes.toFixed(1) ?? '—' }}</dd>
        <dt>单帧重算峰值</dt><dd>{{ live?.maxRoutes.toLocaleString() ?? '—' }}</dd>
        <dt>画布 DOM 元素</dt><dd>{{ dom.toLocaleString() }}</dd>
        <dt>可见 / 已渲染节点</dt><dd>{{ visible }} / {{ rendered }}</dd>
        <dt>已渲染 / 总连线</dt><dd>{{ renderedEdges }} / {{ settings?.edgeCount ?? 0 }}</dd>
        <dt>画布尺寸</dt><dd>{{ size || '—' }}</dd>
      </dl>
      <details>
        <summary>指标说明与运行环境</summary>
        <p>每约 0.5 秒汇总一次动画帧间隔。P95 表示 95% 的帧间隔不超过该值。路径重算统计每帧调用路径计算函数的次数。</p>
        <p>首屏计时从生成数据到挂载后第二次动画帧回调，近似反映首次显示耗时。DOM 统计画布内的元素，可见节点包含部分进入视口的节点。</p>
        <p>开启可视区域渲染后，画布四周额外保留 100 px 的缓冲区。已渲染节点包含缓冲区内的节点。修改开关后点击生成数据生效。</p>
        <p>回放会复原初始位置。拖拽派发指针事件，平移和缩放调用视口方法。切到后台会终止回放。</p>
        <p>内置节点 98 × 52 px<br>{{ environment }}</p>
      </details>
      <div class="heading"><strong>回放记录</strong><span>最近 5 次</span></div>
      <p v-if="!history.length">选择拖拽、平移或缩放，完成后在这里对比整轮数据。</p>
      <article v-for="(row, i) in history" :key="i">
        <strong>{{ row.action }} · {{ row.fps.toFixed(1) }} FPS · P95 {{ row.p95.toFixed(1) }} ms</strong>
        <p>{{ row.count }} 节点 · {{ row.edgeCount }} 条边 · 种子 {{ row.seed }}<br>
          {{ variants(row) }} · {{ row.size }}<br>
          首屏 {{ Math.round(row.first) }} ms · DOM {{ row.dom }}<br>
          重算均值 {{ row.routes.toFixed(1) }} · 峰值 {{ row.maxRoutes }}</p>
      </article>
    </aside>
  </section>
</template>

<style scoped>
.benchmark {
  flex: 1; min-width: 0; overflow: auto; display: grid;
  grid-template-columns: minmax(0, 1fr) 278px; grid-template-rows: auto minmax(380px, 1fr);
  font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums;
}
strong, b, dd { color: var(--ink); }
.setup { grid-column: 1 / -1; padding: 14px 20px 6px; border-bottom: 1px solid var(--line); }
.fields, .toggles, .toolbar, .status, .heading { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.fields { gap: 12px; align-items: end; }
.fields label { display: grid; gap: 6px; }
.el-input-number { width: 124px; }
.el-segmented { --el-segmented-item-selected-bg-color: var(--site-active); --el-segmented-item-selected-color: var(--accent); }
.toggles { gap: 16px; margin-top: 4px; font-size: 12px; }
.stage { display: grid; grid-template-rows: auto 1fr auto; min-height: 0; }
.canvas { min-height: 0; background: var(--soft); }
.canvas :deep(.mvf) { border: 0; border-radius: 0; }
.toolbar, .status { padding: 10px 18px; }
.toolbar { border-bottom: 1px solid var(--line); }
.toolbar span { margin-left: auto; }
.status { border-top: 1px solid var(--line); font-size: 12px; }
.monitor { border-left: 1px solid var(--line); padding: 18px; overflow: auto; scrollbar-width: thin; }
.heading { justify-content: space-between; font-size: 12px; }
.heading strong { font-size: 15px; }
.heading:first-child span { color: var(--accent); }
.numbers { display: grid; grid-template-columns: 1fr 1fr; margin: 20px 0 6px; }
b { display: block; font-size: 24px; margin-top: 4px; }
b small { font-size: 12px; }
.plot { width: 100%; height: 72px; }
dl { display: grid; grid-template-columns: 1fr auto; gap: 12px; margin: 14px 0; }
dd { margin: 0; text-align: right; font-weight: 600; }
details { border-block: 1px solid var(--line); margin: 18px 0; padding: 12px 0; }
summary { cursor: pointer; }
p { font-size: 12px; line-height: 1.7; overflow-wrap: anywhere; }
article { padding-top: 14px; border-bottom: 1px solid var(--line); }
article p { margin: 5px 0 12px; }
@media (max-width: 960px) {
  .benchmark { display: block; }
  .stage { height: 52vh; min-height: 420px; }
  .monitor { border: 0; border-top: 1px solid var(--line); }
  .toolbar, .setup, .status { padding-inline: 12px; }
  .toolbar .el-button { padding: 6px; }
  .toggles { gap: 4px 14px; }
}
</style>
