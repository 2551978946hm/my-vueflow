import assert from 'node:assert/strict'
import test from 'node:test'
import { h, nextTick, ref } from 'vue'
import { BaseEdge, MyVueFlow, type EdgeProps, type FlowEdge, type MyVueFlowInstance } from 'my-vueflow'
import { browserMocks, element, renderer, tree } from './renderer.ts'

test('edge renderers receive live endpoints and state, fall back safely and preserve graph behavior', async t => {
  browserMocks.ResizeObserver = class { observe() {} disconnect() {} }
  const root = element('root')
  const flow = ref<MyVueFlowInstance>()
  const nodes = ref([{ id: 'a', x: 10, y: 20 }, { id: 'b', x: 320, y: 80 }])
  const edges = ref<FlowEdge[]>([
    { id: 'ab', source: 'a', target: 'b', type: 'route', label: '通过', data: { color: 'green' } },
  ])
  const readonly = ref(false)
  const registered = ref(true)
  const events: string[] = []
  let received!: EdgeProps
  function Route(props: EdgeProps) {
    received = props
    return h('path', { class: 'route', d: props.path })
  }
  const app = renderer.createApp({
    render: () => h(MyVueFlow, {
      nodes: nodes.value, edges: edges.value, ref: flow, readOnly: readonly.value,
      edgeTypes: registered.value ? { route: Route } : {},
      'onUpdate:edges': value => { edges.value = value },
      onEdgeClick: edge => events.push('click-' + edge.id),
      onEdgeDblclick: edge => events.push('edit-' + edge.id),
      onConnect: () => events.push('connect'),
    }),
  })
  app.mount(root)
  t.after(() => { app.unmount(); delete browserMocks.ResizeObserver })
  await nextTick()
  const find = (name: string) => tree(root).find(el => el.props.class === name)
  assert.ok(find('route'))
  assert.equal(find('mvf__edge-hit'), undefined)
  assert.equal(find('mvf__edge-label'), undefined)
  assert.equal(received.edge, edges.value[0])
  assert.deepEqual(received.data, { color: 'green' })
  assert.deepEqual([received.source.x, received.source.y, received.source.dx], [108, 46, 1])
  assert.deepEqual([received.target.x, received.target.y, received.target.dx], [320, 106, -1])
  assert.equal(received.labelY, 76)
  assert.equal(received.selected, false)
  nodes.value[0].y += 30
  await nextTick()
  assert.match(received.path, /^M 108 76 C/)
  const group = find('mvf__edge')!
  group.props.onPointerdown({ button: 0, isPrimary: true })
  group.props.onClick({})
  group.props.onDblclick({ stopPropagation() {} })
  await nextTick()
  assert.equal(received.selected, true)
  readonly.value = true
  await nextTick()
  group.props.onDblclick({ stopPropagation() {} })
  assert.deepEqual(events, ['click-ab', 'edit-ab'])
  readonly.value = false
  registered.value = false
  await nextTick()
  assert.ok(find('mvf__edge-hit'))
  assert.ok(tree(root).some(el => el.text === '通过'))
  registered.value = true
  await nextTick()
  assert.ok(find('route'))
  assert.ok(await flow.value!.updateEdge('ab', { type: 'constructor' }))
  assert.ok(find('mvf__edge-hit'))
  assert.ok(await flow.value!.updateEdge('ab', { type: 'route' }))
  assert.equal(received.selected, true)
  assert.deepEqual(events, ['click-ab', 'edit-ab'])
  assert.equal(await flow.value!.addEdge({ source: 'a', target: 'b' }), false)
  tree(root).find(el => el.tag === 'section')!.props.onKeydown({ key: 'Delete', preventDefault() {} })
  await nextTick()
  assert.equal(edges.value.length, 0)
  assert.equal(find('route'), undefined)
})

test('BaseEdge keeps the hit path in sync without applying visible stroke styles to it', t => {
  const root = element('root')
  const path = 'M 0 0 Q 20 40 40 0'
  const app = renderer.createApp({
    render: () => h(BaseEdge, { path, stroke: 'green', strokeDasharray: '7 5', label: '通过', labelX: 20, labelY: 20 }),
  })
  app.mount(root)
  t.after(() => app.unmount())
  const [visible, hit] = tree(root).filter(el => el.tag === 'path')
  assert.equal(visible.props.d, path)
  assert.equal(visible.props.stroke, 'green')
  assert.equal(visible.props['stroke-dasharray'], '7 5')
  assert.equal(hit.props.d, path)
  assert.equal(hit.props['stroke-dasharray'], undefined)
  const label = tree(root).find(el => el.tag === 'text')!
  assert.deepEqual([label.props.x, label.props.y, label.text], [20, 20, '通过'])
})

test('selection raises only the chosen edge and its label without replacing the event target', async t => {
  browserMocks.ResizeObserver = class { observe() {} disconnect() {} }
  const root = element('root')
  const app = renderer.createApp(MyVueFlow, {
    nodes: [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 300, y: 0 }],
    edges: [{ source: 'a', target: 'b', label: '去程' }, { source: 'b', target: 'a' }],
  })
  app.mount(root)
  t.after(() => { app.unmount(); delete browserMocks.ResizeObserver })
  const groups = () => tree(root).filter(el => el.tag === 'g')
  const [first, second] = groups()
  const label = tree(root).find(el => el.text === '去程')!
  const pointer = { button: 0, isPrimary: true }
  first.props.onPointerdown(pointer)
  await nextTick()
  assert.equal(groups()[0], first)
  assert.match(first.parent!.props.class!, /mvf__edges--raised/)
  assert.match(label.props.class!, /mvf__edge-label--selected/)
  assert.equal(second.parent!.props.class, 'mvf__edges')
  second.props.onPointerdown(pointer)
  await nextTick()
  assert.equal(first.parent!.props.class, 'mvf__edges')
  assert.equal(label.props.class, 'mvf__edge-label')
  assert.match(second.parent!.props.class!, /mvf__edges--raised/)
})

test('reconnect supports either end, keeps identity and data, and cancels without removing the edge', async t => {
  browserMocks.ResizeObserver = class { observe() {} disconnect() {} }
  const root = element('root')
  const nodes = ['a', 'b', 'c'].map((id, i) => ({ id, x: i * 200, y: 0 }))
  const edges = ref<FlowEdge[]>([{ id: 'link', source: 'a', target: 'b', data: { id: 5 }, label: 'one', selected: true, reconnectable: 'target' }])
  const events: string[] = []
  const app = renderer.createApp({ render: () => h(MyVueFlow, {
    nodes, edges: edges.value, edgesReconnectable: false,
    'onUpdate:edges': value => { edges.value = value },
    onReconnectStart: (_, end) => events.push(end),
    onReconnect: (prev, next) => events.push(prev.id + '-' + next.id),
    onReconnectEnd: (_, result) => events.push(result ? 'saved' : 'cancel'),
  }) })
  app.mount(root)
  t.after(() => { app.unmount(); delete browserMocks.ResizeObserver; delete browserMocks.document })
  await nextTick()
  const canvas = tree(root).find(el => el.tag === 'section')!
  browserMocks.document = { elementFromPoint: () => ({ closest: (s: string) => s === '[data-mvf-canvas]' ? canvas : null }) }
  const control = (end: string) => tree(root).find(el => el.props['data-mvf-end'] === end)
  async function drag(end: string, x: number, cancel = false) {
    const target = control(end)!
    const event = { currentTarget: target, pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: 26, stopPropagation() {} }
    target.props.onPointerdown(event)
    target.props.onPointermove(event)
    await nextTick()
    if (cancel) target.props.onPointercancel(event)
    else target.props.onPointerup(event)
    await nextTick()
  }
  assert.equal(control('source'), undefined)
  const original = edges.value[0]
  await drag('target', 400, true)
  await drag('target', 0)
  assert.equal(edges.value[0], original)
  await drag('target', 400)
  assert.deepEqual(edges.value, [{ ...original, target: 'c' }])
  edges.value[0].reconnectable = 'source'
  await nextTick()
  await drag('source', 298)
  assert.equal(edges.value[0].source, 'b')
  assert.deepEqual(events, ['target', 'cancel', 'target', 'cancel', 'target', 'link-link', 'saved', 'source', 'link-link', 'saved'])
})

test('edge defaults, markers, routes, controlled selection and deletion protection', async t => {
  browserMocks.ResizeObserver = class { observe() {} disconnect() {} }
  const root = element('root')
  const flow = ref<MyVueFlowInstance>()
  const nodes = ['a', 'b', 'c'].map((id, i) => ({ id, x: i * 200, y: i * 80 }))
  const edges = ref<FlowEdge[]>([
    { id: 'a', source: 'a', target: 'b', type: 'straight', selected: true, deletable: false, markerEnd: null },
    { id: 'b', source: 'b', target: 'c', type: 'step', selectable: false, stroke: 'red' },
    { id: 'c', source: 'a', target: 'c', selected: true, markerStart: { type: 'arrowclosed', color: 'green' } },
  ])
  const app = renderer.createApp({ render: () => h(MyVueFlow, {
    ref: flow, nodes, edges: edges.value, 'onUpdate:edges': value => { edges.value = value },
    defaultEdgeOptions: { type: 'smoothstep', stroke: 'blue', strokeWidth: 3, strokeDasharray: '4 2' },
  }) })
  app.mount(root)
  t.after(() => { app.unmount(); delete browserMocks.ResizeObserver })
  await nextTick()
  const groups = () => tree(root).filter(el => el.tag === 'g')
  const paths = groups().map(g => tree(g).filter(el => el.tag === 'path'))
  assert.deepEqual(paths.map(items => items.length), [2, 3, 4])
  assert.equal(paths[0][0].props.stroke, 'blue')
  assert.equal(paths[1][0].props.stroke, 'red')
  assert.equal(paths[1][0].props['stroke-dasharray'], '4 2')
  assert.equal(paths[2][2].props.fill, 'green')
  assert.equal(paths[0][0].props.d.split(' L ').length, 2)
  assert.match(paths[1][0].props.d, / L .* L /)
  assert.match(paths[2][0].props.d, / Q /)
  for (const [visible, hit] of paths) assert.equal(visible.props.d, hit.props.d)
  const pointer = { button: 0, isPrimary: true }
  groups()[1].props.onPointerdown(pointer)
  await nextTick()
  assert.doesNotMatch(groups()[1].props.class!, /selected/)
  edges.value[0].selected = false
  await nextTick()
  assert.doesNotMatch(groups()[0].props.class!, /selected/)
  groups()[0].props.onPointerdown({ ...pointer, ctrlKey: true })
  await nextTick()
  assert.equal(edges.value[0].selected, true)
  tree(root).find(el => el.tag === 'section')!.props.onKeydown({ key: 'Delete', preventDefault() {} })
  await nextTick()
  assert.deepEqual(edges.value.map(e => e.id), ['a', 'b'])
  assert.equal(await flow.value!.removeEdge('a'), false)
  assert.equal(await flow.value!.removeNode('a'), true)
  assert.deepEqual(edges.value.map(e => e.id), ['b'])
})

test('step paths leave and enter all sixteen side combinations along the port normals', async t => {
  browserMocks.ResizeObserver = class { observe() {} disconnect() {} }
  const root = element('root')
  const sides = ['left', 'right', 'top', 'bottom'] as const
  const directions = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] }
  const pairs = sides.flatMap(sourcePosition => sides.map(targetPosition => ({ sourcePosition, targetPosition })))
  const app = renderer.createApp(MyVueFlow, {
    nodes: pairs.flatMap(({ sourcePosition, targetPosition }, i) => [
      { id: 's' + i, x: 0, y: 0, sourcePosition }, { id: 't' + i, x: 330, y: 210, targetPosition },
    ]),
    edges: pairs.map((_, i) => ({ source: 's' + i, target: 't' + i, type: 'step' })),
  })
  app.mount(root)
  t.after(() => { app.unmount(); delete browserMocks.ResizeObserver })
  await nextTick()
  const paths = tree(root).filter(el => el.props.class === 'mvf__edge-path')
  assert.equal(paths.length, 16)
  paths.forEach(({ props }, i) => {
    const points = props.d.slice(2).split(' L ').map(pair => pair.split(' ').map(Number))
    const direction = (a: number[], b: number[]) => a.map((v, j) => Math.sign(b[j] - v))
    assert.deepEqual(direction(points[0], points[1]), directions[pairs[i].sourcePosition])
    assert.deepEqual(direction(points.at(-1)!, points.at(-2)!), directions[pairs[i].targetPosition])
    for (let j = 1; j < points.length; j++) assert.ok(direction(points[j - 1], points[j]).includes(0))
  })
})
