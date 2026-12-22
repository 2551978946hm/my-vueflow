import type { BackgroundVariant, MyVueFlowInstance, PanelToggleProps } from 'my-vueflow'
import type { VNodeChild } from 'vue'
import type { TestContext } from 'node:test'
import type { ResizeCallback } from './renderer.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { h, ref, nextTick } from 'vue'
import { Background, Controls, MiniMap, MyVueFlow, Panel } from 'my-vueflow'
import { browserMocks, element, renderer, tree } from './renderer.ts'

function mount(t: TestContext, content?: () => VNodeChild) {
  browserMocks.ResizeObserver = class {
    notify: ResizeCallback
    constructor(notify: ResizeCallback) { this.notify = notify }
    observe() { this.notify([{ contentRect: { width: 600, height: 300 } }]) }
    disconnect() {}
  }
  const root = element('root')
  const flow = ref<MyVueFlowInstance | null>(null)
  const nodes = ref([{ id: 'a', x: 0, y: 0 }])
  const app = renderer.createApp({
    render: () => h(MyVueFlow, { ref: flow, nodes: nodes.value, edges: [], maxZoom: 1.2 },
      content ? { default: content } : {}),
  })
  app.mount(root)
  t.after(() => {
    app.unmount()
    delete browserMocks.ResizeObserver
  })
  const find = (name: string) => tree(root).find(el => el.props.class === name || el.tag === name)
  const button = (title: string) => tree(root).find(el => el.props.title === title)
  return { flow: flow.value!, nodes, find, button }
}

test('bare canvas has no background grid, controls or minimap', t => {
  const { find } = mount(t)
  for (const name of ['pattern', 'mvf-controls', 'mvf-minimap', 'mvf-panel']) assert.equal(find(name), undefined)
  assert.ok(find('mvf__node'))
})

test('background variants follow viewport and can be removed independently', async t => {
  const variant = ref<BackgroundVariant | null>('dots')
  const { find, flow } = mount(t, () => variant.value
    ? h(Background, { variant: variant.value, gap: 20, color: 'teal', size: 2 }) : null)
  assert.equal(find('circle')!.props.fill, 'teal')
  assert.equal(find('circle')!.props.r, 2)
  flow.setViewport({ x: 34, y: 5, zoom: 0.5 })
  await nextTick()
  assert.equal(find('pattern')!.props.width, 10)
  assert.equal(find('pattern')!.props.x, 4)
  assert.equal(find('pattern')!.props.y, 5)
  variant.value = 'lines'
  await nextTick()
  assert.equal(find('path')!.props.d, 'M 0 5 h 10 M 5 0 v 10')
  variant.value = 'cross'
  await nextTick()
  assert.equal(find('path')!.props.d, 'M 2.5 5 h 5 M 5 2.5 v 5')
  variant.value = null
  await nextTick()
  assert.equal(find('pattern'), undefined)
})

test('controls respect limits and minimap follows the viewport and selection', async t => {
  const { find, button, flow, nodes } = mount(t, () => [h(MiniMap), h(Controls, { position: 'top-left' })])
  await nextTick()
  assert.deepEqual(find('mvf-controls')!.props.style, { top: '12px', left: '12px' })
  assert.deepEqual(find('mvf-minimap')!.props.style, { bottom: '12px', right: '12px' })
  button('放大')!.props.onClick()
  await nextTick()
  assert.equal(flow.getViewport().zoom, 1.2)
  assert.equal(button('放大')!.props.disabled, true)
  assert.equal(find('mvf-minimap__viewport')!.props.width, 500)
  button('缩小')!.props.onClick()
  button('适应视图')!.props.onClick()
  await nextTick()
  assert.equal(find('mvf-minimap__viewport')!.props.x, -251)
  button('重置视图')!.props.onClick()
  assert.deepEqual(flow.getViewport(), { x: 0, y: 0, zoom: 1 })
  find('section')!.focus = () => {}
  find('mvf__node')!.props.onPointerdown({ button: 0, ctrlKey: true, isPrimary: true })
  await nextTick()
  assert.equal(find('mvf-minimap__node mvf-minimap__node--selected')!.props.width, 98)
  nodes.value = []
  await nextTick()
  assert.equal(button('适应视图')!.props.disabled, true)
  assert.equal(find('mvf-minimap__node mvf-minimap__node--selected'), undefined)
})

test('panels toggle independently and retain slot contents across viewport changes', async t => {
  const visible = ref(false)
  const { find, flow, button } = mount(t, () => [
    h(Panel, { position: 'left', visible: visible.value, 'onUpdate:visible': value => { visible.value = value } },
      () => h('input', { value: '审核' })),
    h(Panel, {}, () => h('strong', '流程')),
  ])
  const input = find('input')!
  assert.equal(input.parent!.props.hidden, true)
  button('展开左侧面板')!.props.onClick()
  await nextTick()
  assert.equal(visible.value, true)
  assert.equal(input.parent!.props.hidden, false)
  button('收起顶部面板')!.props.onClick()
  await nextTick()
  assert.equal(find('strong')!.parent!.props.hidden, true)
  assert.equal(visible.value, true)
  visible.value = false
  flow.setViewport({ x: 80, y: 70, zoom: 0.8 })
  await nextTick()
  assert.equal(input.parent!.props.hidden, true)
  assert.equal(find('input'), input)
  assert.equal(button('展开左侧面板')!.props['aria-expanded'], false)
})

test('custom panel styles and toggle slot support external control', async t => {
  const showToggle = ref(true)
  const visible = ref(true)
  const { find, button } = mount(t, () => h(Panel, {
    position: 'right', class: 'outer', contentClass: ['detail', { active: visible.value }],
    contentStyle: { display: 'grid', width: '160px' }, showToggle: showToggle.value,
    visible: visible.value, 'onUpdate:visible': value => { visible.value = value },
  }, {
    default: () => h('input'),
    toggle: ({ toggle, visible, position }: PanelToggleProps) =>
      h('button', { title: position, onClick: toggle }, visible ? '关闭' : '打开'),
  }))
  const content = find('input')!.parent!
  assert.match(content.parent!.props.class!, /outer/)
  assert.match(content.props.class!, /detail active/)
  assert.equal(content.props.style.width, '160px')
  assert.equal(button('收起右侧面板'), undefined)
  button('right')!.props.onClick()
  await nextTick()
  assert.equal(visible.value, false)
  assert.equal(content.props.style.display, 'none')
  assert.equal(button('right')!.text, '打开')
  showToggle.value = false
  visible.value = true
  await nextTick()
  assert.equal(find('button'), undefined)
  assert.equal(content.props.style.display, 'grid')
})

test('grid tracks the snapped world origin and unequal steps after zooming and panning', async t => {
  browserMocks.ResizeObserver = class { observe() {} disconnect() {} }
  const root = element('root')
  const app = renderer.createApp({ render: () => h(MyVueFlow, {
    nodes: [], edges: [], snapToGrid: true, snapGrid: [20, 16], defaultViewport: { x: -7, y: 11, zoom: 1.5 },
  }, { default: () => h(Background) }) })
  app.mount(root)
  t.after(() => { app.unmount(); delete browserMocks.ResizeObserver })
  await nextTick()
  const pattern = tree(root).find(el => el.tag === 'pattern')!.props
  const dot = tree(root).find(el => el.tag === 'circle')!.props
  assert.deepEqual([pattern.width, pattern.height], [30, 24])
  assert.equal(Number(pattern.x) + Number(dot.cx), -7)
  assert.equal(Number(pattern.y) + Number(dot.cy), 11)
})
