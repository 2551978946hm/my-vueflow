import assert from 'node:assert/strict'
import test from 'node:test'
import { h, nextTick, ref } from 'vue'
import { MyVueFlow } from 'my-vueflow'
import { generateGraph, maxEdges, scales, summarize, visibleCount } from '../playground/performance/benchmark.ts'
import { routeProbeKey } from '../src/composables/routeProbe.ts'
import { browserMocks, element, renderer } from './renderer.ts'

test('相同种子可重放，修改连线数量保留原有节点和连线', () => {
  const graph = generateGraph(100, 140, 0)
  assert.deepEqual(generateGraph(100, 140, 0), graph)
  assert.notDeepEqual(generateGraph(100, 140, 1).nodes, graph.nodes)
  assert.deepEqual(generateGraph(100, 0, 0), { nodes: graph.nodes, edges: [] })
  assert.deepEqual(generateGraph(100, 200, 0).edges.slice(0, 140), graph.edges)
  for (const invalid of [-1, 1.1, 401]) assert.throws(() => generateGraph(100, invalid, 42), RangeError)
})

test('三档满载图均生成指定数量的唯一有效连线', () => {
  for (const count of scales) {
    const { nodes, edges } = generateGraph(count, maxEdges(count), 42)
    const ids = new Set(nodes.map(n => n.id))
    assert.equal(ids.size, count)
    assert.equal(edges.length, maxEdges(count))
    assert.equal(new Set(edges.map(e => e.id)).size, edges.length)
    assert.equal(new Set(edges.map(e => e.source + '-' + e.target)).size, edges.length)
    assert.ok(edges.every(e => e.source !== e.target && ids.has(e.source) && ids.has(e.target)))
  }
})

test('可见数量按缩放平移后的交集计算，仅接触视口边界时排除', () => {
  const nodes = [-10, 0, 10, 20].map(x => ({ x, y: 5, id: String(x), width: 10, height: 10 }))
  assert.equal(visibleCount(nodes, { x: 0, y: 0, zoom: 2 }, 40, 20), 2)
  assert.equal(visibleCount(nodes, { x: 1, y: -29, zoom: 2 }, 40, 20), 3)
  assert.equal(visibleCount(nodes, { x: 1, y: -30, zoom: 2 }, 40, 20), 0)
})

test('使用总帧数和实际时长计算 FPS，P95 取最近秩，计入没有路径更新的帧', () => {
  assert.equal(summarize([]), null)
  const samples = Array.from({ length: 20 }, (_, i) => ({ ms: i + 1, routes: i === 0 ? 100 : 0 }))
  assert.deepEqual(summarize(samples.reverse()), { fps: 20000 / 210, p95: 19, routes: 5, maxRoutes: 100 })
})

test('路径计数按画布隔离，只记录已解析且实际参与布局的边', async t => {
  browserMocks.ResizeObserver = class { observe() {} disconnect() {} }
  const nodes = ref([{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 120, y: 0 }])
  const edges = [
    { id: 'ab', source: 'a', target: 'b' },
    { id: 'ba', source: 'b', target: 'a', hidden: true },
    { id: 'ac', source: 'a', target: 'c' },
  ]
  let calls = 0
  const component = { render: () => h(MyVueFlow, { nodes: nodes.value, edges }) }
  const measured = renderer.createApp(component)
  const plain = renderer.createApp(component)
  measured.provide(routeProbeKey, () => calls++)
  measured.mount(element('root'))
  plain.mount(element('root'))
  t.after(() => { measured.unmount(); plain.unmount(); delete browserMocks.ResizeObserver })
  await nextTick()
  calls = 0
  nodes.value[0].x++
  await nextTick()
  assert.equal(calls, 1)
})
