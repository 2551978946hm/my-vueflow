export interface Point {
  x: number
  y: number
}
export interface FlowNode extends Point {
  id: string
  label: string
}

export type HandleType = 'source' | 'target'
export type HandlePosition = 'top' | 'right' | 'bottom' | 'left'

export interface HandleProps {
  id: string
  type: HandleType
  position: HandlePosition
}

export interface FlowEdge {
  id: string
  source: string
  target: string
}

export interface PendingConnection {
  pointerId: number
  source: string
  target?: string
  start: Point
  end: Point
}

export interface Viewport extends Point {
  zoom: number
}
