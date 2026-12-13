import assert from 'node:assert/strict'
import test from 'node:test'
import { h, nextTick, ref } from 'vue'
import { MiniMap, MyVueFlow, type FlowNode, type MyVueFlowInstance } from 'my-vueflow'
import { browserMocks, element, renderer, tree } from './renderer.ts'

test('custom node sizes drive initial fit, ports, edges, minimap and selection without changing node data', async t => {
  type Target = ReturnType<typeof element>
  type Entry = { target: Target; contentRect: { width: number; height: number } }
  const observed = new Map<Target, (entries: Entry[]) => void>()
  browserMocks.ResizeObserver = class {
    callback: (entries: Entry[]) => void
    constructor(callback: (entries: Entry[]) => void) { this.callback = callback }
    observe(target: Target) { observed.set(target, this.callback) }
    unobserve(target: Target) { observed.delete(target) }
    disconnect() {
      for (const [el, callback] of observed) if (callback === this.callback) observed.delete(el)
    }
  }
  const nodes = ref<FlowNode[]>([])
  const flow = ref<MyVueFlowInstance>()
  const root = element('root')
  const app = renderer.createApp({
    render: () => h(MyVueFlow, {
      ref: flow, nodes: nodes.value, fitView: true, nodeTypes: { custom: () => h('div') },
      edges: [{ source: 'a', target: 'b' }],
    }, { default: () => h(MiniMap) }),
  })
  app.mount(root)
  t.after(() => { app.unmount(); delete browserMocks.ResizeObserver })
  const find = (name: string) => tree(root).find(el => el.props.class === name)!
  const canvas = tree(root).find(el => el.tag === 'section')!
  function resize(target: Target, width: number, height: number) {
    observed.get(target)!([{ target, contentRect: { width, height } }])
  }
  resize(canvas, 600, 300)
  nodes.value = [{ id: 'a', type: 'custom', x: 0, y: 0 }, { id: 'b', x: 300, y: 0 }]
  await nextTick()
  const custom = find('mvf__node')
  resize(custom, 200, 120)
  await nextTick()
  assert.deepEqual(flow.value!.getViewport(), { x: 101, y: 90, zoom: 1 })
  assert.match(find('mvf__edge-path').props.d, /^M 200 60 C /)
  assert.equal(find('mvf-minimap__node').props.width, 200)
  flow.value!.zoomTo(2)
  const view = flow.value!.getViewport()
  resize(custom, 160.5, 80)
  await nextTick()
  assert.match(find('mvf__edge-path').props.d, /^M 160.5 40 C /)
  assert.equal(find('mvf-minimap__node').props.height, 80)
  assert.deepEqual(flow.value!.getViewport(), view)
  assert.deepEqual(nodes.value[0], { id: 'a', type: 'custom', x: 0, y: 0 })
  flow.value!.resetView()
  const pointer = { button: 0, isPrimary: true, currentTarget: canvas, target: canvas, pointerId: 1, shiftKey: true }
  for (const width of [150, 161]) {
    canvas.props.onPointerdown({ ...pointer, clientX: 0, clientY: 0 })
    canvas.props.onPointerup({ ...pointer, type: 'pointerup', clientX: width, clientY: 80 })
    await nextTick()
    assert.equal(custom.props.class?.includes('mvf__node--selected'), width === 161)
  }
  const notify = observed.get(custom)!
  nodes.value[0].type = 'start'
  await nextTick()
  assert.ok(!observed.has(custom))
  notify([{ target: custom, contentRect: { width: 400, height: 100 } }])
  await nextTick()
  assert.match(find('mvf__edge-path').props.d, /^M 98 26 C /)
})
