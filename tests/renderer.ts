import { createRenderer, markRaw } from 'vue'

export type ResizeCallback = (entries: { contentRect: { width: number; height: number } }[]) => void
export const browserMocks: Partial<Record<'document' | 'ResizeObserver' | 'requestAnimationFrame' | 'cancelAnimationFrame', unknown>> = globalThis

interface TestElement extends EventTarget {
  tag: string
  children: TestElement[]
  parent?: TestElement
  text?: string
  props: {
    [key: string]: unknown
    [key: `on${string}`]: (event?: unknown) => void
    class?: string
    style: Record<string, string>
    d: string
  }
  focus(): void
  getBoundingClientRect(): { left: number; top: number }
  setPointerCapture(): void
}

export function element(tag: string): TestElement {
  return markRaw(Object.assign(new EventTarget(), {
    clientLeft: 0, clientTop: 0,
    tag, props: {} as TestElement['props'], children: [],
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    focus() {},
    setPointerCapture() {},
  }))
}

export const renderer = createRenderer<TestElement, TestElement>({
  createElement: element, createText: element, createComment: element,
  patchProp(el, key, prev, value) { el.props[key] = value },
  insert(el, parent, anchor) {
    const index = anchor ? parent.children.indexOf(anchor) : parent.children.length
    parent.children.splice(index, 0, el)
    el.parent = parent
  },
  remove(el) {
    if (el.parent) el.parent.children = el.parent.children.filter(child => child !== el)
  },
  parentNode: el => el.parent ?? null,
  nextSibling: el => el.parent?.children[el.parent.children.indexOf(el) + 1] ?? null,
  setText() {}, setElementText(el, text) { el.text = text },
})

export function tree(el: TestElement): TestElement[] {
  return [el, ...el.children.flatMap(tree)]
}
