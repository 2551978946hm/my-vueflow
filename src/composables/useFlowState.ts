import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import type { FlowNode, FlowEdge, FlowOptions, MyVueFlowEvents, Point, HandleType } from '../types.js'
import { useBeforeHooks } from './useBeforeHooks.js'
import { useNodeDimensions } from './useNodeDimensions.js'
import { useViewport } from './useViewport.js'

export interface ConnectionDraft {
  nodeId: string
  type: HandleType
  handle?: string
  previous?: FlowEdge
  pointerId: number
  point: Point
  candidate?: FlowEdge
}

type FlowEmit = <K extends keyof MyVueFlowEvents>(name: K, ...args: MyVueFlowEvents[K]) => void
type Options = FlowOptions & Required<Pick<FlowOptions, 'nodesDraggable' | 'nodesConnectable' | 'elementsSelectable'>>

export function useFlowState(props: Options, nodes: Ref<FlowNode[]>, edges: Ref<FlowEdge[]>, emit: FlowEmit) {
  const byId = computed(() => new Map(nodes.value.map(node => [node.id, node])))

  const canvas = ref<HTMLElement | null>(null)

  // * A captured pointer can still produce a browser click after a drag.
  const suppressClick = ref(false)
  const activePointer = ref<number | null>(null)
  const panStart = ref<Point & { pointerId: number, pointerX: number, pointerY: number } | null>(null)
  const marquee = ref<{ start: Point, end: Point, pointerId: number, additive: boolean } | null>(null)
  const draft = shallowRef<ConnectionDraft | null>(null)

  const edgeOptions = (edge: FlowEdge) => ({ ...props.defaultEdgeOptions, ...edge })
  const placing = computed(() => !props.readOnly && !!props.placingNode)
  const canSelect = (node: FlowNode) => node.selectable ?? props.elementsSelectable
  const canDrag = (node: FlowNode) => !props.readOnly && (node.draggable ?? props.nodesDraggable)
  const canConnect = (node: FlowNode) => !props.readOnly && !placing.value && (node.connectable ?? props.nodesConnectable)
  const canMarquee = computed(() => props.elementsSelectable || nodes.value.some(canSelect))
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
    return viewApi.screenToFlowPosition({ x: event.clientX, y: event.clientY })
  }

  watch([() => pan.value.x, () => pan.value.y, zoom], ([x, y, zoom]) => {
    emit('viewport-change', { x, y, zoom })
  })

  return {
    props, nodes, edges, edgeOptions, byId, emit, ...dimensions, canvas, canvasPoint,
    suppressClick, activePointer, panStart, marquee, draft, placing, canSelect, canMarquee, canDrag, canConnect,
    check, pending, cancelPending, busy, canStart, canWrite,
    pan, zoom, visibleArea, translateTo, limits, viewApi,
  }
}

export type FlowState = ReturnType<typeof useFlowState>
