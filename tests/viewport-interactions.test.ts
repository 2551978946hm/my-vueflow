import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { h, nextTick, ref, shallowReactive, type VNodeChild } from 'vue'
import { Controls, MiniMap, MyVueFlow } from 'my-vueflow'
import type { FlowNode, FlowOptions, MyVueFlowInstance, MyVueFlowListeners, Viewport } from 'my-vueflow'
import { browserMocks, element, renderer, tree, type ResizeCallback } from './renderer.ts'

function mount(t: TestContext, options: FlowOptions & MyVueFlowListeners = {}, slot?: () => VNodeChild) {
  let resize!: (width: number, height: number) => void
  browserMocks.ResizeObserver = class {
    constructor(callback: ResizeCallback) { resize = (width, height) => callback([{ contentRect: { width, height } }]) }
    observe() {}
    disconnect() {}
  }
  const root = element('root')
  const props = shallowReactive(options)
  const flow = ref<MyVueFlowInstance>()
  const nodes = [{ id: 'a', x: 500, y: 300 }]
  const app = renderer.createApp({
    render: () => h(MyVueFlow, { ...props, nodes, edges: [], ref: flow }, slot ? { default: slot } : {}),
  })
  app.mount(root)
  t.after(() => {
    app.unmount()
    delete browserMocks.ResizeObserver
  })
  const find = (name: string) => tree(root).find(el => el.tag === name || el.props.class?.split(' ').includes(name) || el.props.title === name)
  const canvas = find('section')!
  function touch(type: string, pointerId: number, clientX: number, clientY = 100) {
    const event = Object.assign(new Event(type), {
      pointerId, pointerType: 'touch', clientX, clientY, isPrimary: pointerId === 1, button: 0,
    })
    canvas.dispatchEvent(event)
    const name = `onPointer${type.slice(7)}` as const
    canvas.props[name]({ ...event, type, currentTarget: canvas, target: canvas })
  }
  function wheel(ctrlKey: boolean, deltaY: number) {
    const event = Object.assign(new Event('wheel', { cancelable: true }), {
      ctrlKey, deltaY, deltaMode: 0, clientX: 20, clientY: 10,
    })
    canvas.dispatchEvent(event)
    return event
  }
  return { flow: flow.value!, props, resize, find, canvas, touch, wheel }
}

function frames(t: TestContext) {
  let callback: FrameRequestCallback | undefined
  browserMocks.requestAnimationFrame = (next: FrameRequestCallback) => { callback = next; return 1 }
  browserMocks.cancelAnimationFrame = () => { callback = undefined }
  t.after(() => { delete browserMocks.requestAnimationFrame; delete browserMocks.cancelAnimationFrame })
  return (time: number) => {
    const frame = callback
    callback = undefined
    frame?.(time)
    return !!frame
  }
}

test('viewport initialization requires nonzero dimensions and emits once before the first API motion', t => {
  const events: string[] = []
  const { flow, resize } = mount(t, {
    onViewportInit: view => events.push('init ' + view.zoom),
    onViewportStart: (view, source) => events.push(source + ' start ' + view.zoom),
    onViewportChange: view => events.push('change ' + view.zoom),
    onViewportEnd: (view, source) => events.push(source + ' end ' + view.zoom),
  })
  resize(0, 200)
  assert.equal(flow.viewportInitialized, false)
  resize(400, 200)
  resize(500, 200)
  assert.equal(flow.viewportInitialized, true)
  flow.zoomTo(1.5)
  assert.deepEqual(events, ['init 1', 'api start 1', 'change 1.5', 'api end 1.5'])
})

test('two touches replace the single finger pan or marquee and cancel cleanly', async t => {
  const events: string[] = []
  const { flow, touch, props } = mount(t, {
    onViewportStart: (_, source) => events.push(source + ' start'),
    onViewportEnd: (_, source) => events.push(source + ' end'),
  })
  for (const selectionOnDrag of [false, true]) {
    props.selectionOnDrag = selectionOnDrag
    await nextTick()
    flow.resetView()
    events.length = 0
    touch('pointerdown', 1, 100)
    touch('pointerdown', 2, 200)
    touch('pointermove', 2, 300)
    assert.deepEqual(flow.getViewport(), { x: -100, y: -100, zoom: 2 })
    assert.equal(flow.zoomOut(), false)
    touch('pointercancel', 2, 300)
    touch('pointermove', 1, 200)
    touch('pointerup', 1, 200)
    assert.deepEqual(flow.getViewport(), { x: -100, y: -100, zoom: 2 })
    assert.deepEqual(events, ['gesture start', 'gesture end'])
  }
})

test('a second touch ends the active marquee once without committing the preview selection', async t => {
  const events: string[] = []
  const { find, touch } = mount(t, {
    selectionOnDrag: true,
    onSelectionStart: () => events.push('start'),
    onSelectionEnd: () => events.push('end'),
    onSelectionChange: () => events.push('change'),
  })
  touch('pointerdown', 1, 100)
  touch('pointermove', 1, 650, 400)
  await nextTick()
  assert.ok(find('mvf__node--selected'))
  touch('pointerdown', 2, 300)
  assert.deepEqual(events, ['start', 'end'])
  touch('pointerup', 2, 300)
  touch('pointerup', 1, 650, 400)
  await nextTick()
  assert.deepEqual(events, ['start', 'end'])
  assert.equal(find('mvf__node--selected'), undefined)
})

test('pinch consumes Ctrl-wheel without blocking page scroll, and disabling it releases Ctrl-wheel and multi-touch', async t => {
  const { flow, touch, props, wheel } = mount(t, {
    preventScrolling: false, zoomOnScroll: false, zoomActivationKeyCode: null,
  })
  assert.equal(wheel(false, -500).defaultPrevented, false)
  assert.equal(flow.getViewport().zoom, 1)
  assert.equal(wheel(true, -500).defaultPrevented, true)
  assert.equal(flow.getViewport().zoom, 2)
  props.zoomOnPinch = false
  await nextTick()
  assert.equal(wheel(true, 500).defaultPrevented, false)
  touch('pointerdown', 1, 100)
  touch('pointerdown', 2, 200)
  touch('pointermove', 2, 150)
  touch('pointerup', 2, 150)
  touch('pointerup', 1, 100)
  assert.equal(flow.getViewport().zoom, 2)
})

test('double click zoom is opt-in, leaves node editing alone and reports original pane coordinates', async t => {
  const clicks: number[] = []
  const { canvas, find, props, flow } = mount(t, { onCanvasDblclick: p => clicks.push(p.x) })
  const event = { target: canvas, currentTarget: canvas, clientX: 35, clientY: 70 }
  canvas.props.onDblclick(event)
  assert.equal(flow.getViewport().zoom, 1)
  props.zoomOnDoubleClick = true
  await nextTick()
  const node = find('mvf__node')!
  node.props.onDblclick(event)
  canvas.props.onDblclick({ ...event, target: node })
  assert.equal(flow.getViewport().zoom, 1)
  canvas.props.onDblclick(event)
  assert.deepEqual(clicks, [35, 35])
  assert.deepEqual(flow.getViewport(), { x: -35, y: -70, zoom: 2 })
})

test('wheel interrupts the live animation frame and a sequence emits one pair of gesture events', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const frame = frames(t)
  const events: string[] = []
  const { flow, wheel } = mount(t, {
    onViewportStart: (_, source) => events.push(source + ' start'),
    onViewportEnd: (_, source) => events.push(source + ' end'),
  })
  flow.setViewport({ x: 80, zoom: 1.8 }, { duration: 100, ease: t => t * t, interpolate: 'linear' })
  frame(0)
  frame(50)
  assert.deepEqual(flow.getViewport(), { x: 20, y: 0, zoom: 1.2 })
  wheel(false, -10)
  wheel(false, -10)
  assert.equal(frame(100), false)
  assert.equal(flow.getViewport().x, 20)
  assert.deepEqual(events, ['api start', 'api end', 'gesture start'])
  t.mock.timers.tick(150)
  assert.deepEqual(events, ['api start', 'api end', 'gesture start', 'gesture end'])
})

test('animation completion uses the current zoom and translation limits', async t => {
  const frame = frames(t)
  const { props, resize, flow } = mount(t)
  resize(400, 200)
  flow.setViewport({ x: -800, y: -400, zoom: 2 }, { duration: 100 })
  frame(0)
  props.maxZoom = 1.5
  props.translateExtent = [[0, 0], [600, 300]]
  await nextTick()
  frame(100)
  assert.deepEqual(flow.getViewport(), { x: -500, y: -250, zoom: 1.5 })
})

test('controlled fit view animation accepts frame echoes and external overrides', async t => {
  const frame = frames(t)
  const { props, resize, flow } = mount(t, {
    viewport: { x: 0, y: 0, zoom: 1 },
    onViewportChange(view: Viewport) { props.viewport = view },
  })
  resize(400, 200)
  flow.fitView({ duration: 100 })
  frame(0)
  frame(50)
  await nextTick()
  assert.ok(flow.getViewport().x < 0)
  frame(100)
  await nextTick()
  assert.deepEqual(flow.getViewport(), { x: -349, y: -226, zoom: 1 })
  flow.setCenter(100, 100, { zoom: 2, duration: 100 })
  frame(200)
  props.viewport = { x: 100, y: 50, zoom: 1 }
  await nextTick()
  assert.equal(frame(300), false)
  assert.deepEqual(flow.getViewport(), props.viewport)
})

test('MiniMap projects clicks and drags in world coordinates, respects bounds and custom styles', async t => {
  const events: string[] = []
  const { resize, find, flow } = mount(t, { translateExtent: [[0, 0], [800, 400]] }, () => h(MiniMap, {
    clickable: true, pannable: true, zoomable: true, width: 160, height: 90, offsetScale: 0,
    nodeColor: n => n.id === 'a' ? 'red' : undefined, maskColor: 'teal',
    onNodeClick: (n: FlowNode) => events.push(n.id), onClick: point => events.push(point.x + ',' + point.y),
  }))
  resize(400, 200)
  await nextTick()
  const svg = Object.assign(find('mvf-minimap')!, {
    getScreenCTM: () => ({ inverse: () => ({ a: 2, b: 0, c: 0, d: 2, e: -40, f: -20 }) }),
  })
  const node = find('mvf-minimap__node')!
  assert.equal(svg.props.viewBox, '0 0 598 352')
  assert.equal(svg.props.style.width, '160px')
  assert.equal(node.props.style.fill, 'red')
  assert.equal(find('mvf-minimap__viewport')!.props.style.fill, 'teal')
  const event = { button: 0, pointerId: 1, target: svg, currentTarget: svg, clientX: 270, clientY: 160 }
  node.props.onClick(event)
  svg.props.onClick(event)
  assert.deepEqual(events, ['a', '500,300'])
  assert.deepEqual(flow.getViewport(), { x: -300, y: -200, zoom: 1 })
  svg.props.onPointerdown(event)
  svg.props.onPointermove({ ...event, clientX: 400 })
  svg.props.onPointerup(event)
  svg.props.onClick(event)
  assert.equal(flow.getViewport().x, -400)
  assert.equal(events.length, 2)
  svg.props.onWheel({ ...event, deltaY: -100, stopPropagation() {}, preventDefault() {} })
  assert.deepEqual(flow.getViewport(), { x: -500, y: -260, zoom: 1.2 })
  await nextTick()
  assert.equal(find('mvf-minimap__viewport')!.props.x, 500 / 1.2)
})

test('Controls hide button groups and unlocking restores the previous interaction permissions', async t => {
  const events: boolean[] = []
  const { find, props, flow } = mount(t, { nodesDraggable: false }, () => h(Controls, {
    showInteractive: true, showZoom: false, showFitView: false, onInteractiveChange: (enabled: boolean) => events.push(enabled),
  }))
  assert.ok(!find('适应视图') && !find('缩小') && !find('放大'))
  find('锁定交互')!.props.onClick()
  await nextTick()
  assert.equal(await flow.addNode({ id: 'b', x: 0, y: 0 }), false)
  assert.equal(flow.zoomIn(), true)
  props.readOnly = true
  await nextTick()
  find('解锁交互')!.props.onClick()
  await nextTick()
  assert.deepEqual(events, [false, true])
  assert.equal(await flow.addNode({ id: 'b', x: 0, y: 0 }), false)
  assert.equal(find('mvf__node')!.props.style['--mvf-node-cursor'], 'pointer')
})
