import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { h, nextTick, ref, shallowReactive, type VNodeChild } from 'vue'
import {
  Background, EdgeToolbar, Handle, MiniMap, MyVueFlow, NodeResizer, NodeToolbar, getEdgePath,
  type EdgeProps, type FlowEdge, type FlowNode, type MyVueFlowInstance, type MyVueFlowListeners,
  type MyVueFlowProps, type NodeProps,
} from 'my-vueflow'
import { browserMocks, element, renderer, tree } from './renderer.ts'

function mount(t: TestContext, config: Partial<MyVueFlowProps> & MyVueFlowListeners,
  slots: { default?: () => VNodeChild, 'edge-label'?: (edge: EdgeProps) => VNodeChild } = {}) {
  browserMocks.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  const root = element('root')
  const api = ref<MyVueFlowInstance>()
  const nodes = ref<FlowNode[]>(config.nodes ?? [{ id: 'a', x: 20, y: 30 }, { id: 'b', x: 250, y: 30 }])
  const edges = ref<FlowEdge[]>(config.edges ?? [])
  const props = shallowReactive(config)
  const app = renderer.createApp({
    render: () => h(MyVueFlow, {
      ...props, ref: api, nodes: nodes.value, edges: edges.value,
      'onUpdate:nodes': value => { nodes.value = value },
      'onUpdate:edges': value => { edges.value = value },
    }, slots),
  })
  app.mount(root)
  t.after(() => {
    app.unmount()
    delete browserMocks.ResizeObserver
    delete browserMocks.document
    delete browserMocks.requestAnimationFrame
    delete browserMocks.cancelAnimationFrame
  })
  const all = (name: string) => tree(root).filter(e => e.props.class?.split(' ').includes(name) || e.tag === name)
  const find = (name: string) => all(name)[0]
  const canvas = find('section')
  function pointer(el: ReturnType<typeof element>, x: number, y: number, type = 'pointerdown') {
    return { type, target: el, currentTarget: el, clientX: x, clientY: y, button: 0, isPrimary: true, pointerId: 1,
      preventDefault() {}, stopPropagation() {} }
  }
  async function drag(el: ReturnType<typeof element>, dx: number, dy: number) {
    el.props.onPointerdown(pointer(el, 0, 0))
    el.props.onPointermove(pointer(el, dx, dy, 'pointermove'))
    await nextTick()
    el.props.onPointerup(pointer(el, dx, dy, 'pointerup'))
    await nextTick()
  }
  return { props, root, api: api.value!, nodes, edges, all, find, canvas, pointer, drag }
}

test('nested origins project to edges, minimap and bounds; parent and child move only once', async t => {
  const { api, nodes, all, find, drag } = mount(t, {
    nodes: [
      { id: 'p', x: 200, y: 150, width: 300, height: 200, origin: [0.5, 0.5], selected: true },
      { id: 'c', x: 80, y: 60, width: 60, height: 30, origin: [0.5, 0.5], parentId: 'p', selected: true, extent: 'parent' },
      { id: 'other', x: 500, y: 0 },
    ],
    edges: [{ source: 'c', target: 'other' }],
  }, { default: () => h(MiniMap) })
  await nextTick()
  assert.deepEqual(api.getNodesBounds(['c']), { x: 100, y: 95, width: 60, height: 30 })
  assert.equal(all('mvf-minimap__node')[1].props.x, 100)
  assert.match(find('mvf__edge-path').props.d, /^M 160 110 /)
  await drag(find('mvf__group'), 45, 25)
  assert.equal(nodes.value[0].x, 245)
  assert.equal(nodes.value[1].x, 80)
  assert.equal(api.getNodesBounds(['c'])?.x, 145)
  nodes.value[0].selected = false
  await nextTick()
  await drag(all('mvf__node')[1], 800, 800)
  assert.deepEqual(api.getNodesBounds(['c']), { x: 335, y: 245, width: 60, height: 30 })
  assert.equal(await api.updateNode('p', { parentId: 'c' }), false)
  assert.equal(await api.updateNode('p', { hidden: true }), true)
  assert.equal(all('mvf__node').length, 1)
  assert.equal(all('mvf-minimap__node').length, 1)
  assert.equal(find('mvf__edge-path'), undefined)
  assert.equal(api.getNodesBounds(['c']), null)
  assert.equal(await api.removeNode('p'), true)
  assert.deepEqual(api.getNodes().map(n => n.id), ['other'])
  assert.deepEqual(api.getEdges(), [])
})

test('expanding a centered parent to the top left preserves sibling coordinates', async t => {
  const { api, nodes, drag, all } = mount(t, { nodes: [
    { id: 'p', x: 100, y: 100, width: 200, height: 200, origin: [0.5, 0.5] },
    { id: 'c', x: 5, y: 10, parentId: 'p', expandParent: true },
    { id: 's', x: 105, y: 140, parentId: 'p' },
  ] })
  await drag(all('mvf__node')[1], -25, -30)
  assert.deepEqual(api.getNodesBounds(['p']), { x: -20, y: -20, width: 220, height: 220 })
  assert.deepEqual([nodes.value[1].x, nodes.value[1].y], [0, 0])
  assert.deepEqual(api.getNodesBounds(['s']), { x: 105, y: 140, width: 98, height: 52 })
})

test('multi-selection applies one displacement limited by the tightest node extent', async t => {
  const events: string[] = []
  const { nodes, drag, find } = mount(t, {
    nodes: [
      { id: 'a', x: 0, y: 0, selected: true, extent: [[0, 0], [118, 180]] },
      { id: 'b', x: 200, y: 40, selected: true, extent: [[0, 0], [400, 100]] },
    ],
    onSelectionDragStart: () => events.push('start'),
    onSelectionDrag: () => events.push('move'),
    onSelectionDragStop: () => events.push('stop'),
  })
  await drag(find('mvf__group'), 100, 100)
  assert.deepEqual(nodes.value.map(n => [n.x, n.y]), [[20, 8], [220, 48]])
  assert.deepEqual(events, ['start', 'move', 'stop'])
})

test('selection overlay only intercepts pointer events with a draggable anchor', async t => {
  const { find, props, nodes } = mount(t, {
    nodes: [
      { id: 'a', x: 0, y: 0, selected: true, draggable: false },
      { id: 'b', x: 200, y: 40, selected: true },
    ],
  })
  assert.ok(find('mvf__group--draggable'))
  props.readOnly = true
  await nextTick()
  assert.ok(find('mvf__group'))
  assert.ok(!find('mvf__group--draggable'))
  props.readOnly = false
  nodes.value[1].draggable = false
  await nextTick()
  assert.ok(!find('mvf__group--draggable'))
})

for (const [name, key] of [['mvf__edge', 'Backspace'], ['mvf__node', 'Delete']]) {
  test(`${key} deletes the selection from a focused ${name} but leaves nested inputs alone`, async t => {
    const { find, nodes, edges, canvas, pointer } = mount(t, { edges: [{ source: 'a', target: 'b' }] })
    const wrapper = find(name)
    wrapper.props.onPointerdown(pointer(wrapper, 0, 0))
    wrapper.props.onPointerup?.(pointer(wrapper, 0, 0, 'pointerup'))
    await nextTick()
    let prevented = 0
    const event = { target: element('input'), currentTarget: wrapper, key, preventDefault() { prevented++ } }
    wrapper.props.onKeydown(event)
    canvas.props.onKeydown({ ...event, currentTarget: canvas })
    assert.equal(prevented, 0)
    assert.equal(nodes.value.length, 2)
    assert.equal(edges.value.length, 1)
    wrapper.props.onKeydown({ ...event, target: wrapper })
    await nextTick()
    assert.equal(prevented, 1)
    assert.equal(edges.value.length, 0)
    assert.equal(nodes.value.length, name === 'mvf__node' ? 1 : 2)
  })
}

test('a press without drag capture leaves the next resize locked until pointerup', async t => {
  const { find, api, drag, pointer } = mount(t, {
    nodes: [{ id: 'a', x: 0, y: 0, draggable: false }],
  }, { default: () => h(NodeResizer, { nodeId: 'a' }) })
  await drag(find('mvf__node'), 0, 0)
  const grip = find('mvf-resizer__grip')
  grip.props.onPointerdown(pointer(grip, 0, 0))
  await nextTick()
  assert.equal(await api.updateNode('a', { x: 5 }), false)
  grip.props.onPointerup(pointer(grip, 0, 0, 'pointerup'))
  assert.equal(await api.updateNode('a', { x: 5 }), true)
})

test('custom props, explicit dimensions, deferred click selection and focus controls', async t => {
  let received!: NodeProps
  const { nodes, find, api, drag, pointer, props } = mount(t, {
    nodes: [{ id: 'a', x: 0, y: 0, selected: false, type: 'custom', width: 120, height: 50,
      ariaLabel: 'Review', class: 'task', style: { color: 'red' } }],
    selectNodesOnDrag: false,
    nodeTypes: { custom: (props: NodeProps) => { received = props; return h('div') } },
  })
  const el = find('task')
  assert.equal(el.props['aria-label'], 'Review')
  assert.equal(el.props.style.color, 'red')
  assert.equal(received.width, 120)
  assert.equal(received.draggable, true)
  el.props.onPointerdown(pointer(el, 0, 0))
  el.props.onPointermove(pointer(el, 12, 0))
  await nextTick()
  assert.equal(received.dragging, true)
  el.props.onPointerup(pointer(el, 12, 0, 'pointerup'))
  await nextTick()
  assert.equal(received.selected, false)
  await drag(el, 0, 0)
  assert.equal(nodes.value[0].selected, true)
  const key = { target: el, currentTarget: el, key: 'ArrowRight', preventDefault() {} }
  el.props.onKeydown({ ...key, target: element('input') })
  assert.equal(nodes.value[0].x, 12)
  el.props.onKeydown(key)
  await nextTick()
  assert.equal(nodes.value[0].x, 13)
  el.props.onKeydown({ ...key, key: 'Enter' })
  await nextTick()
  assert.equal(nodes.value[0].selected, false)
  await api.bringToFront('a')
  assert.equal(nodes.value[0].zIndex, 1)
  await api.sendToBack('a')
  assert.equal(nodes.value[0].zIndex, -1)
  props.readOnly = true
  await nextTick()
  assert.equal(received.connectable, false)
  assert.equal(received.deletable, false)
})

test('resize respects zoom and size limits, updates endpoints and leaves toolbar unscaled', async t => {
  const { all, find, drag, api, props } = mount(t, {
    nodes: [{ id: 'a', x: 100, y: 100, origin: [0.5, 0.5], selected: true }, { id: 'b', x: 400, y: 90 }],
    edges: [{ source: 'a', target: 'b' }], defaultViewport: { x: 0, y: 0, zoom: 2 },
  }, { default: () => [h(NodeResizer, { nodeId: 'a', minWidth: 60, maxHeight: 80 }), h(NodeToolbar, { nodeId: 'a' })] })
  const grip = all('mvf-resizer__grip').find(e => e.props['data-side'] === 'se')!
  await drag(grip, -140, 100)
  assert.deepEqual(api.getNodesBounds(['a']), { x: 51, y: 74, width: 60, height: 80 })
  assert.match(find('mvf__edge-path').props.d, /^M 111 114 /)
  assert.equal(find('mvf-toolbar').props.style.left, '162px')
  assert.doesNotMatch(find('mvf-toolbar').props.style.transform, /scale/)
  props.readOnly = true
  await nextTick()
  assert.equal(find('mvf-resizer'), undefined)
})

test('partial marquee previews hits then respects beforeSelect rejection and uses absolute positions', async t => {
  const events: string[] = []
  const { find, pointer, canvas, nodes } = mount(t, {
    selectionOnDrag: true, selectionMode: 'partial',
    nodes: [{ id: 'x', x: 90, y: 90, width: 100, height: 100, origin: [0.5, 0.5], selected: false }],
    onSelectionStart: () => events.push('start'), onSelectionEnd: () => events.push('end'),
    beforeSelect: value => { events.push(value.nodes[0].id); return false },
  })
  canvas.props.onPointerdown(pointer(canvas, 0, 0))
  canvas.props.onPointermove(pointer(canvas, 48, 48))
  await nextTick()
  assert.ok(find('mvf__node--selected'))
  assert.equal(nodes.value[0].selected, false)
  canvas.props.onPointerup(pointer(canvas, 48, 48, 'pointerup'))
  await nextTick()
  assert.equal(find('mvf__node--selected'), undefined)
  assert.deepEqual(events, ['start', 'x', 'end'])
})

test('click connections share validation, cancel on pane and preserve same-role handle types', async t => {
  const events: string[] = []
  const { canvas, pointer, edges, all, api, find } = mount(t, {
    connectionMode: 'loose', connectOnClick: true,
    beforeConnect: edge => { events.push(edge.target); return true },
    onClickConnectStart: () => events.push('start'),
    onClickConnectEnd: edge => events.push(edge ? 'end' : 'cancel'),
    onConnectStart: () => events.push('drag'),
  })
  const [a, b] = all('mvf__handle--source')
  function click(el: typeof a) {
    el.props.onPointerdown(pointer(el, 0, 0))
    el.props.onPointerup(pointer(el, 1, 0, 'pointerup'))
  }
  click(a)
  await nextTick()
  assert.ok(find('mvf__preview'))
  canvas.props.onPointerdown(pointer(canvas, 0, 0))
  click(a)
  click(b)
  await nextTick()
  assert.deepEqual(events, ['start', 'cancel', 'start', 'b', 'end'])
  assert.deepEqual(edges.value, [{ source: 'a', target: 'b', targetHandleType: 'source' }])
  assert.equal(api.getConnections({ nodeId: 'b', type: 'source' }).length, 1)
  assert.equal(api.getConnections({ nodeId: 'b', type: 'target' }).length, 0)
  assert.ok(find('mvf__edge-hit'))
})

test('self loops and duplicates have independent identities, subscriptions stop, snapshot detaches data', async t => {
  const calls: number[] = []
  const { api, all, nodes } = mount(t, { allowSelfConnections: true, allowDuplicateConnections: true,
    nodes: [{ id: 'a', x: 10, y: 20, height: 200, data: { title: 'A' } }] })
  const stop = api.onConnectionsChange({ nodeId: 'a', type: 'source' }, edges => calls.push(edges.length))
  const edge = { source: 'a', target: 'a' }
  assert.ok(await api.addEdge(edge))
  assert.ok(await api.addEdge(edge))
  const snapshot = api.toObject()
  assert.notEqual(snapshot.edges[0].id, snapshot.edges[1].id)
  assert.match(all('mvf__edge-path')[0].props.d, /252/)
  assert.ok(await api.removeEdge(snapshot.edges[0].id!))
  assert.equal(api.getEdges()[0].id, snapshot.edges[1].id)
  stop()
  await api.removeEdge(snapshot.edges[1].id!)
  assert.deepEqual(calls, [1, 2, 1])
  Object.assign(nodes.value[0].data!, { title: 'B' })
  assert.deepEqual(snapshot.nodes[0].data, { title: 'A' })
  assert.equal(snapshot.edges.length, 2)
})

test('edge rendering shares layer, visibility, keyboard selection and geometry with HTML labels', async t => {
  const { find, edges, api } = mount(t, { edges: [
    { id: 'ab', source: 'a', target: 'b', animated: true, interactionWidth: 26, reconnectRadius: 12,
      labelBgPadding: [4, 6], labelBgBorderRadius: 3, zIndex: 5, ariaLabel: 'Approve' },
  ] }, { default: () => h(EdgeToolbar, { edgeId: 'ab' }), 'edge-label': ({ edge }) => h('button', edge.id) })
  const group = find('mvf__edge')
  assert.ok(find('mvf__edge--animated'))
  assert.equal(find('mvf__edge-hit').props.style.strokeWidth, 26)
  assert.equal(find('mvf__reconnect').props.r, 12)
  assert.equal(group.props['aria-label'], 'Approve')
  assert.equal(find('button').text, 'ab')
  assert.equal(find('mvf__edge-label').props.style.padding, '6px 4px')
  group.props.onKeydown({ key: 'Enter', currentTarget: group, target: group, preventDefault() {} })
  await nextTick()
  assert.ok(find('mvf-toolbar'))
  assert.equal(find('mvf__edge-label').props.style.zIndex, group.parent!.props.style.zIndex)
  assert.ok(Number(group.parent!.props.style.zIndex) > 5)
  edges.value[0].hidden = true
  await nextTick()
  assert.equal(find('mvf__edge-label'), undefined)
  assert.equal(find('mvf__edge-hit'), undefined)
  assert.equal(find('mvf-toolbar'), undefined)
  assert.equal(api.getEdges().length, 1)
})

test('path utilities expose offsets and support simple curves, curvature, corners and step position', () => {
  const a = { type: 'source', x: 0, y: 0, dx: 1, dy: 0 } as const
  const b = { type: 'target', x: 100, y: 80, dx: -1, dy: 0 } as const
  const simple = getEdgePath(a, b, { type: 'simplebezier' })
  assert.deepEqual([simple.labelX, simple.labelY, simple.offsetX, simple.offsetY], [50, 40, 50, 40])
  assert.match(simple.path, /C 50 0, 50 80/)
  assert.match(getEdgePath(a, b, { pathOptions: { curvature: 0 } }).path, /C 0 0, 100 80/)
  assert.match(getEdgePath(a, b, { type: 'smoothstep', pathOptions: { stepPosition: 0.2, borderRadius: 5 } }).path, /Q 20 0 20 5/)
})

test('anonymous single handles, dynamic offsets and background line settings', async t => {
  const offset = ref(0)
  const { find, api } = mount(t, {
    nodes: [{ id: 'a', type: 'custom', x: 0, y: 0 }, { id: 'b', x: 300, y: 0 }],
    nodeTypes: { custom: () => h(Handle, { type: 'source', position: 'right', offset: { y: offset.value } }) },
    edges: [{ source: 'a', target: 'b' }],
  }, { default: () => h(Background, { variant: 'lines', lineWidth: 3, offset: [4, 6], gap: [20, 40] }) })
  await nextTick()
  assert.match(find('mvf__edge-path').props.d, /^M 98 26 /)
  offset.value = 11
  api.updateNodeInternals('a')
  await nextTick()
  assert.match(find('mvf__edge-path').props.d, /^M 98 37 /)
  const pattern = find('pattern')
  assert.deepEqual([pattern.props.x, pattern.props.y, pattern.children[0].props['stroke-width']], [4, 6, 3])
})

test('marquee edge pan keeps the world anchor and extends selection beyond the initial viewport', async t => {
  const { canvas, pointer, api, find, nodes } = mount(t, {
    nodes: [{ id: 'a', x: 103, y: 32, width: 5, height: 5, selected: false }],
    selectionOnDrag: true, selectionMode: 'partial', autoPanOnSelection: true, autoPanSpeed: 10,
  })
  let frame: FrameRequestCallback | undefined
  browserMocks.requestAnimationFrame = (next: FrameRequestCallback) => { frame = next; return 1 }
  browserMocks.cancelAnimationFrame = () => { frame = undefined }
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 })
  canvas.props.onPointerdown(pointer(canvas, 20, 20))
  canvas.props.onPointermove(pointer(canvas, 100, 50, 'pointermove'))
  frame!(0)
  await nextTick()
  await nextTick()
  assert.equal(api.getViewport().x, -10)
  assert.equal(find('mvf__selection').props.x, 20)
  assert.equal(find('mvf__selection').props.width, 90)
  canvas.props.onPointerup(pointer(canvas, 100, 50, 'pointerup'))
  await nextTick()
  assert.equal(nodes.value[0].selected, true)
  assert.equal(frame, undefined)
})

test('drag threshold delays preview and auto pan recalculates a candidate under a stationary pointer', async t => {
  const { canvas, pointer, find, edges, api } = mount(t, {
    connectionDragThreshold: 4, autoPanOnConnect: true, autoPanSpeed: 12, connectionRadius: 2,
    connectionLineType: 'straight', connectionLineStyle: { stroke: 'green' },
    nodes: [{ id: 'a', x: -40, y: 24 }, { id: 'b', x: 112, y: 24 }],
  })
  let frame: FrameRequestCallback | undefined
  browserMocks.requestAnimationFrame = (next: FrameRequestCallback) => { frame = next; return 1 }
  browserMocks.cancelAnimationFrame = () => { frame = undefined }
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 })
  browserMocks.document = { elementFromPoint: () => ({ closest: (s: string) => s === '[data-mvf-canvas]' ? canvas : null }) }
  const port = find('mvf__handle--source')
  port.props.onPointerdown(pointer(port, 58, 50))
  port.props.onPointermove(pointer(port, 61, 50))
  await nextTick()
  assert.equal(find('mvf__preview'), undefined)
  port.props.onPointermove(pointer(port, 100, 50))
  await nextTick()
  assert.equal(find('mvf__preview').props.style.stroke, 'green')
  assert.match(find('mvf__preview').props.d, / L 100 50/)
  frame!(0)
  await nextTick()
  await nextTick()
  assert.equal(api.getViewport().x, -12)
  assert.ok(find('mvf__handle--valid'))
  port.props.onPointerup(pointer(port, 100, 50, 'pointerup'))
  await nextTick()
  assert.deepEqual(edges.value, [{ source: 'a', target: 'b' }])
  assert.equal(frame, undefined)
})

test('node, edge and pane menus receive original events without duplicating a child menu', t => {
  const ids: string[] = []
  const { find, canvas, pointer } = mount(t, {
    edges: [{ id: 'ab', source: 'a', target: 'b' }],
    defaultViewport: { x: 4, y: 8, zoom: 2 },
    onNodeContextMenu: (node, event) => ids.push(node.id + event.clientX),
    onEdgeContextMenu: (edge, event) => ids.push(edge.id! + event.clientX),
    onCanvasContextMenu: (point, event) => ids.push(point.x + '/' + event.clientX),
  })
  for (const target of [find('mvf__node'), find('mvf__edge'), canvas]) {
    const event = pointer(target, 14, 8, 'contextmenu')
    target.props.onContextmenu(event)
    if (target !== canvas) canvas.props.onContextmenu({ ...event, currentTarget: canvas })
  }
  assert.deepEqual(ids, ['a14', 'ab14', '5/14'])
})
