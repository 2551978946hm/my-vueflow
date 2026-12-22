import type { FlowEdge } from 'my-vueflow'
import test from 'node:test'
import assert from 'node:assert/strict'
import { h, nextTick, ref } from 'vue'
import { browserMocks, element, renderer, tree } from './renderer.ts'
import { Handle, MyVueFlow } from 'my-vueflow'
import { edgeGeometry, layoutHandles } from '../src/core/geometry.ts'

test('ports distribute across all four sides', () => {
  const ports = layoutHandles((['top', 'bottom', 'left', 'right', 'bottom'] as const).map(position => ({ position, type: 'target' })))
  assert.deepEqual(ports.map(p => [Math.round(p.x), p.y]), [[49, 0], [33, 52], [0, 26], [98, 26], [65, 52]])
})

test('rounded arrow tips touch the outer handle ring on all four sides', () => {
  const ports = layoutHandles((['top', 'right', 'bottom', 'left'] as const).map(position => ({ position, type: 'target' })))
  const source = { x: 300, y: 160, dx: 1, dy: 0 }
  for (const port of ports) {
    for (const [selected, strokeWidth] of [[false, 2], [true, 2.5]] as const) {
      const [x, y] = edgeGeometry(source, port, selected).path.split(' L ').at(-2)!.split(' ').map(Number)
      const distance = Math.hypot(x - port.x, y - port.y)
      assert.equal(distance - strokeWidth / 2, 7)
    }
  }
})

test('custom and legacy edges use the correct ports', async t => {
  browserMocks.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  t.after(() => {
    delete browserMocks.ResizeObserver
    delete browserMocks.document
  })
  const root = element('root')
  const extra = ref(true)
  const connections: FlowEdge[] = []
  const ended: (FlowEdge | null)[] = []
  const started: (Pick<FlowEdge, 'source' | 'sourceHandle'> | Pick<FlowEdge, 'target' | 'targetHandle'>)[] = []
  const nodeTypes = {
    custom: () => h('div', [
      h(Handle, { id: 'in', type: 'target', position: 'left' }),
      h(Handle, { id: 'second', type: 'target', position: 'left' }),
      h(Handle, { id: 'out', type: 'source', position: 'top' }),
      extra.value && h(Handle, { id: 'other', type: 'source', position: 'bottom' }),
    ]),
  }
  const nodes = [{ id: 'a', type: 'custom', x: 0, y: 0 }, { id: 'b', x: 200, y: 10 }]
  const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
  const app = renderer.createApp({ render: () => h(MyVueFlow, {
    onConnectStart: data => started.push(data),
    onConnect: edge => connections.push(edge),
    onConnectEnd: edge => ended.push(edge),
    nodes, nodeTypes, edges: edges.value, 'onUpdate:edges': value => { edges.value = value },
  }) })
  app.mount(root)
  await nextTick()
  const paths = () => tree(root).filter(el => el.props.class === 'mvf__edge-hit').map(el => el.props.d)
  assert.match(paths()[0], /^M 49 0 C 49 -.*186 36 L 192 36 M 186 32 L 192 36 L 186 40$/)
  const visiblePaths = () => tree(root).filter(el => el.props.class === 'mvf__edge-path').map(el => el.props.d)
  assert.deepEqual(visiblePaths(), paths())
  const canvas = tree(root).find(el => el.tag === 'section')!
  const connect = (id: string | undefined, target: string, handle?: string) => {
    const port = tree(root).find(el => el.props.class === 'mvf__handle mvf__handle--source' && el.props['data-mvf-handle'] === id)!
    const event = { button: 0, isPrimary: true, pointerId: 1, clientX: 1, clientY: 1, currentTarget: port, stopPropagation() {} }
    browserMocks.document = { elementFromPoint: () => ({ closest: () => ({
      closest: () => canvas, dataset: { mvfInput: target, mvfHandle: handle },
    }) }) }
    port.props.onPointerdown(event)
    port.props.onPointerup(event)
  }
  connect('out', 'b')
  connect('other', 'a', 'in')
  assert.equal(edges.value.length, 1)
  connect('other', 'b')
  await nextTick()
  assert.deepEqual(edges.value[1], { source: 'a', target: 'b', sourceHandle: 'other' })
  assert.match(paths()[1], /^M 49 52 C 49 [1-9].*186 36 L 192 36 M /)
  connect('other', 'b')
  assert.equal(edges.value.length, 2)
  connect(undefined, 'a', 'second')
  await nextTick()
  assert.deepEqual(edges.value[2], { source: 'b', target: 'a', targetHandle: 'second' })
  assert.equal(visiblePaths().length, 3)
  assert.equal(started.length, 5)
  assert.deepEqual(connections, edges.value.slice(1))
  assert.deepEqual(ended, [null, null, connections[0], null, connections[1]])
  extra.value = false
  await nextTick()
  assert.equal(paths().length, 2)
  assert.equal(visiblePaths().length, 2)
  app.unmount()
})

test('edge labels follow the curve, emit the edge on double click and hide when cleared', async t => {
  browserMocks.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  t.after(() => { delete browserMocks.ResizeObserver })
  const root = element('root')
  const nodes = ref([{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 300, y: 100 }])
  const edges = ref<FlowEdge[]>([{ source: 'a', target: 'b' }])
  const edits: FlowEdge[] = []
  const app = renderer.createApp({ render: () => h(MyVueFlow, {
    nodes: nodes.value, edges: edges.value, onEdgeDblclick: edge => { edits.push(edge) },
  }) })
  app.mount(root)
  await nextTick()
  const label = () => tree(root).find(el => el.props.class === 'mvf__edge-label')
  assert.equal(label(), undefined)
  const event = { stopPropagation() {} }
  tree(root).find(el => el.props.class === 'mvf__edge')!.props.onDblclick(event)
  assert.equal(edits.pop(), edges.value[0])
  edges.value[0].label = '提交'
  await nextTick()
  assert.equal(label()!.text, '提交')
  assert.equal(label()!.props.style.top, '76px')
  nodes.value[1].y += 40
  await nextTick()
  assert.equal(label()!.props.style.top, '96px')
  label()!.props.onDblclick(event)
  assert.equal(edits.pop(), edges.value[0])
  edges.value[0].label = '  '
  await nextTick()
  assert.equal(label(), undefined)
  app.unmount()
})

test('connection radius uses flow coordinates and direct hits take priority over nearby ports', async t => {
  browserMocks.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  const root = element('root')
  const edges = ref<FlowEdge[]>([])
  const radius = ref(20)
  const nodes = [
    { id: 'a', x: 0, y: 0 }, { id: 'b', x: 200, y: 0 }, { id: 'c', x: 210, y: 0 },
  ]
  const app = renderer.createApp({ render: () => h(MyVueFlow, {
    nodes, edges: edges.value, minZoom: 2, connectionRadius: radius.value,
    'onUpdate:edges': value => { edges.value = value },
  }) })
  app.mount(root)
  t.after(() => {
    app.unmount()
    delete browserMocks.ResizeObserver
    delete browserMocks.document
  })
  await nextTick()
  const canvas = tree(root).find(el => el.tag === 'section')!
  const source = tree(root).find(el => el.props.class === 'mvf__handle mvf__handle--source')!
  const state = (id: string) => tree(root).find(el => el.props['data-mvf-input'] === id)!.props.class
  const preview = () => tree(root).find(el => el.props.class === 'mvf__preview')?.props.d
  let direct: string | undefined
  browserMocks.document = { elementFromPoint: () => ({
    closest: (selector: string) => selector === '[data-mvf-canvas]' ? canvas
      : direct ? { closest: () => canvas, dataset: { mvfInput: direct } } : null,
  }) }
  const pointer = (x: number) => ({
    button: 0, isPrimary: true, pointerId: 1, clientX: x * 2, clientY: 52, currentTarget: source, stopPropagation() {},
  })
  async function move(x: number) {
    source.props.onPointermove(pointer(x))
    await nextTick()
  }
  source.props.onPointerdown(pointer(98))
  await move(179)
  assert.match(source.props.class!, /mvf__handle--start/)
  assert.match(preview()!, / 179 26$/)
  await move(180)
  assert.match(state('b')!, /mvf__handle--valid/)
  assert.match(preview()!, / 200 26$/)
  await move(208)
  assert.match(state('c')!, /mvf__handle--valid/)
  direct = 'b'
  await move(208)
  assert.match(preview()!, / 200 26$/)
  source.props.onPointerup(pointer(208))
  await nextTick()
  assert.deepEqual(edges.value, [{ source: 'a', target: 'b' }])
  assert.equal(state('b'), 'mvf__handle mvf__handle--target')
  direct = undefined
  source.props.onPointerdown(pointer(98))
  await move(185)
  assert.match(state('b')!, /mvf__handle--invalid/)
  assert.match(preview()!, / 185 26$/)
  source.props.onPointerup(pointer(185))
  radius.value = 0
  await nextTick()
  source.props.onPointerdown(pointer(98))
  await move(225)
  assert.equal(state('c'), 'mvf__handle mvf__handle--target')
  source.props.onPointerup(pointer(225))
  assert.equal(edges.value.length, 1)
  source.props.onPointerdown(pointer(98))
  direct = 'c'
  source.props.onPointerup(pointer(210))
  assert.equal(edges.value[1].target, 'c')
})

test('builtin ports allow one side or neither and explicit handles keep their own offsets', () => {
  assert.deepEqual(layoutHandles([], undefined, { sourcePosition: null, targetPosition: null }), [])
  const output = layoutHandles([], undefined, { sourcePosition: 'bottom', targetPosition: null })
  assert.deepEqual(output.map(p => [p.type, p.x, p.y]), [['source', 49, 52]])
  const input = layoutHandles([{ type: 'target', position: 'left', offset: { y: 10 }, size: 18 }])
  assert.deepEqual(input.map(p => [p.type, p.x, p.y, p.size]), [['target', 0, 36, 18]])
})

test('reverse gestures normalize endpoints, honor initiating validator and recheck locks after async approval', async t => {
  browserMocks.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  const root = element('root')
  const edges = ref<FlowEdge[]>([])
  const enabled = ref(true)
  const start = ref(false)
  const accept = ref(true)
  const valid = ref(true)
  let resolve!: (allowed: boolean) => void
  const nodeTypes = {
    from: () => h('div', [h(Handle, { id: 'out', type: 'source', position: 'right', isConnectableEnd: accept.value })]),
    to: () => h('div', [h(Handle, { id: 'in', type: 'target', position: 'left', isConnectable: enabled.value,
      isConnectableStart: start.value, isValidConnection: edge => valid.value && edge.source === 'a' })]),
  }
  const app = renderer.createApp({ render: () => h(MyVueFlow, {
    nodes: [{ id: 'a', type: 'from', x: 0, y: 0 }, { id: 'b', type: 'to', x: 300, y: 0 }],
    nodeTypes, edges: edges.value, 'onUpdate:edges': value => { edges.value = value },
    isValidConnection: () => false, beforeConnect: () => new Promise<boolean>(done => { resolve = done }),
  }) })
  app.mount(root)
  t.after(() => { app.unmount(); delete browserMocks.ResizeObserver; delete browserMocks.document })
  await nextTick()
  const canvas = tree(root).find(el => el.tag === 'section')!
  browserMocks.document = { elementFromPoint: () => canvas }
  Object.assign(canvas, { closest: (s: string) => s === '[data-mvf-canvas]' ? canvas : null })
  const input = tree(root).find(el => el.props['data-mvf-input'] === 'b')!
  const event = { button: 0, isPrimary: true, pointerId: 1, currentTarget: input, clientX: 102, clientY: 26, stopPropagation() {} }
  const drag = async () => {
    input.props.onPointerdown(event)
    input.props.onPointermove(event)
    await nextTick()
    const state = tree(root).find(el => el.props['data-mvf-output'] === 'a')!.props.class
    input.props.onPointerup(event)
    return state
  }
  assert.doesNotMatch((await drag())!, /--valid/)
  start.value = true
  accept.value = false
  await nextTick()
  assert.match((await drag())!, /--invalid/)
  accept.value = true
  await nextTick()
  for (const flag of [enabled, valid, accept]) {
    assert.match((await drag())!, /--valid/)
    flag.value = false
    await nextTick()
    resolve(true)
    await nextTick()
    assert.equal(edges.value.length, 0)
    flag.value = true
    await nextTick()
  }
  await drag()
  resolve(true)
  await nextTick()
  assert.deepEqual(edges.value, [{ source: 'a', sourceHandle: 'out', target: 'b', targetHandle: 'in' }])
})
