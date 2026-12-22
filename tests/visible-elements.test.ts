import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { h, nextTick, ref, shallowReactive } from 'vue'
import { Handle, MiniMap, MyVueFlow, type FlowEdge, type FlowNode, type FlowOptions, type MyVueFlowInstance } from 'my-vueflow'
import { routeProbeKey } from '../src/composables/routeProbe.ts'
import { browserMocks, element, renderer, tree } from './renderer.ts'

function mount(t: TestContext, initial: FlowNode[], edges: FlowEdge[], options: FlowOptions = {}) {
  type Target = ReturnType<typeof element>
  type Entry = { target: Target, contentRect: { width: number, height: number } }
  const observers = new Map<Target, (entries: Entry[]) => void>()
  browserMocks.ResizeObserver = class {
    callback: (entries: Entry[]) => void
    constructor(callback: (entries: Entry[]) => void) { this.callback = callback }
    observe(el: Target) { observers.set(el, this.callback) }
    unobserve(el: Target) { observers.delete(el) }
    disconnect() {}
  }
  const root = element('root')
  const props = shallowReactive<FlowOptions>({ onlyRenderVisibleElements: true, renderBuffer: 0, ...options })
  const nodes = ref(initial)
  const flow = ref<MyVueFlowInstance>()
  let routes = 0
  const app = renderer.createApp({
    render: () => h(MyVueFlow, {
      ...props, ref: flow, nodes: nodes.value, edges, 'onUpdate:nodes': value => { nodes.value = value },
    }, { default: () => h(MiniMap) }),
  })
  app.provide(routeProbeKey, () => routes++)
  app.mount(root)
  t.after(() => { app.unmount(); delete browserMocks.ResizeObserver })
  const canvas = tree(root).find(el => el.tag === 'section')!
  const all = (name: string) => tree(root).filter(el => el.props.class?.split(' ').includes(name))
  const ids = () => all('mvf__node').map(el => el.props['aria-label'])
  function resize(width: number, height: number, target = canvas) {
    observers.get(target)!([{ target, contentRect: { width, height } }])
  }
  return { props, nodes, api: flow.value!, all, ids, resize, routes: () => routes }
}

test('裁剪使用绝对矩形和屏幕缓冲区，保留完整小地图、选中状态和视图定位数据', async t => {
  const { props, api, all, ids, resize } = mount(t, [
    { id: 'a', x: -97, y: 0, selected: true },
    { id: 'parent', x: 500, y: 0 },
    { id: 'child', parentId: 'parent', x: -260, y: 45, origin: [0.5, 0.5] },
    { id: 'hidden', x: 20, y: 20, hidden: true },
    { id: 'near', x: 210, y: 0 },
  ], [])
  resize(200, 100)
  await nextTick()
  assert.deepEqual(ids(), ['a', 'child'])
  assert.equal(all('mvf-minimap__node').length, 4)
  assert.equal(api.toObject().nodes.length, 5)
  props.renderBuffer = 11
  await nextTick()
  assert.deepEqual(ids(), ['a', 'child', 'near'])
  api.setViewport({ x: -200, y: 0, zoom: 2 })
  await nextTick()
  assert.deepEqual(ids(), ['child'])
  resize(220, 100)
  await nextTick()
  assert.deepEqual(ids(), ['child', 'near'])
  api.resetView()
  await nextTick()
  assert.equal(all('mvf__node--selected').length, 1)
  props.onlyRenderVisibleElements = false
  await nextTick()
  assert.deepEqual(ids(), ['a', 'parent', 'child', 'near'])
  assert.equal(api.getNodesBounds()?.width, 695)
})

test('保留两端都在视口外的跨屏连线、弯入视口的曲线和自环，跳过远处边的路径计算', async t => {
  const { all, resize, api, routes } = mount(t, [
    { id: 'a', x: -250, y: 0 }, { id: 'b', x: 300, y: 0 },
    { id: 'c', x: 700, y: 0 }, { id: 'd', x: -110, y: 20 },
    { id: 'e', x: -110, y: 130, targetPosition: 'right' },
  ], [
    { source: 'a', target: 'b', type: 'straight', label: '跨屏' },
    { source: 'b', target: 'c', label: '远处' },
    { source: 'd', target: 'e', pathOptions: { curvature: 1 } },
    { source: 'd', target: 'd' },
  ])
  resize(200, 100)
  await nextTick()
  assert.equal(all('mvf__node').length, 0)
  assert.equal(all('mvf__edge').length, 3)
  assert.equal(all('mvf__edge-label').length, 1)
  assert.equal(routes(), 3)
  api.setViewport({ x: -2000 })
  await nextTick()
  assert.equal(all('mvf__edge').length, 0)
  assert.equal(all('mvf__edge-label').length, 0)
  assert.equal(api.toObject().edges.length, 4)
})

test('自定义节点移出视口后保留已测尺寸与命名端口，返回后重新测量', async t => {
  const nodeTypes = { custom: () => h(Handle, { id: 'out', type: 'source', position: 'bottom' }) }
  const { all, resize, api, ids } = mount(t, [
    { id: 'a', x: 0, y: 0, type: 'custom' }, { id: 'b', x: 1000, y: 0 },
  ], [{ source: 'a', sourceHandle: 'out', target: 'b' }], { nodeTypes })
  resize(300, 200)
  await nextTick()
  resize(200, 80, all('mvf__node')[0])
  await nextTick()
  api.setViewport({ x: -400 })
  await nextTick()
  assert.deepEqual(ids(), [])
  assert.equal(api.getNodesBounds(['a'])?.width, 200)
  assert.match(all('mvf__edge-path')[0].props.d, /^M 100 80 C/)
  api.resetView()
  await nextTick()
  resize(160, 60, all('mvf__node')[0])
  await nextTick()
  assert.match(all('mvf__edge-path')[0].props.d, /^M 80 60 C/)
})

test('拖出视口后保留指针目标，松手再卸载，重新进入时保持选中', async t => {
  const { all, ids, resize, api } = mount(t, [{ id: 'a', x: 10, y: 10 }], [], { autoPanOnNodeDrag: false })
  resize(200, 100)
  await nextTick()
  const target = all('mvf__node')[0]
  const pointer = { pointerId: 1, button: 0, isPrimary: true, currentTarget: target, target, clientX: 20, clientY: 20 }
  target.props.onPointerdown(pointer)
  target.props.onPointermove({ ...pointer, clientX: 420 })
  await nextTick()
  assert.equal(all('mvf__node')[0], target)
  target.props.onPointerup({ ...pointer, type: 'pointerup' })
  await nextTick()
  assert.deepEqual(ids(), [])
  api.setViewport({ x: -400 })
  await nextTick()
  assert.equal(all('mvf__node--selected').length, 1)
})

test('受控视口移走时保留连线和重连的指针目标，取消后解除保留', async t => {
  const { all, props, resize, ids } = mount(t, [
    { id: 'a', x: 0, y: 0 }, { id: 'b', x: 200, y: 0 },
  ], [{ id: 'ab', source: 'a', target: 'b' }], { viewport: { x: 0, y: 0, zoom: 1 } })
  resize(300, 200)
  await nextTick()
  for (const name of ['mvf__handle--source', 'mvf__reconnect']) {
    const target = all(name)[0]
    const event = { pointerId: 2, isPrimary: true, button: 0, clientX: 90, clientY: 25, currentTarget: target, stopPropagation() {} }
    target.props.onPointerdown(event)
    props.viewport = { x: -700, y: 0, zoom: 1 }
    await nextTick()
    assert.equal(all(name)[0], target)
    assert.equal(all('mvf__preview').length, 1)
    target.props.onPointercancel(event)
    await nextTick()
    assert.deepEqual(ids(), [])
    assert.equal(all('mvf__edge').length, 0)
    props.viewport = { x: 0, y: 0, zoom: 1 }
    await nextTick()
  }
})

test('视口未测量时跳过内置节点和边，适应视图与开关切换保留完整图', async t => {
  const { all, props, resize, ids, api, routes } = mount(t, [
    { id: 'a', x: 2000, y: 0 }, { id: 'b', x: 2200, y: 0 },
  ], [{ id: 'ab', source: 'a', target: 'b' }])
  await nextTick()
  assert.deepEqual(ids(), [])
  assert.equal(routes(), 0)
  resize(400, 200)
  await nextTick()
  assert.deepEqual(ids(), [])
  assert.equal(api.getConnections({ nodeId: 'a' }).length, 1)
  assert.equal(api.fitView(), true)
  await nextTick()
  assert.deepEqual(ids(), ['a', 'b'])
  assert.equal(all('mvf__edge').length, 1)
  api.resetView()
  await nextTick()
  assert.equal(all('mvf__edge').length, 0)
  props.onlyRenderVisibleElements = false
  await nextTick()
  assert.equal(all('mvf__edge').length, 1)
})

test('首屏外的自定义节点注册命名端口后退出，删除再复用 ID 不继承旧端口', async t => {
  const nodeTypes = { custom: () => h(Handle, { id: 'out', type: 'source', position: 'top' }) }
  const { all, nodes, resize, ids } = mount(t, [
    { id: 'a', x: -300, y: 30, width: 100, height: 50, type: 'custom' }, { id: 'b', x: 350, y: 0 },
  ], [{ source: 'a', sourceHandle: 'out', target: 'b' }], { nodeTypes })
  resize(200, 100)
  await nextTick()
  assert.deepEqual(ids(), [])
  assert.match(all('mvf__edge-path')[0].props.d, /^M -250 30 C/)
  nodes.value.shift()
  await nextTick()
  assert.equal(all('mvf__edge').length, 0)
  nodes.value.push({ id: 'a', x: -300, y: 30 })
  await nextTick()
  assert.equal(all('mvf__edge').length, 0)
})
