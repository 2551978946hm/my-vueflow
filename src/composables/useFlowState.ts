import { bufferedArea } from '../core/visibility.js'
import { resolveNodes } from '../core/nodeLayout.js'
import { computed, ref, shallowRef, type Ref } from 'vue'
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
  click?: boolean
  start?: Point
  fixed: HandleType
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
  const marquee = ref<{ start: Point, end: Point, pointerStart: Point, pointerId: number, additive: boolean } | null>(null)
  const draft = shallowRef<ConnectionDraft | null>(null)

  const edgeOptions = (edge: FlowEdge) => ({ ...props.defaultEdgeOptions, ...edge })
  const locked = ref(false)
  const pinching = ref(false)
  const dimensions = useNodeDimensions(props, byId)
  const absolute = computed(() => resolveNodes(nodes.value, dimensions.nodeSize))
  const positioned = computed(() => nodes.value.map(n => absolute.value.get(n.id)!))
  const visible = (node: FlowNode) => !absolute.value.get(node.id)?.hidden
  const placing = computed(() => !locked.value && !props.readOnly && !!props.placingNode)
  const canSelect = (node: FlowNode) => !locked.value && visible(node) && (node.selectable ?? props.elementsSelectable)
  const canDrag = (node: FlowNode) => !locked.value && visible(node) && !props.readOnly && (node.draggable ?? props.nodesDraggable)
  const canConnect = (node: FlowNode) => !locked.value && visible(node) && !props.readOnly && !placing.value && (node.connectable ?? props.nodesConnectable)
  const canMarquee = computed(() => !locked.value && (props.elementsSelectable || nodes.value.some(canSelect)))
  const { check, pending, cancelPending } = useBeforeHooks(props, nodes, edges)
  const busy = computed(() => pinching.value || !!pending.value || activePointer.value !== null || !!draft.value || !!panStart.value || !!marquee.value)

  function canStart(event: PointerEvent) {
    return event.button === 0 && event.isPrimary && !busy.value
  }

  function canWrite() {
    return !locked.value && !props.readOnly && !busy.value && !placing.value
  }

  const pane = {
    panStart, marquee, suppressClick, pinching,
    cancelMarquee: undefined as ((event: PointerEvent) => void) | undefined,
  }
  const { pan, zoom, visibleArea, translateTo, limits, viewApi, grid, snap, keys, zoomOnDoubleClick, viewportInitialized, viewportGesture } = useViewport(
    props, positioned, canvas, busy, dimensions, view => emit('viewport-change', view),
    emit, pane,
  )

  const renderArea = computed(() => props.onlyRenderVisibleElements
    ? bufferedArea(visibleArea.value, zoom.value, props.renderBuffer ?? 100)
    : null)

  function canvasPoint(event: MouseEvent) {
    return viewApi.screenToFlowPosition({ x: event.clientX, y: event.clientY }, { snapToGrid: false })
  }

  return {
    pane, renderArea, absolute, positioned, locked, zoomOnDoubleClick, viewportInitialized, viewportGesture,
    props, nodes, edges, edgeOptions, byId, emit, ...dimensions, canvas, canvasPoint,
    suppressClick, activePointer, panStart, marquee, draft, placing, canSelect, canMarquee, canDrag, canConnect,
    check, pending, cancelPending, busy, canStart, canWrite,
    grid, snap, keys, pan, zoom, visibleArea, translateTo, limits, viewApi,
  }
}

export type FlowState = ReturnType<typeof useFlowState>
