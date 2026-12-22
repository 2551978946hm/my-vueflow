import type { EdgeEndpoint, FlowNode, HandleOptions, HandleProps, HandlePosition, HandleType, Point, Rect } from '../types.js'

type HandleConfig = Omit<HandleProps, 'id'> & { id?: string }
interface Anchor extends Point { dx: number; dy: number; size?: number }
export type Port = EdgeEndpoint & HandleOptions

export const nodeWidth = 98
export const nodeHeight = 52
export type NodeSize = Pick<Rect, 'width' | 'height'>
export const defaultSize: NodeSize = { width: nodeWidth, height: nodeHeight }

const directions = {
  left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1],
}
function builtinHandles({ sourcePosition = 'right', targetPosition = 'left' }: Partial<FlowNode>) {
  const handles: HandleConfig[] = []
  if (targetPosition) handles.push({ type: 'target', position: targetPosition })
  if (sourcePosition) handles.push({ type: 'source', position: sourcePosition })
  return handles
}

export function layoutHandles(handles: HandleConfig[], size = defaultSize, node: Partial<FlowNode> = {}): Port[] {
  const ports = handles.length ? handles : builtinHandles(node)
  const counts = new Map<HandlePosition, number>()
  const indices = new Map<HandlePosition, number>()
  for (const { position } of ports) counts.set(position, (counts.get(position) ?? 0) + 1)
  return ports.map(({ type, id, position, ...options }) => {
    const index = (indices.get(position) ?? 0) + 1
    indices.set(position, index)
    const ratio = index / (counts.get(position)! + 1)
    const [dx, dy] = directions[position]
    return {
      ...options, type, id, dx, dy,
      x: size.width * (dx ? (dx + 1) / 2 : ratio) + (options.offset?.x ?? 0),
      y: size.height * (dy ? (dy + 1) / 2 : ratio) + (options.offset?.y ?? 0),
    }
  })
}

export function findPort(ports: Port[] | undefined, type: HandleType, id?: string) {
  return ports?.find(port => port.type === type && (id == null || port.id === id))
}

export function curveGeometry(a: Anchor, b: Anchor, curvature?: number, simple = false) {
  const distance = Math.hypot(b.x - a.x, b.y - a.y)
  const bend = curvature == null ? Math.max(32, distance / 2) : Math.max(0, curvature) * distance
  const horizontal = simple ? Math.abs(b.x - a.x) / 2 : bend
  const vertical = simple ? Math.abs(b.y - a.y) / 2 : bend
  const x1 = a.x + a.dx * horizontal
  const y1 = a.y + a.dy * vertical
  const x2 = b.x + b.dx * horizontal
  const y2 = b.y + b.dy * vertical
  // * Evaluate the cubic at t = 0.5, excluding the arrow and its straight segment.
  return {
    path: `M ${a.x} ${a.y} C ${x1} ${y1}, ${x2} ${y2}, ${b.x} ${b.y}`,
    labelX: (a.x + 3 * x1 + 3 * x2 + b.x) / 8,
    labelY: (a.y + 3 * y1 + 3 * y2 + b.y) / 8,
  }
}

export function edgeGeometry(source: Anchor, target: Anchor, selected = false) {
  const { x, y, dx, dy } = target
  // * 圆形线帽向端口多延伸半个线宽。
  const offset = (target.size ?? 14) / 2 + (selected ? 2.5 : 2) / 2
  const tipX = x + dx * offset
  const tipY = y + dy * offset
  const baseX = tipX + dx * 6
  const baseY = tipY + dy * 6
  const curve = curveGeometry(source, { x: baseX, y: baseY, dx, dy })
  const arrow = `M ${baseX - dy * 4} ${baseY + dx * 4} L ${tipX} ${tipY} L ${baseX + dy * 4} ${baseY - dx * 4}`
  return { ...curve, path: `${curve.path} L ${tipX} ${tipY} ${arrow}` }
}

export function constrainDrag(dx: number, dy: number, origins: Iterable<Point & Partial<NodeSize>>, bounds: Rect | null) {
  if (bounds) {
    // * Keep one displacement for the group. Outlying nodes can move back without snapping.
    for (const item of origins) {
      const right = bounds.x + bounds.width - (item.width ?? nodeWidth)
      const bottom = bounds.y + bounds.height - (item.height ?? nodeHeight)
      dx = Math.max(Math.min(0, bounds.x - item.x), Math.min(Math.max(0, right - item.x), dx))
      dy = Math.max(Math.min(0, bounds.y - item.y), Math.min(Math.max(0, bottom - item.y), dy))
    }
  }
  return { dx, dy }
}
