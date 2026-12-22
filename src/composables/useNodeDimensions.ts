import { onUnmounted, shallowReactive, watch, type Ref, type ObjectDirective } from 'vue'
import type { FlowNode, FlowOptions } from '../types.js'
import { defaultSize, type NodeSize } from '../core/geometry.js'

export function useNodeDimensions(props: FlowOptions, byId: Ref<Map<string, FlowNode>>) {
  function customRenderer(node: FlowNode) {
    const types = props.nodeTypes
    return types && node.type && Object.hasOwn(types, node.type) ? types[node.type] : undefined
  }

  const sizes = shallowReactive(new Map<string, NodeSize>())
  const ids = new WeakMap<Element, string>()
  let observer: ResizeObserver | undefined

  function measure(id: string, width: number, height: number) {
    if (!(width > 0 && height > 0)) return
    const previous = sizes.get(id)
    if (previous?.width !== width || previous.height !== height) sizes.set(id, { width, height })
  }

  function observe(el: HTMLElement, id?: string) {
    if (id === undefined) return
    observer ??= new ResizeObserver(entries => {
      for (const { target, contentRect, borderBoxSize } of entries) {
        const key = ids.get(target)
        const box = borderBoxSize?.[0]
        if (key !== undefined) measure(key, box?.inlineSize ?? contentRect.width, box?.blockSize ?? contentRect.height)
      }
    })
    ids.set(el, id)
    // * Layout dimensions exclude viewport scaling and are available before the first resize callback.
    measure(id, el.offsetWidth, el.offsetHeight)
    observer.observe(el, { box: 'border-box' })
  }

  // * 裁剪卸载时保留已测尺寸，避免外部节点的锚点和小地图跳回默认大小。
  function ready(node: FlowNode) {
    return (!customRenderer(node) && !node.style && !node.class) || !!(node.width && node.height) || sizes.has(node.id)
  }
  watch(byId, lookup => {
    for (const id of sizes.keys()) {
      const node = lookup.get(id)
      if (!node || !(customRenderer(node) || node.style || node.class)) sizes.delete(id)
    }
  })

  function detach(el: HTMLElement, unmount = false) {
    const id = ids.get(el)
    if (id === undefined) return
    observer?.unobserve(el)
    ids.delete(el)
    if (!unmount || !props.onlyRenderVisibleElements || !byId.value.has(id)) sizes.delete(id)
  }

  const vMeasure: ObjectDirective<HTMLElement, string | undefined> = {
    mounted(el, { value }) { observe(el, value) },
    updated(el, { value, oldValue }) {
      if (value === oldValue) return
      detach(el)
      observe(el, value)
    },
    beforeUnmount(el) { detach(el, true) },
  }
  onUnmounted(() => observer?.disconnect())

  return {
    vMeasure, customRenderer, ready,
    nodeSize(id: string) {
      const n = byId.value.get(id)
      const measured = sizes.get(id) ?? defaultSize
      return { width: n?.width ?? measured.width, height: n?.height ?? measured.height }
    },
  }
}

export type NodeDimensions = ReturnType<typeof useNodeDimensions>
