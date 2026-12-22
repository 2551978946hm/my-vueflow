import { inject, type InjectionKey, type PropType, type Ref } from 'vue'
import type { FlowNode, PanelPosition } from '../types.js'
import type { useViewport } from '../composables/useViewport.js'
import type { NodeDimensions } from '../composables/useNodeDimensions.js'

interface FlowContext extends Pick<NodeDimensions, 'nodeSize'>, Pick<ReturnType<typeof useViewport>, 'grid' | 'pan' | 'zoom' | 'visibleArea' | 'limits' | 'viewApi' | 'viewportGesture'> {
  locked: Ref<boolean>
  nodes: Ref<FlowNode[]>
  selectedNodes: Ref<Set<string>>
  busy: Ref<boolean>
}

export const flowKey: InjectionKey<FlowContext> = Symbol('my-vueflow')

export function useFlowContext() {
  const flow = inject(flowKey, null)
  if (!flow) throw new Error('Background、MiniMap、Controls 和 Panel 必须放在 MyVueFlow 内部')
  return flow
}

export function panelPosition(position: PanelPosition) {
  const [vertical, horizontal] = position.split('-')
  return { [vertical]: '12px', [horizontal]: '12px' }
}

export function positionProp(defaultPosition: PanelPosition) {
  return {
    type: String as PropType<PanelPosition>,
    default: defaultPosition,
    validator: (value: string) => ['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(value),
  }
}
