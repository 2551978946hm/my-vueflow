import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import type { BeforeHook, FlowEdge, FlowNode, FlowOptions, FlowSelection, NodeDrag } from '../types.js'

export interface HookPayloads {
  beforeSelect: FlowSelection
  beforeDelete: FlowSelection
  beforeConnect: FlowEdge
  beforeDrag: NodeDrag
}

type HookName = keyof HookPayloads

export function useBeforeHooks(props: FlowOptions, nodes: Ref<FlowNode[]>, edges: Ref<FlowEdge[]>) {
  const pending = ref<HookName | null>(null)
  let current: ((allowed: boolean) => void) | undefined
  let release: ((result: boolean) => void) | undefined

  function cancelPending() {
    current?.(false)
  }

  // * Synchronous hooks must finish before the pointer handler returns.
  function check<K extends HookName>(
    name: K,
    payload: HookPayloads[K],
    done: (allowed: boolean) => boolean | void,
  ): boolean | Promise<boolean> {
    const hook = props[name] as BeforeHook<HookPayloads[K]> | undefined
    if (!hook) return done(true) === true
    if (current) return done(false) === true

    function finish(allowed: boolean) {
      if (current !== finish) return false
      current = undefined
      pending.value = null
      const resolve = release
      release = undefined
      const value = done(allowed === true) === true
      resolve?.(value)
      return value
    }

    current = finish
    let result: boolean | Promise<boolean>
    try {
      result = hook(payload)
    } catch {
      return finish(false)
    }
    if (typeof result === 'boolean') return finish(result)
    pending.value = name
    // * Cancellation releases queued API calls even if a dialog never resolves.
    return new Promise<boolean>(resolve => {
      release = resolve
      Promise.resolve(result).then(finish, () => finish(false))
    })
  }

  watch(() => pending.value && [
    props.readOnly, props.placingNode, props.elementsSelectable, props.nodesDraggable, props.nodesConnectable,
    nodes.value, edges.value,
  ], (next, previous) => {
    if (previous && next) cancelPending()
  }, { deep: true, flush: 'sync' })
  onBeforeUnmount(() => {
    current = undefined
    release?.(false)
    release = undefined
  })
  return { check, pending, cancelPending }
}
