import type { Component, CSSProperties, StyleValue, VNode } from 'vue'

export interface Point {
  x: number
  y: number
}

export interface Rect extends Point {
  width: number
  height: number
}

export type NodeBounds = Rect
export type HandlePosition = 'top' | 'right' | 'bottom' | 'left'
export type HandleType = 'source' | 'target'

export type ConnectionValidator = (connection: Connection) => boolean

export interface HandleOptions {
  isConnectable?: boolean
  isConnectableStart?: boolean
  isConnectableEnd?: boolean
  isValidConnection?: ConnectionValidator
  size?: number
  offset?: Partial<Point>
  style?: StyleValue
}

export interface HandleProps extends HandleOptions {
  id?: string
  type: HandleType
  position: HandlePosition
}

export interface FlowNode<Data = unknown> extends Point {
  id: string
  type?: string
  label?: string
  data?: Data
  hidden?: boolean
  class?: string | Record<string, boolean> | string[]
  style?: CSSProperties
  width?: number
  height?: number
  origin?: readonly [number, number]
  extent?: CoordinateExtent | 'parent'
  parentId?: string
  expandParent?: boolean
  selected?: boolean
  zIndex?: number
  focusable?: boolean
  ariaLabel?: string
  dragHandle?: string
  sourcePosition?: HandlePosition | null
  targetPosition?: HandlePosition | null
  draggable?: boolean
  selectable?: boolean
  connectable?: boolean
  deletable?: boolean
}

export interface NodeProps<Data = unknown> {
  node: FlowNode<Data>
  data: Data | undefined
  dragging: boolean
  width: number
  height: number
  draggable: boolean
  selectable: boolean
  connectable: boolean
  deletable: boolean
  selected: boolean
}

export interface Connection {
  source: string
  target: string
  sourceHandleType?: HandleType
  targetHandleType?: HandleType
  sourceHandle?: string
  targetHandle?: string
}

export interface EdgeMarker {
  type: 'arrow' | 'arrowclosed'
  color?: string
  width?: number
  height?: number
}

export interface PathOptions {
  curvature?: number
  offset?: number
  stepPosition?: number
  borderRadius?: number
}

export interface EdgeOptions {
  hidden?: boolean
  zIndex?: number
  animated?: boolean
  focusable?: boolean
  ariaLabel?: string
  interactionWidth?: number
  reconnectRadius?: number
  labelStyle?: CSSProperties
  labelBgStyle?: CSSProperties
  labelBgPadding?: readonly [number, number]
  labelBgBorderRadius?: number
  pathOptions?: PathOptions
  type?: string
  selectable?: boolean
  deletable?: boolean
  reconnectable?: boolean | HandleType
  stroke?: string
  strokeWidth?: number
  strokeDasharray?: string | number
  markerStart?: EdgeMarker | null
  markerEnd?: EdgeMarker | null
}

export interface FlowEdge<Data = unknown> extends Connection, EdgeOptions {
  selected?: boolean
  id?: string
  label?: string
  data?: Data
}

export interface EdgeEndpoint extends Point {
  id?: string
  type: HandleType
  dx: number
  dy: number
}

export interface EdgeProps<Data = unknown> {
  edge: FlowEdge<Data>
  data: Data | undefined
  selected: boolean
  source: EdgeEndpoint
  target: EdgeEndpoint
  path: string
  labelX: number
  labelY: number
}

export interface BaseEdgeProps {
  interactionWidth?: number
  path: string
  stroke?: string
  strokeWidth?: number | string
  strokeDasharray?: number | string
  label?: string
  labelX?: number
  labelY?: number
}

export type EdgeKey = string | Connection | { id: string }
export type NodePatch<Data = unknown> = Partial<Omit<FlowNode<Data>, 'id'>>
export type EdgePatch<Data = unknown> = Partial<Omit<FlowEdge<Data>, 'id'>>

export interface Viewport extends Point {
  zoom: number
}

export type SnapGrid = readonly [number, number]
export type CoordinateExtent = readonly [readonly [number, number], readonly [number, number]]
export interface BoundsOptions {
  nodes?: readonly (string | Pick<FlowNode, 'id'>)[]
  includeHiddenNodes?: boolean
}

export type ViewportSource = 'gesture' | 'api'

export interface ViewportOptions {
  duration?: number
  ease?: (t: number) => number
  interpolate?: 'smooth' | 'linear'
}

export interface FitBoundsOptions extends ViewportOptions {
  padding?: number | Partial<Record<PanelSide, number>>
  minZoom?: number
  maxZoom?: number
}

export interface FitViewOptions extends FitBoundsOptions, BoundsOptions {}

export interface FlowSelection {
  nodes: FlowNode[]
  edges: FlowEdge[]
}

export interface NodePress {
  nodeId: string
  pointerStart: Point
  nodeStart: Point
}

export interface NodeDrag {
  node: FlowNode
  nodes: FlowNode[]
}

export type BeforeHook<T> = (payload: T) => boolean | Promise<boolean>

export interface ConnectionLineProps {
  from: EdgeEndpoint
  to: EdgeEndpoint
  path: string
  status: 'valid' | 'invalid' | null
}

export interface ConnectionQuery {
  nodeId: string
  type?: HandleType
  handleId?: string
}

export interface FlowOptions {
  onlyRenderVisibleElements?: boolean
  renderBuffer?: number
  elevateNodesOnSelect?: boolean
  elevateEdgesOnSelect?: boolean
  selectNodesOnDrag?: boolean
  nodesFocusable?: boolean
  edgesFocusable?: boolean
  selectionMode?: 'full' | 'partial'
  autoPanOnSelection?: boolean
  autoPanOnConnect?: boolean
  connectOnClick?: boolean
  connectionDragThreshold?: number
  connectionMode?: 'strict' | 'loose'
  connectionLineType?: string
  connectionLineStyle?: CSSProperties
  connectionLineComponent?: Component
  allowSelfConnections?: boolean
  allowDuplicateConnections?: boolean
  reconnectRadius?: number
  nodeTypes?: Record<string, Component>
  edgeTypes?: Record<string, Component>
  snapToGrid?: boolean
  snapGrid?: SnapGrid
  panOnDrag?: boolean | readonly number[]
  selectionOnDrag?: boolean
  paneDragThreshold?: number
  defaultViewport?: Viewport
  viewport?: Viewport
  translateExtent?: CoordinateExtent
  zoomOnScroll?: boolean
  zoomOnPinch?: boolean
  zoomOnDoubleClick?: boolean
  panOnScroll?: boolean
  panOnScrollMode?: 'free' | 'horizontal' | 'vertical'
  panOnScrollSpeed?: number
  zoomActivationKeyCode?: string | readonly string[] | null
  preventScrolling?: boolean
  nodeDragThreshold?: number
  defaultEdgeOptions?: EdgeOptions
  edgesReconnectable?: boolean
  isValidConnection?: ConnectionValidator
  nodeBounds?: NodeBounds
  autoPanOnNodeDrag?: boolean
  autoPanOnNodeFocus?: boolean
  autoPanSpeed?: number
  beforeSelect?: BeforeHook<FlowSelection>
  beforeDelete?: BeforeHook<FlowSelection>
  beforeConnect?: BeforeHook<FlowEdge>
  beforeDrag?: BeforeHook<NodeDrag>
  readOnly?: boolean
  nodesDraggable?: boolean
  nodesConnectable?: boolean
  connectionRadius?: number
  elementsSelectable?: boolean
  placingNode?: boolean
  minZoom?: number
  maxZoom?: number
  fitView?: boolean
  fitViewOptions?: FitViewOptions
}

export interface MyVueFlowProps extends FlowOptions {
  nodes: FlowNode[]
  edges: FlowEdge[]
}

export type MyVueFlowEvents = {
  'update:nodes': [nodes: FlowNode[]]
  'update:edges': [edges: FlowEdge[]]
  place: [position: Point]
  'node-press': [press: NodePress]
  'node-pointer-enter': [node: FlowNode, event: PointerEvent]
  'node-pointer-move': [node: FlowNode, event: PointerEvent]
  'node-pointer-leave': [node: FlowNode, event: PointerEvent]
  'node-context-menu': [node: FlowNode, event: MouseEvent]
  'edge-pointer-enter': [edge: FlowEdge, event: PointerEvent]
  'edge-pointer-move': [edge: FlowEdge, event: PointerEvent]
  'edge-pointer-leave': [edge: FlowEdge, event: PointerEvent]
  'edge-context-menu': [edge: FlowEdge, event: MouseEvent]
  'canvas-pointer-enter': [point: Point, event: PointerEvent]
  'canvas-pointer-move': [point: Point, event: PointerEvent]
  'canvas-pointer-leave': [point: Point, event: PointerEvent]
  'canvas-context-menu': [point: Point, event: MouseEvent]
  'canvas-wheel': [point: Point, event: WheelEvent]
  'selection-start': [point: Point, event: PointerEvent]
  'selection-end': [box: Rect, event: PointerEvent]
  'selection-drag-start': [drag: NodeDrag]
  'selection-drag': [drag: NodeDrag]
  'selection-drag-stop': [drag: NodeDrag]
  'selection-context-menu': [selection: FlowSelection, event: MouseEvent]
  'click-connect-start': [start: Pick<Connection, 'source' | 'sourceHandle'> | Pick<Connection, 'target' | 'targetHandle'>]
  'click-connect-end': [edge: FlowEdge | null]
  'node-click': [node: FlowNode, event: MouseEvent]
  'node-dblclick': [node: FlowNode]
  'node-drag-start': [drag: NodeDrag]
  'node-drag': [drag: NodeDrag]
  'node-drag-stop': [drag: NodeDrag]
  'edge-click': [edge: FlowEdge, event: MouseEvent]
  'edge-dblclick': [edge: FlowEdge]
  'connect-start': [start: Pick<Connection, 'source' | 'sourceHandle'> | Pick<Connection, 'target' | 'targetHandle'>]
  'reconnect-start': [edge: FlowEdge, end: HandleType]
  reconnect: [previous: FlowEdge, edge: FlowEdge]
  'reconnect-end': [previous: FlowEdge, edge: FlowEdge | null]
  connect: [edge: FlowEdge]
  'connect-end': [edge: FlowEdge | null]
  'canvas-click': [point: Point, event: MouseEvent]
  'canvas-dblclick': [point: Point, event: MouseEvent]
  'viewport-init': [viewport: Viewport]
  'viewport-start': [viewport: Viewport, source: ViewportSource]
  'viewport-change': [viewport: Viewport]
  'viewport-end': [viewport: Viewport, source: ViewportSource]
  'selection-change': [selection: FlowSelection]
  delete: [removed: FlowSelection]
}

export interface MyVueFlowInstance {
  readonly viewportInitialized: boolean
  toObject(): FlowSelection & { viewport: Viewport }
  bringToFront(id: string): Promise<boolean>
  sendToBack(id: string): Promise<boolean>
  updateNodeInternals(id: string): void
  getConnections(query: ConnectionQuery): FlowEdge[]
  onConnectionsChange(query: ConnectionQuery, callback: (edges: FlowEdge[]) => void): () => void
  getNodes(): FlowNode[]
  getNode(id: string): FlowNode | undefined
  addNode(node: FlowNode): Promise<boolean>
  updateNode(id: string, patch: NodePatch): Promise<boolean>
  removeNode(id: string): Promise<boolean>
  getEdges(): FlowEdge[]
  getEdge(key: EdgeKey): FlowEdge | undefined
  addEdge(edge: FlowEdge): Promise<boolean>
  updateEdge(key: EdgeKey, patch: EdgePatch): Promise<boolean>
  removeEdge(key: EdgeKey): Promise<boolean>
  screenToFlowPosition(point: Point, options?: { snapToGrid?: boolean }): Point
  flowToScreenPosition(point: Point): Point
  getViewport(): Viewport
  setViewport(viewport: Partial<Viewport>, options?: ViewportOptions): boolean
  setCenter(x: number, y: number, zoom?: number | (ViewportOptions & { zoom?: number }), options?: ViewportOptions): boolean
  panBy(dx: number, dy: number): boolean
  zoomTo(scale: number, options?: ViewportOptions): boolean
  zoomIn(options?: ViewportOptions): boolean
  zoomOut(options?: ViewportOptions): boolean
  getNodesBounds(nodes?: BoundsOptions['nodes'], options?: Pick<BoundsOptions, 'includeHiddenNodes'>): Rect | null
  fitBounds(bounds: Rect, options?: FitBoundsOptions): boolean
  fitView(options?: FitViewOptions): boolean
  resetView(): boolean
}

export interface ToolbarProps extends Pick<MyVueFlowInstance, 'fitView' | 'resetView'> {
  zoom: number
  busy: boolean
  canDelete: boolean
  deleteSelection(): boolean | undefined | Promise<boolean | undefined>
}

export type PanelSide = 'top' | 'bottom' | 'left' | 'right'

export interface PanelProps {
  position?: PanelSide
  visible?: boolean
  showToggle?: boolean
  contentClass?: string | Record<string, boolean> | (string | Record<string, boolean>)[]
  contentStyle?: StyleValue
}

export interface PanelToggleProps {
  position: PanelSide
  visible: boolean
  toggle(): void
}

export type PanelSlots = {
  default?: () => VNode[]
  toggle?: (props: PanelToggleProps) => VNode[]
}

export type PanelPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export type BackgroundVariant = 'dots' | 'lines' | 'cross'

export interface BackgroundProps {
  variant?: BackgroundVariant
  gap?: number | SnapGrid
  offset?: number | SnapGrid
  lineWidth?: number
  size?: number
  color?: string
}

export type MiniMapNodeAttribute = string | ((node: FlowNode) => string | undefined)

export interface MiniMapProps {
  position?: PanelPosition
  width?: number
  height?: number
  offsetScale?: number
  nodeColor?: MiniMapNodeAttribute
  nodeStrokeColor?: MiniMapNodeAttribute
  nodeClassName?: MiniMapNodeAttribute
  nodeBorderRadius?: number
  nodeStrokeWidth?: number
  bgColor?: string
  maskColor?: string
  maskStrokeColor?: string
  maskStrokeWidth?: number
  pannable?: boolean
  zoomable?: boolean
  clickable?: boolean
}

export interface ControlsProps {
  position?: PanelPosition
  showZoom?: boolean
  showFitView?: boolean
  showInteractive?: boolean
  fitViewOptions?: FitViewOptions
}

export type MyVueFlowSlots = {
  'edge-label'?: (props: EdgeProps) => VNode[]
  default?: () => VNode[]
  toolbar?: (props: ToolbarProps) => VNode[]
}

type EmitOptions = {
  [K in keyof MyVueFlowEvents]: (...args: MyVueFlowEvents[K]) => void
}

type CamelCase<S extends string> = S extends `${infer Head}-${infer Tail}`
  ? `${Head}${Capitalize<CamelCase<Tail>>}`
  : S

export type MyVueFlowListeners = {
  [K in keyof EmitOptions as `on${Capitalize<CamelCase<K>>}`]?: EmitOptions[K]
}
