import { computed, ref, watch, type Ref } from 'vue'
import type { FlowNode, FlowEdge, FlowOptions, MyVueFlowEvents, Point } from '../types.js'
import { useBeforeHooks } from './useBeforeHooks.js'
import { useNodeDimensions } from './useNodeDimensions.js'
import { useViewport } from './useViewport.js'

type FlowEmit = <K extends keyof MyVueFlowEvents>(name: K, ...args: MyVueFlowEvents[K]) => void
type Options = FlowOptions & Required<Pick<FlowOptions, 'nodesDraggable' | 'nodesConnectable' | 'elementsSelectable'>>

export function useFlowState(props: Options, nodes: Ref<FlowNode[]>, edges: Ref<FlowEdge[]>, emit: FlowEmit) {
  const byId = computed(() => new Map(nodes.value.map(node => [node.id, node])))

  const canvas = ref<HTMLElement | null>(null)
  const edgeLayer = ref<SVGSVGElement | null>(null)

  // * A captured pointer can still produce a browser click after a drag.
  const suppressClick = ref(false)
  const activePointer = ref<number | null>(null)
  const panStart = ref<Point & { pointerId: number, pointerX: number, pointerY: number } | null>(null)
  const marquee = ref<{ start: Point, end: Point, pointerId: number, additive: boolean } | null>(null)
  const draft = ref<{ source: string, sourceHandle?: string, pointerId: number, point: Point } | null>(null)

  const placing = computed(() => !props.readOnly && !!props.placingNode)
  const canDrag = computed(() => !props.readOnly && props.nodesDraggable)
  const canConnect = computed(() => !props.readOnly && props.nodesConnectable && !placing.value)
  const { check, pending, cancelPending } = useBeforeHooks(props, nodes, edges)
  const busy = computed(() => !!pending.value || activePointer.value !== null || !!draft.value || !!panStart.value || !!marquee.value)

  function canStart(event: PointerEvent) {
    return event.button === 0 && event.isPrimary && !busy.value
  }

  function canWrite() {
    return !props.readOnly && !busy.value && !placing.value
  }

  const dimensions = useNodeDimensions(props)
  const { pan, zoom, visibleArea, translateTo, limits, viewApi } = useViewport(props, nodes, canvas, busy, dimensions)

  function canvasPoint(event: MouseEvent) {
    const bounds = edgeLayer.value!.getBoundingClientRect()
    return {
      x: (event.clientX - bounds.left) / zoom.value,
      y: (event.clientY - bounds.top) / zoom.value,
    }
  }

  watch([() => pan.value.x, () => pan.value.y, zoom], ([x, y, zoom]) => {
    emit('viewport-change', { x, y, zoom })
  })

  return {
    props, nodes, edges, byId, emit, ...dimensions, canvas, edgeLayer, canvasPoint,
    suppressClick, activePointer, panStart, marquee, draft, placing, canDrag, canConnect,
    check, pending, cancelPending, busy, canStart, canWrite,
    pan, zoom, visibleArea, translateTo, limits, viewApi,
  }
}

export type FlowState = ReturnType<typeof useFlowState>
