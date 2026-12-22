import type {
  MyVueFlowProps, MyVueFlowListeners, MyVueFlowInstance, ToolbarProps,
  FlowEdge, FlowSelection, Point, Viewport, NodeDrag,
} from 'my-vueflow'
import type { TestContext } from 'node:test'
import type { ResizeCallback } from './renderer.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { h, nextTick, ref } from 'vue'
import { MyVueFlow } from 'my-vueflow'
import { browserMocks, element, renderer, tree } from './renderer.ts'

type Options = Partial<MyVueFlowProps> & MyVueFlowListeners

function mount(t: TestContext, options: Options) {
  let resize!: (width: number, height: number) => void
  let toolbar: ToolbarProps
  browserMocks.ResizeObserver = class {
    constructor(callback: ResizeCallback) { resize = (width, height) => callback([{ contentRect: { width, height } }]) }
    observe() {}
    disconnect() {}
  }
  const root = element('root')
  const props = ref<MyVueFlowProps & MyVueFlowListeners>({ nodes: [], edges: [], ...options })
  const flow = ref<MyVueFlowInstance>()
  const app = renderer.createApp({
    render: () => h(MyVueFlow, { ...props.value, ref: flow }, {
      toolbar: (api: ToolbarProps) => { toolbar = api },
    }),
  })
  app.mount(root)
  t.after(() => {
    app.unmount()
    delete browserMocks.ResizeObserver
  })
  const transform = () => tree(root).find(el => el.props.class === 'mvf__viewport')!.props.style.transform
  return { props: props.value, resize, transform, flow: flow.value!, toolbar: () => toolbar, root }
}

test('initial fit waits for data, fits negative coordinates and does not undo later edits', async t => {
  const { props, resize, transform, toolbar, flow } = mount(t, { fitView: true, minZoom: 0.1 })
  resize(800, 600)
  await nextTick()
  assert.equal(transform(), 'translate(0px, 0px) scale(1)')
  props.nodes = [{ id: 'a', x: -800, y: -450 }, { id: 'b', x: 702, y: 398 }]
  await nextTick()
  assert.equal(transform(), 'translate(400px, 300px) scale(0.45)')
  props.nodes[1].x += 200
  await nextTick()
  assert.equal(toolbar().zoom, 0.45)
  toolbar().fitView()
  await nextTick()
  assert.equal(transform(), 'translate(360px, 300px) scale(0.4)')
  flow.resetView()
  await nextTick()
  assert.equal(transform(), 'translate(0px, 0px) scale(1)')
})

test('oversize bounds stay centered at minZoom and fit options obey global limits', async t => {
  const { resize, transform, props, flow, toolbar } = mount(t, {
    nodes: [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 1902, y: 948 }],
    fitView: true, minZoom: 0.5, maxZoom: 1.5,
  })
  resize(800, 600)
  await nextTick()
  assert.equal(transform(), 'translate(-100px, 50px) scale(0.5)')
  props.nodes.pop()
  await nextTick()
  flow.fitView()
  await nextTick()
  assert.equal(toolbar().zoom, 1)
  flow.fitView({ maxZoom: 3 })
  await nextTick()
  assert.equal(toolbar().zoom, 1.5)
  props.maxZoom = 0.75
  await nextTick()
  assert.equal(transform(), 'translate(363.25px, 280.5px) scale(0.75)')
  flow.resetView()
  await nextTick()
  assert.equal(toolbar().zoom, 0.75)
})

function wheel(canvas: EventTarget, options: Partial<WheelEvent>) {
  const event = Object.assign(new Event('wheel', { cancelable: true }), {
    clientX: 0, clientY: 0, deltaMode: 0, ...options,
  })
  canvas.dispatchEvent(event)
  assert.ok(event.defaultPrevented)
}

test('manual padding, vertical fit, hidden canvas and wheel zoom', async t => {
  const { resize, props, flow, toolbar, root } = mount(t, {
    nodes: [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 0, y: 948 }],
    minZoom: 0.2, maxZoom: 1.25, fitViewOptions: { padding: 50 },
  })
  resize(0, 0)
  flow.fitView()
  await nextTick()
  assert.equal(toolbar().zoom, 1)
  resize(800, 600)
  await nextTick()
  flow.fitView()
  await nextTick()
  assert.equal(toolbar().zoom, 0.5)
  flow.fitView({ padding: 0 })
  await nextTick()
  assert.equal(toolbar().zoom, 0.6)
  const canvas = tree(root).find(el => el.tag === 'section')!
  for (const [deltaY, limit] of [[100, props.minZoom], [-100, props.maxZoom]]) {
    for (let i = 0; i < 15; i++) wheel(canvas, { deltaY, deltaMode: 0 })
    await nextTick()
    assert.equal(toolbar().zoom, limit)
  }
})

test('wheel units produce equivalent zoom and preserve the pointer anchor', t => {
  const { root, flow } = mount(t, {})
  const canvas = tree(root).find(el => el.tag === 'section')!
  for (const [deltaMode, deltaY] of [[0, -500], [1, -20], [2, -1]]) {
    flow.resetView()
    wheel(canvas, { deltaMode, deltaY, clientX: 80, clientY: 40 })
    assert.deepEqual(flow.getViewport(), { x: -80, y: -40, zoom: 2 })
  }
})

test('wheel, pointer pan and viewport API share the same D3 transform', async t => {
  const { root, flow, props } = mount(t, { maxZoom: 4 })
  const canvas = tree(root).find(el => el.tag === 'section')!
  canvas.getBoundingClientRect = () => ({ left: 12, top: 20 })
  const pointer = { currentTarget: canvas, target: canvas, clientX: 92, clientY: 60, button: 0, pointerId: 1, isPrimary: true }
  flow.setViewport({ x: 20, y: 10, zoom: 2 })
  canvas.props.onPointerdown(pointer)
  wheel(canvas, { deltaY: -500 })
  canvas.props.onPointermove({ ...pointer, clientX: 102, clientY: 65 })
  canvas.props.onPointerup(pointer)
  assert.deepEqual(flow.getViewport(), { x: 30, y: 15, zoom: 2 })
  wheel(canvas, { deltaY: -500, clientX: 92, clientY: 60 })
  assert.deepEqual(flow.getViewport(), { x: -20, y: -10, zoom: 4 })
  props.maxZoom = 3
  await nextTick()
  flow.resetView()
  wheel(canvas, { deltaY: -1000, clientX: 92, clientY: 60 })
  assert.deepEqual(flow.getViewport(), { x: -160, y: -80, zoom: 3 })
})

test('only macOS Ctrl-wheel applies the pinch multiplier', t => {
  const { root, flow } = mount(t, {})
  const canvas = tree(root).find(el => el.tag === 'section')!
  let userAgent = 'Windows NT'
  t.mock.getter(navigator, 'userAgent', () => userAgent)
  function zoomAfterWheel(ctrlKey: boolean) {
    flow.resetView()
    wheel(canvas, { deltaMode: 0, deltaY: 25, ctrlKey })
    return flow.getViewport().zoom
  }
  assert.equal(zoomAfterWheel(true), 2 ** -0.05)
  userAgent = 'Macintosh'
  assert.equal(zoomAfterWheel(false), 2 ** -0.05)
  assert.equal(zoomAfterWheel(true), 2 ** -0.5)
})

function dragFixture(t: TestContext, options: Options = {}) {
  const { root, resize, props, flow, toolbar } = mount(t, {
    nodes: [{ id: 'a', x: 10, y: 20 }, { id: 'b', x: 140, y: 90 }],
    ...options,
    'onUpdate:nodes': items => { props.nodes = items },
  })
  resize(400, 300)
  tree(root).find(el => el.tag === 'section')!.focus = () => {}
  const item = (index: number) => tree(root).filter(el => el.props.class?.split(' ').includes('mvf__node'))[index]
  const event = { button: 0, pointerId: 1, isPrimary: true, clientX: 0, clientY: 0 }
  const select = (index: number) => item(index).props.onPointerdown({ ...event, ctrlKey: true })
  async function drag(x: number, y: number) {
    const node = item(0)
    node.props.onPointerdown({ ...event, currentTarget: node })
    node.props.onPointermove({ ...event, clientX: x, clientY: y })
    node.props.onPointerup({ ...event, type: 'pointerup' })
    await nextTick()
    return props.nodes.map(n => [n.x, n.y])
  }
  return { props, flow, select, drag, root, item, event, toolbar }
}

test('default drag is unbounded at half zoom and a rectangle is optional', async t => {
  const { props, drag } = dragFixture(t, { maxZoom: 0.5 })
  await nextTick()
  assert.deepEqual(await drag(500, -200), [[1010, -380], [140, 90]])
  props.nodeBounds = { x: 0, y: 0, width: 400, height: 300 }
  await nextTick()
  assert.deepEqual(await drag(10, -10), [[1010, -380], [140, 90]])
  assert.deepEqual(await drag(-20, 20), [[970, -340], [140, 90]])
  props.nodeBounds = undefined
  await nextTick()
  assert.deepEqual(await drag(10, -10), [[990, -360], [140, 90]])
})

test('default drag pans continuously at corners and compensates the selection at half zoom', async t => {
  let frame: FrameRequestCallback | undefined
  browserMocks.requestAnimationFrame = (callback: FrameRequestCallback) => {
    frame = callback
    return 1
  }
  browserMocks.cancelAnimationFrame = () => { frame = undefined }
  t.after(() => { delete browserMocks.requestAnimationFrame; delete browserMocks.cancelAnimationFrame })
  const { root, props, item, event, select, flow } = dragFixture(t, { maxZoom: 0.5 })
  tree(root).find(el => el.tag === 'section')!.getBoundingClientRect = () => ({
    left: 100, top: 50, width: 400, height: 300,
  })
  await nextTick()
  select(0)
  select(1)
  const node = item(0)
  node.props.onPointerdown({ ...event, currentTarget: node, clientX: 120, clientY: 70 })
  const move = (clientX: number, clientY: number) => node.props.onPointermove({ ...event, clientX, clientY })
  move(490, 60)
  frame!(100)
  await nextTick()
  const first = flow.getViewport()
  frame!(116)
  await nextTick()
  const { x, y } = flow.getViewport()
  assert.ok(x < first.x && y > first.y)
  const [a, b] = props.nodes
  assert.ok(Math.abs(a.x * 0.5 + x - 375) < 1e-8)
  assert.ok(Math.abs(a.y * 0.5 + y) < 1e-8)
  assert.ok(Math.abs(b.x - a.x - 130) < 1e-8)
  assert.ok(Math.abs(b.y - a.y - 70) < 1e-8)
  move(300, 200)
  assert.equal(frame, undefined)
  move(540, 200)
  assert.ok(frame)
  node.props.onPointerup({ ...event, type: 'pointerup' })
  assert.equal(frame, undefined)
  props.autoPanOnNodeDrag = false
  await nextTick()
  node.props.onPointerdown({ ...event, currentTarget: node })
  move(540, 200)
  assert.equal(frame, undefined)
  node.props.onPointercancel(event)
})

test('edge pan stops at the rectangle and keeps the D3 wheel anchor in sync', async t => {
  let frame: FrameRequestCallback | undefined
  browserMocks.requestAnimationFrame = (callback: FrameRequestCallback) => { frame = callback; return 1 }
  browserMocks.cancelAnimationFrame = () => { frame = undefined }
  t.after(() => { delete browserMocks.requestAnimationFrame; delete browserMocks.cancelAnimationFrame })
  const { root, props, item, event, flow } = dragFixture(t, {
    nodeBounds: { x: 0, y: 0, width: 508, height: 300 },
  })
  const canvas = tree(root).find(el => el.tag === 'section')!
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 })
  const node = item(0)
  node.props.onPointerdown({ ...event, currentTarget: node, clientX: 15, clientY: 50 })
  node.props.onPointermove({ ...event, clientX: 405, clientY: 50 })
  frame!(100)
  await nextTick()
  assert.equal(props.nodes[0].x, 410)
  assert.equal(flow.getViewport().x, -10)
  const next = frame!
  frame = undefined
  next(116)
  assert.equal(frame, undefined)
  node.props.onPointercancel(event)
  wheel(canvas, { clientX: 50, clientY: 20, deltaY: -500 })
  assert.deepEqual(flow.getViewport(), { x: -70, y: -20, zoom: 2 })
})

test('custom world bounds constrain the whole selection after fitting', async t => {
  const { select, drag } = dragFixture(t, {
    fitView: true, nodeBounds: { x: -100, y: -60, width: 800, height: 600 },
  })
  await nextTick()
  select(0)
  select(1)
  assert.deepEqual(await drag(1000, 1000), [[472, 418], [602, 488]])
  assert.deepEqual(await drag(-1000, -1000), [[-100, -60], [30, 10]])
})

test('read-only permits inspection and panning while blocking canvas edits', async t => {
  const blocked = () => assert.fail('unexpected edit')
  const { props, drag, root, item, event, toolbar, flow } = dragFixture(t, {
    readOnly: true, placingNode: true, edges: [{ source: 'a', target: 'b', label: 'label' }],
    onPlace: blocked, onNodeDblclick: blocked, onEdgeDblclick: blocked, 'onUpdate:edges': blocked,
  })
  await nextTick()
  await drag(60, 20)
  assert.equal(props.nodes[0].x, 10)
  assert.match(item(0).props.class!, /mvf__node--selected/)
  assert.equal(toolbar().canDelete, false)
  toolbar().deleteSelection()
  item(0).props.onDblclick()
  const canvas = tree(root).find(el => el.tag === 'section')!
  const pointer = { ...event, currentTarget: canvas, target: canvas, stopPropagation() {}, preventDefault() {} }
  canvas.props.onKeydown({ ...pointer, key: 'Delete' })
  assert.equal(props.nodes.length, 2)
  tree(root).find(el => el.props.class === 'mvf__edge')!.props.onDblclick(pointer)
  const port = tree(root).find(el => el.props.class === 'mvf__handle mvf__handle--source')!
  port.props.onPointerdown(pointer)
  await nextTick()
  assert.equal(toolbar().busy, false)
  canvas.props.onPointerdown(pointer)
  canvas.props.onPointermove({ ...pointer, clientX: 40 })
  canvas.props.onPointerup(pointer)
  await nextTick()
  assert.match(tree(root).find(el => el.props.class === 'mvf__viewport')!.props.style.transform, /40px/)
  flow.fitView()
  await nextTick()
  assert.equal(toolbar().busy, false)
})

test('selection is independent from dragging and connecting', async t => {
  const { props, drag, root, item, event, toolbar } = dragFixture(t, {
    nodesDraggable: false, nodesConnectable: false,
  })
  await nextTick()
  await drag(10, 10)
  assert.equal(props.nodes[0].x, 10)
  assert.equal(toolbar().canDelete, true)
  const port = tree(root).find(el => el.props.class === 'mvf__handle mvf__handle--source')!
  const pointer = { ...event, currentTarget: port, stopPropagation() {} }
  port.props.onPointerdown(pointer)
  await nextTick()
  assert.equal(toolbar().busy, false)
  props.elementsSelectable = false
  props.nodesDraggable = true
  props.nodesConnectable = true
  await nextTick()
  assert.equal(toolbar().canDelete, false)
  assert.deepEqual(await drag(20, 10), [[30, 30], [140, 90]])
  assert.doesNotMatch(item(0).props.class!, /mvf__node--selected/)
  port.props.onPointerdown(pointer)
  await nextTick()
  assert.equal(toolbar().busy, true)
  props.nodesConnectable = false
  await nextTick()
  assert.equal(toolbar().busy, false)
  port.props.onPointerup(pointer)
  item(0).props.onPointerdown({ ...event, currentTarget: item(0) })
  props.readOnly = true
  await nextTick()
  item(0).props.onPointermove({ ...event, clientX: 90 })
  assert.equal(props.nodes[0].x, 30)
  assert.equal(toolbar().busy, false)
})

test('click, group drag and deletion report final payloads without duplicate selection events', async t => {
  const events: (string | number)[][] = []
  const selections: FlowSelection[] = []
  const { item, event, drag, select, toolbar, root, props } = dragFixture(t, {
    edges: [{ source: 'a', target: 'b', label: 'go' }],
    onNodeClick: node => events.push(['click', node.id]),
    onNodeDragStart: data => events.push(['start', data.node.x]),
    onNodeDrag: data => events.push(['move', data.node.x]),
    onNodeDragStop: data => events.push(['stop', ...data.nodes.map(node => node.x)]),
    onSelectionChange: data => selections.push(data),
    onDelete: data => events.push(['delete', data.nodes.length, data.edges.length]),
    'onUpdate:edges': edges => { props.edges = edges },
  })
  await nextTick()
  const up = { ...event, type: 'pointerup' }
  item(0).props.onPointerdown({ ...event, currentTarget: item(0) })
  item(0).props.onPointerup(up)
  item(0).props.onClick(event)
  await nextTick()
  select(1)
  await nextTick()
  assert.deepEqual(selections.map(s => s.nodes.length), [1, 2])
  await drag(20, 10)
  item(0).props.onClick(event)
  item(0).props.onLostpointercapture(up)
  assert.deepEqual(events, [['click', 'a'], ['start', 10], ['move', 30], ['stop', 30, 160]])
  assert.equal(selections.length, 2)
  toolbar().deleteSelection()
  await nextTick()
  assert.deepEqual(events.at(-1), ['delete', 2, 1])
  assert.deepEqual(selections.at(-1), { nodes: [], edges: [] })
  assert.equal(tree(root).some(el => el.props.class === 'mvf__edge-hit'), false)
})

test('canvas clicks use world coordinates and edge labels share edge click events', async t => {
  const clicks: (Point | string | undefined)[] = []
  const views: Viewport[] = []
  const { root, event } = dragFixture(t, {
    readOnly: true,
    edges: [{ source: 'a', target: 'b', label: 'go' }],
    onCanvasClick: point => clicks.push(point),
    onCanvasDblclick: point => clicks.push(point),
    onViewportChange: view => views.push(view),
    onEdgeClick: edge => clicks.push(edge.label),
  })
  await nextTick()
  const canvas = tree(root).find(el => el.tag === 'section')!
  const pointer = { ...event, target: canvas, currentTarget: canvas, type: 'pointerup' }
  canvas.props.onPointerdown(pointer)
  canvas.props.onPointermove({ ...pointer, clientX: 10 })
  canvas.props.onPointerup(pointer)
  canvas.props.onClick(pointer)
  await nextTick()
  assert.deepEqual(views, [{ x: 10, y: 0, zoom: 1 }])
  assert.equal(clicks.length, 0)
  canvas.props.onPointerdown(pointer)
  canvas.props.onPointerup(pointer)
  canvas.props.onClick(pointer)
  canvas.props.onDblclick(pointer)
  for (const cls of ['mvf__edge-label', 'mvf__edge']) tree(root).find(el => el.props.class === cls)!.props.onClick(event)
  assert.deepEqual(clicks, [{ x: -10, y: 0 }, { x: -10, y: 0 }, 'go', 'go'])
})

test('marquee selection reports nodes and enclosed edges once, then clears when disabled', async t => {
  const changes: FlowSelection[] = []
  const { root, props, event } = dragFixture(t, {
    edges: [{ source: 'a', target: 'b' }],
    onSelectionChange: data => changes.push(data),
  })
  await nextTick()
  const canvas = tree(root).find(el => el.tag === 'section')!
  const pointer = { ...event, shiftKey: true, target: canvas, currentTarget: canvas }
  canvas.props.onPointerdown(pointer)
  canvas.props.onPointerup({ ...pointer, type: 'pointerup', clientX: 300, clientY: 200 })
  await nextTick()
  assert.deepEqual(changes, [{ nodes: props.nodes, edges: props.edges }])
  props.elementsSelectable = false
  await nextTick()
  assert.deepEqual(changes[1], { nodes: [], edges: [] })
})

test('beforeDelete covers incident edges, vetoes keyboard deletion and prevents stale approval', async t => {
  const requests: FlowSelection[] = []
  const deleted: FlowSelection[] = []
  let resolve!: (approved: boolean) => void
  const { select, root, props, toolbar } = dragFixture(t, {
    edges: [{ source: 'a', target: 'b' }],
    'onUpdate:edges': value => { props.edges = value },
    beforeDelete: data => {
      requests.push(data)
      return new Promise<boolean>(done => { resolve = done })
    },
    onDelete: data => deleted.push(data),
  })
  select(0)
  await nextTick()
  const canvas = tree(root).find(el => el.tag === 'section')!
  canvas.props.onKeydown({ key: 'Delete', currentTarget: canvas, target: canvas, preventDefault() {} })
  toolbar().deleteSelection()
  assert.equal(requests.length, 1)
  assert.deepEqual(requests[0], { nodes: [props.nodes[0]], edges: props.edges })
  resolve(false)
  await nextTick()
  assert.equal(props.nodes.length, 2)
  const stale = toolbar().deleteSelection()
  props.edges.push({ source: 'b', target: 'a' })
  resolve(true)
  await stale
  assert.equal(deleted.length, 0)
  assert.equal(props.edges.length, 2)
  const confirmed = toolbar().deleteSelection()
  resolve(true)
  await confirmed
  assert.equal(deleted.length, 1)
  assert.equal(props.nodes.length, 1)
  assert.equal(props.edges.length, 0)
})

test('beforeSelect evaluates the complete proposal and preserves selection on rejection', async t => {
  const changes: FlowSelection[] = []
  const { select, item, root, event, props } = dragFixture(t, {
    beforeSelect: ({ nodes }) => nodes.length === 1,
    onSelectionChange: value => changes.push(value),
  })
  select(0)
  await nextTick()
  select(1)
  await nextTick()
  const canvas = tree(root).find(el => el.tag === 'section')!
  const pointer = { ...event, currentTarget: canvas, target: canvas }
  canvas.props.onPointerdown({ ...pointer, shiftKey: true })
  canvas.props.onPointerup({ ...pointer, type: 'pointerup', clientX: 350, clientY: 250 })
  await nextTick()
  assert.equal(changes.length, 1)
  assert.match(item(0).props.class!, /mvf__node--selected/)
  props.beforeSelect = async () => false
  await nextTick()
  item(1).props.onPointerdown({ ...event, currentTarget: item(1) })
  await nextTick()
  await nextTick()
  assert.equal(changes.length, 1)
  assert.match(item(0).props.class!, /mvf__node--selected/)
})

test('beforeDrag runs once, tracks latest movement and discards late approval', async t => {
  let resolve!: (approved: boolean) => void
  let count = 0
  const starts: NodeDrag[] = []
  const { props, item, event, drag } = dragFixture(t, {
    beforeDrag: () => {
      count++
      return new Promise<boolean>(done => { resolve = done })
    },
    onNodeDragStart: data => starts.push(data),
  })
  await drag(10, 20)
  resolve(true)
  await nextTick()
  assert.equal(starts.length, 0)
  const node = item(0)
  node.props.onPointerdown({ ...event, currentTarget: node })
  node.props.onPointermove({ ...event, clientX: 10 })
  node.props.onPointermove({ ...event, clientX: 50 })
  assert.equal(props.nodes[0].x, 10)
  resolve(true)
  await nextTick()
  node.props.onPointerup({ ...event, type: 'pointerup' })
  assert.equal(count, 2)
  assert.equal(starts.length, 1)
  assert.equal(props.nodes[0].x, 60)
  props.beforeDrag = () => false
  await nextTick()
  await drag(20, 10)
  assert.equal(props.nodes[0].x, 60)
})

test('beforeConnect rejects invalid approvals and only commits once after async approval', async t => {
  const completed: FlowEdge[] = []
  const ended: (FlowEdge | null)[] = []
  const requests: FlowEdge[] = []
  let resolve!: (approved: boolean) => void
  const { root, event, props } = dragFixture(t, {
    beforeConnect: edge => {
      requests.push(edge)
      return new Promise<boolean>(done => { resolve = done })
    },
    'onUpdate:edges': edges => { props.edges = edges },
    onConnect: edge => completed.push(edge),
    onConnectEnd: edge => ended.push(edge),
  })
  const canvas = tree(root).find(el => el.tag === 'section')!
  browserMocks.document = { elementFromPoint: () => ({ closest: () => ({
    closest: () => canvas, dataset: { mvfInput: 'b' },
  }) }) }
  t.after(() => { delete browserMocks.document })
  const port = tree(root).find(el => el.props.class === 'mvf__handle mvf__handle--source')!
  function connect() {
    const pointer = { ...event, currentTarget: port, stopPropagation() {} }
    port.props.onPointerdown(pointer)
    port.props.onPointerup(pointer)
    port.props.onLostpointercapture(pointer)
  }
  connect()
  assert.deepEqual(requests, [{ source: 'a', target: 'b' }])
  assert.equal(props.edges.length, 0)
  resolve(false)
  await nextTick()
  connect()
  props.readOnly = true
  await nextTick()
  resolve(true)
  await nextTick()
  props.readOnly = false
  props.beforeConnect = async () => { throw new Error('rejected') }
  await nextTick()
  connect()
  await nextTick()
  assert.deepEqual(ended, [null, null, null])
  assert.equal(completed.length, 0)
  props.beforeConnect = async () => true
  await nextTick()
  connect()
  await nextTick()
  assert.deepEqual(props.edges, [{ source: 'a', target: 'b' }])
  assert.deepEqual(completed, props.edges)
  assert.equal(ended.length, 4)
})

function apiFixture(t: TestContext, options: Options = {}) {
  const fixture = mount(t, {
    'onUpdate:nodes': nodes => { fixture.props.nodes = nodes },
    'onUpdate:edges': edges => { fixture.props.edges = edges },
    ...options,
  })
  return fixture
}

test('ref API serializes graph writes and supports ID and endpoint lookups', async t => {
  const { flow, props } = apiFixture(t)
  const a = { id: 'a', x: 0, y: 0 }
  const b = { id: 'b', x: 200, y: 100 }
  const edge = { id: 'link', source: 'a', target: 'b' }
  assert.deepEqual(await Promise.all([flow.addNode(a), flow.addNode(b), flow.addEdge(edge)]), [true, true, true])
  assert.deepEqual(flow.getNodes(), [a, b])
  assert.deepEqual(flow.getEdge('link'), edge)
  assert.equal(await flow.updateNode('a', { label: 'Start', x: 40 }), true)
  assert.equal(flow.getNode('a')!.x, 40)
  assert.equal(props.nodes[0].label, 'Start')
  assert.equal(await flow.updateEdge('link', { label: 'Submit' }), true)
  assert.equal(flow.getEdge({ source: 'a', target: 'b' })!.label, 'Submit')
  assert.equal(await flow.updateEdge('link', { source: 'b', target: 'a' }), true)
  assert.equal(flow.getEdges()[0].target, 'a')
  assert.equal(await flow.removeEdge('link'), true)
  assert.equal(flow.getEdge('link'), undefined)
  assert.equal(await flow.addEdge({ source: 'a', target: 'b' }), true)
  assert.equal(await flow.removeEdge({ source: 'a', target: 'b' }), true)
  assert.equal(flow.getEdges().length, 0)
})

test('ref API guards data and cascades only approved deletions', async t => {
  const deleted: FlowSelection[] = []
  const { flow, props } = apiFixture(t, {
    nodes: [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 200, y: 100 }],
    beforeConnect: async edge => edge.target !== 'a',
    beforeDelete: () => false,
    onDelete: payload => deleted.push(payload),
  })
  assert.equal(await flow.addNode({ id: 'a', x: 1, y: 2 }), false)
  assert.equal(await Reflect.apply(flow.updateNode, flow, ['a', { id: 'new' }]), false)
  assert.equal(await flow.updateNode('a', { x: NaN }), false)
  assert.equal(await flow.removeNode('missing'), false)
  const edge = { id: 'e', source: 'a', target: 'b' }
  assert.equal(await flow.addEdge({ ...edge, target: 'missing' }), false)
  assert.equal(await flow.addEdge({ ...edge, sourceHandle: 'missing' }), false)
  assert.equal(await flow.addEdge(edge), true)
  assert.equal(await flow.addEdge({ ...edge, id: 'duplicate' }), false)
  assert.equal(await flow.updateEdge('e', { source: 'b', target: 'a' }), false)
  assert.equal(await flow.removeNode('a'), false)
  assert.deepEqual(flow.getEdges(), [edge])
  props.beforeDelete = async data => data.edges.length === 1
  await nextTick()
  assert.equal(await flow.removeNode('a'), true)
  assert.equal(flow.getNode('a'), undefined)
  assert.equal(props.edges.length, 0)
  assert.deepEqual(deleted[0].edges, [edge])
})

test('read-only blocks API writes but allows clamped viewport controls', async t => {
  const { flow, resize } = apiFixture(t, { readOnly: true })
  resize(800, 600)
  await nextTick()
  assert.equal(await flow.addNode({ id: 'a', x: 0, y: 0 }), false)
  flow.setViewport({ x: 10, y: 20, zoom: 5 })
  assert.deepEqual(flow.getViewport(), { x: 10, y: 20, zoom: 2 })
  flow.panBy(-10, -20)
  assert.deepEqual(flow.getViewport(), { x: 0, y: 0, zoom: 2 })
  flow.setCenter(100, 50, 1)
  assert.deepEqual(flow.getViewport(), { x: 300, y: 250, zoom: 1 })
  flow.zoomIn()
  assert.deepEqual(flow.getViewport(), { x: 280, y: 240, zoom: 1.2 })
  flow.zoomOut()
  assert.equal(flow.getViewport().zoom, 1)
  flow.zoomTo(0.01)
  assert.deepEqual(flow.getViewport(), { x: 350, y: 275, zoom: 0.5 })
  flow.resetView()
  assert.deepEqual(flow.getViewport(), { x: 0, y: 0, zoom: 1 })
})

test('API releases the queue when a stale deletion dialog remains open', { timeout: 1500 }, async t => {
  let started!: () => void
  const open = new Promise<void>(resolve => { started = resolve })
  const { props, flow } = apiFixture(t, {
    nodes: [{ id: 'a', x: 0, y: 0 }],
    beforeDelete: () => {
      started()
      return new Promise<boolean>(() => {})
    },
  })
  const removal = flow.removeNode('a')
  await open
  props.nodes[0].x = 50
  assert.equal(await removal, false)
  assert.equal(await flow.updateNode('a', { y: 10 }), true)
  assert.deepEqual(flow.getNode('a'), { id: 'a', x: 50, y: 10 })
})

test('coordinate methods use the current viewport and canvas inner edge even before render', t => {
  const { flow, root } = mount(t, { readOnly: true })
  const canvas = tree(root).find(el => el.tag === 'section')!
  Object.assign(canvas, { clientLeft: 1, clientTop: 2 })
  let top = 40
  canvas.getBoundingClientRect = () => ({ left: 100, top })
  flow.setViewport({ x: 20, y: -10, zoom: 1.5 })
  const point = { x: -12, y: 3.5 }
  const client = { x: 103, y: 37.25 }
  assert.deepEqual(flow.flowToScreenPosition(point), client)
  assert.deepEqual(flow.screenToFlowPosition(client), point)

  top -= 80
  assert.deepEqual(flow.flowToScreenPosition(point), { x: 103, y: -42.75 })
  flow.setViewport({ x: -5, y: 12, zoom: 0.7 })
  const result = flow.screenToFlowPosition(flow.flowToScreenPosition(point))
  assert.ok(Math.abs(result.x - point.x) < 1e-10 && Math.abs(result.y - point.y) < 1e-10)
})

test('node overrides work with global selection and dragging disabled, except in read-only mode', async t => {
  const { props, drag, item, toolbar, flow } = dragFixture(t, {
    elementsSelectable: false, nodesDraggable: false,
    nodes: [{ id: 'a', x: 10, y: 20, draggable: true, selectable: true, deletable: false }],
  })
  assert.deepEqual(await drag(30, 20), [[40, 40]])
  assert.match(item(0).props.class!, /mvf__node--selected/)
  assert.equal(toolbar().canDelete, false)
  assert.equal(await flow.removeNode('a'), false)
  props.readOnly = true
  props.nodes[0].selectable = false
  await nextTick()
  assert.deepEqual(await drag(30, 20), [[40, 40]])
  assert.doesNotMatch(item(0).props.class!, /mvf__node--selected/)
})

test('group drag and deletion filter permissions independently before hooks', async t => {
  const actions: string[][] = []
  const { props, drag, select, toolbar, item } = dragFixture(t, {
    nodes: [
      { id: 'a', x: 10, y: 20, deletable: false },
      { id: 'b', x: 140, y: 90, draggable: false },
      { id: 'c', x: 300, y: 0, selectable: false },
    ],
    edges: [{ source: 'a', target: 'b' }, { source: 'a', target: 'c' }],
    'onUpdate:edges': edges => { props.edges = edges },
    beforeDrag: ({ nodes }) => { actions.push(nodes.map(n => n.id)); return true },
    beforeDelete: ({ nodes }) => { actions.push(nodes.map(n => n.id)); return true },
  })
  select(0)
  select(1)
  select(2)
  assert.deepEqual(await drag(20, 10), [[30, 30], [140, 90], [300, 0]])
  await toolbar().deleteSelection()
  await nextTick()
  assert.deepEqual(actions, [['a'], ['b']])
  assert.deepEqual(props.nodes.map(n => n.id), ['a', 'c'])
  assert.deepEqual(props.edges, [{ source: 'a', target: 'c' }])
  assert.match(item(0).props.class!, /mvf__node--selected/)
  assert.equal(toolbar().canDelete, false)
})

test('marquee respects node overrides without enabling edge selection', async t => {
  const { root, event, props, item, toolbar } = dragFixture(t, {
    elementsSelectable: false,
    nodes: [
      { id: 'a', x: 10, y: 20, selectable: true, deletable: false },
      { id: 'b', x: 140, y: 90, selectable: true, deletable: false },
      { id: 'c', x: 250, y: 90 },
    ],
    edges: [{ source: 'a', target: 'b' }],
  })
  const canvas = tree(root).find(el => el.tag === 'section')!
  const pointer = { ...event, target: canvas, currentTarget: canvas, shiftKey: true }
  canvas.props.onPointerdown(pointer)
  canvas.props.onPointerup({ ...pointer, clientX: 400, clientY: 200, type: 'pointerup' })
  await nextTick()
  assert.match(item(0).props.class!, /mvf__node--selected/)
  assert.match(item(1).props.class!, /mvf__node--selected/)
  assert.doesNotMatch(item(2).props.class!, /mvf__node--selected/)
  assert.equal(toolbar().canDelete, false)
  props.nodes[0].selectable = false
  await nextTick()
  assert.doesNotMatch(item(0).props.class!, /mvf__node--selected/)
})

test('connection gestures check both nodes and cancel when the source is locked', async t => {
  const { root, event, props, toolbar } = dragFixture(t, {
    nodesConnectable: false,
    'onUpdate:edges': edges => { props.edges = edges },
  })
  const canvas = tree(root).find(el => el.tag === 'section')!
  browserMocks.document = { elementFromPoint: () => ({ closest: () => ({
    closest: () => canvas, dataset: { mvfInput: 'b' },
  }) }) }
  t.after(() => { delete browserMocks.document })
  const port = tree(root).find(el => el.props.class === 'mvf__handle mvf__handle--source')!
  const pointer = { ...event, currentTarget: port, stopPropagation() {} }
  props.nodes[0].connectable = true
  await nextTick()
  port.props.onPointerdown(pointer)
  await nextTick()
  assert.equal(toolbar().busy, true)
  port.props.onPointerup(pointer)
  assert.equal(props.edges.length, 0)
  props.nodes[1].connectable = true
  await nextTick()
  port.props.onPointerdown(pointer)
  props.nodes[0].connectable = false
  await nextTick()
  assert.equal(toolbar().busy, false)
  props.nodes[0].connectable = true
  await nextTick()
  port.props.onPointerdown(pointer)
  port.props.onPointerup(pointer)
  assert.equal(props.edges.length, 1)
})

test('dragging an unselectable node leaves previous selection in place and respects a live lock', async t => {
  const { props, drag, select, item, event, toolbar } = dragFixture(t)
  props.nodes[0].selectable = false
  await nextTick()
  select(1)
  assert.deepEqual(await drag(10, 15), [[20, 35], [140, 90]])
  assert.match(item(1).props.class!, /mvf__node--selected/)
  const node = item(0)
  node.props.onPointerdown({ ...event, currentTarget: node })
  props.nodes[0].draggable = false
  await nextTick()
  node.props.onPointermove({ ...event, clientX: 30 })
  assert.equal(toolbar().busy, false)
  assert.equal(props.nodes[0].x, 20)
})

test('node threshold uses screen distance and preserves clicks at half zoom', async t => {
  let clicks = 0
  const { drag, item } = dragFixture(t, { nodeDragThreshold: 5, maxZoom: 0.5, onNodeClick: () => clicks++ })
  await nextTick()
  assert.deepEqual((await drag(3, 4))[0], [10, 20])
  item(0).props.onClick({})
  assert.equal(clicks, 1)
  assert.deepEqual((await drag(6, 0))[0], [22, 20])
  item(0).props.onClick({})
  assert.equal(clicks, 1)
})

test('only a matching drag handle starts a drag and nodrag wins inside it', async t => {
  const { props, item, event } = dragFixture(t)
  props.nodes[0].dragHandle = '.title'
  await nextTick()
  const node = Object.assign(item(0), { contains: () => true })
  for (const area of ['body', 'nodrag', 'title']) {
    const target = { closest: (selector: string) =>
      selector === '.title' ? area !== 'body' : area === 'nodrag' }
    node.props.onPointerdown({ ...event, currentTarget: node, target })
    node.props.onPointermove({ ...event, clientX: 12 })
    node.props.onPointerup({ ...event, type: 'pointerup' })
    await nextTick()
    assert.equal(props.nodes[0].x, area === 'title' ? 22 : 10)
  }
})

test('snap uses world coordinates for drops, centered placement and group drag without a background', async t => {
  const places: Point[] = []
  const { flow, props, select, drag, root, event } = dragFixture(t, {
    snapToGrid: true, snapGrid: [20, 16], onPlace: point => places.push(point),
  })
  flow.setViewport({ x: 10, y: 8, zoom: 2 })
  assert.deepEqual(flow.screenToFlowPosition({ x: -65, y: 48 }), { x: -40, y: 16 })
  assert.deepEqual(flow.screenToFlowPosition({ x: 30, y: 48 }, { snapToGrid: false }), { x: 10, y: 20 })
  select(0)
  select(1)
  const result = await drag(48, 18)
  assert.deepEqual(result, [[40, 32], [170, 102]])
  props.placingNode = true
  await nextTick()
  const canvas = tree(root).find(el => el.tag === 'section')!
  canvas.props.onPointerdown({ ...event, target: canvas, currentTarget: canvas, clientX: 190, clientY: 120 })
  assert.deepEqual(places, [{ x: 40, y: 32 }])
})

test('pane threshold separates click from selection and configured buttons pan independently', async t => {
  const clicks: Point[] = []
  const { root, event, flow, item } = dragFixture(t, {
    selectionOnDrag: true, panOnDrag: [2], paneDragThreshold: 5, onCanvasClick: p => clicks.push(p),
  })
  const canvas = tree(root).find(el => el.tag === 'section')!
  const drag = (button: number, x: number, y: number) => {
    const start = { ...event, button, target: canvas, currentTarget: canvas, preventDefault() {} }
    const end = { ...start, clientX: x, clientY: y, type: 'pointerup' }
    canvas.props.onPointerdown(start)
    canvas.props.onPointermove(end)
    canvas.props.onPointerup(end)
    if (!button) canvas.props.onClick(end)
  }
  drag(0, 3, 4)
  drag(0, 120, 80)
  await nextTick()
  assert.deepEqual(clicks, [{ x: 3, y: 4 }])
  assert.match(item(0).props.class!, /--selected/)
  drag(1, 40, 10)
  drag(2, 3, 4)
  assert.equal(flow.getViewport().x, 0)
  drag(2, 50, 20)
  assert.deepEqual(flow.getViewport(), { x: 50, y: 20, zoom: 1 })
})

test('controlled viewport takes precedence over initial fit and emits requests without echo', async t => {
  const changes: Viewport[] = []
  const initial = { x: -10, y: 70, zoom: 1.25 }
  const { flow, resize, props } = mount(t, {
    nodes: [{ id: 'a', x: 0, y: 0 }], fitView: true,
    defaultViewport: { x: 1, y: 2, zoom: 2 }, viewport: initial,
    onViewportChange: view => changes.push(view),
  })
  resize(600, 400)
  await nextTick()
  assert.deepEqual(flow.getViewport(), initial)
  flow.panBy(20, -20)
  await nextTick()
  assert.deepEqual(flow.getViewport(), initial)
  assert.deepEqual(changes, [{ x: 10, y: 50, zoom: 1.25 }])
  props.viewport = changes[0]
  await nextTick()
  assert.deepEqual(flow.getViewport(), changes[0])
  assert.equal(changes.length, 1)
})

test('world extent limits initial viewport, API, wheel and resize and centers a smaller world', async t => {
  const { flow, resize, root, props } = mount(t, {
    defaultViewport: { x: -40, y: -10, zoom: 1 }, translateExtent: [[0, 0], [600, 400]],
  })
  resize(400, 300)
  assert.deepEqual(flow.getViewport(), { x: -40, y: -10, zoom: 1 })
  flow.panBy(-800, 50)
  assert.deepEqual(flow.getViewport(), { x: -200, y: 0, zoom: 1 })
  const canvas = tree(root).find(el => el.tag === 'section')!
  wheel(canvas, { deltaY: 500 })
  assert.deepEqual(flow.getViewport(), { x: 50, y: 50, zoom: 0.5 })
  resize(800, 600)
  assert.deepEqual(flow.getViewport(), { x: 250, y: 200, zoom: 0.5 })
  props.translateExtent = undefined
  await nextTick()
  flow.resetView()
  assert.deepEqual(flow.getViewport(), { x: 0, y: 0, zoom: 1 })
})

test('wheel mode, speed, activation modifier and returning scroll to the page', async t => {
  const { flow, props, root } = mount(t, {
    panOnScroll: true, panOnScrollSpeed: 2, panOnScrollMode: 'horizontal', zoomActivationKeyCode: 'Alt',
  })
  const canvas = tree(root).find(el => el.tag === 'section')!
  wheel(canvas, { deltaY: 8 })
  assert.deepEqual(flow.getViewport(), { x: -16, y: 0, zoom: 1 })
  props.panOnScrollMode = 'vertical'
  await nextTick()
  wheel(canvas, { deltaY: 2, deltaX: 5, deltaMode: 1 })
  assert.deepEqual(flow.getViewport(), { x: -16, y: -64, zoom: 1 })
  wheel(canvas, { deltaY: -500, altKey: true })
  assert.equal(flow.getViewport().zoom, 2)
  props.panOnScroll = props.zoomOnScroll = props.preventScrolling = false
  await nextTick()
  const event = Object.assign(new Event('wheel', { cancelable: true }), { deltaY: 500 })
  canvas.dispatchEvent(event)
  assert.equal(event.defaultPrevented, false)
  assert.equal(flow.getViewport().zoom, 2)
})

test('fit supports subsets, hidden nodes, per-side padding and a per-call zoom floor', async t => {
  const { flow, resize, root } = mount(t, {
    nodes: [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 302, y: 148 }, { id: 'c', x: 902, y: 0, hidden: true }],
    edges: [{ source: 'a', target: 'c' }],
  })
  resize(600, 400)
  await nextTick()
  assert.equal(tree(root).some(el => el.props.class === 'mvf__edge'), false)
  assert.equal(flow.getNodesBounds()?.width, 400)
  assert.equal(flow.getNodesBounds(['missing']), null)
  assert.equal(flow.getNodesBounds([{ id: 'c' }], { includeHiddenNodes: true })?.x, 902)
  assert.equal(flow.fitView({ nodes: ['c'] }), false)
  assert.ok(flow.fitView({ nodes: ['a', 'b'], padding: { left: 120, right: 80, top: 40 } }))
  assert.deepEqual(flow.getViewport(), { x: 120, y: 120, zoom: 1 })
  assert.ok(flow.fitView({ includeHiddenNodes: true, minZoom: 0.8 }))
  assert.equal(flow.getViewport().zoom, 0.8)
  assert.ok(flow.fitBounds({ x: 100, y: 200, width: 200, height: 100 }, { maxZoom: 2 }))
  assert.deepEqual(flow.getViewport(), { x: -100, y: -300, zoom: 2 })
})

test('auto pan stops at translateExtent without drifting away from the dragged pointer', async t => {
  let frame: FrameRequestCallback | undefined
  browserMocks.requestAnimationFrame = (callback: FrameRequestCallback) => { frame = callback; return 1 }
  browserMocks.cancelAnimationFrame = () => { frame = undefined }
  t.after(() => { delete browserMocks.requestAnimationFrame; delete browserMocks.cancelAnimationFrame })
  const { root, props, item, event, flow } = dragFixture(t, { translateExtent: [[0, 0], [405, 300]] })
  const canvas = tree(root).find(el => el.tag === 'section')!
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 })
  const node = item(0)
  node.props.onPointerdown({ ...event, currentTarget: node, clientX: 15, clientY: 50 })
  node.props.onPointermove({ ...event, clientX: 405, clientY: 50 })
  frame!(100)
  await nextTick()
  assert.equal(flow.getViewport().x, -5)
  assert.equal(props.nodes[0].x, 405)
  const last = frame!
  frame = undefined
  last(116)
  await nextTick()
  assert.equal(frame, undefined)
  assert.equal(props.nodes[0].x, 405)
  node.props.onPointerup({ ...event, type: 'pointerup' })
})

test('initial fit overrides default viewport and waits only for the requested nodes', async t => {
  const { flow, resize, props } = mount(t, {
    nodes: [{ id: 'other', x: 100, y: 0 }], defaultViewport: { x: -30, y: 20, zoom: 2 },
    fitView: true, fitViewOptions: { nodes: ['one'] },
  })
  resize(400, 300)
  await nextTick()
  assert.equal(flow.getViewport().zoom, 2)
  props.nodes.push({ id: 'one', x: 0, y: 0 })
  await nextTick()
  assert.deepEqual(flow.getViewport(), { x: 151, y: 124, zoom: 1 })
  resize(300, 250)
  assert.deepEqual(flow.getViewport(), { x: 151, y: 124, zoom: 1 })
})
