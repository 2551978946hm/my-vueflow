import { inject, type InjectionKey, type Ref } from 'vue'
import type { FlowState } from '../composables/useFlowState.js'
import type { useEdgeLayout } from '../composables/useEdgeLayout.js'

interface OverlayContext {
  state: FlowState
  selectedNodes: Ref<Set<string>>
  lines: ReturnType<typeof useEdgeLayout>['lines']
}

export const overlayKey: InjectionKey<OverlayContext> = Symbol('flow-overlay')

export function useOverlay() {
  const context = inject(overlayKey)
  if (!context) throw new Error('请将工具栏或调整控件放在 MyVueFlow 的默认插槽中')
  return context
}

export function screenRect(state: FlowState, id: string) {
  const node = state.absolute.value.get(id)
  if (!node || node.hidden) return
  const zoom = state.zoom.value
  const { width, height } = state.nodeSize(id)
  return { x: node.x * zoom + state.pan.value.x, y: node.y * zoom + state.pan.value.y,
    width: width * zoom, height: height * zoom }
}
