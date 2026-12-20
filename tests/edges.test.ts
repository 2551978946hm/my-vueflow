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
