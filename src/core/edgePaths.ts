import type { EdgeMarker, EdgeOptions, PathOptions, Point, Rect } from '../types.js'
import { curveGeometry, edgeGeometry, type Port } from './geometry.js'

const xy = (p: Point) => `${p.x} ${p.y}`
const length = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
function advance(p: Port, amount: number) {
  return { ...p, x: p.x + p.dx * amount, y: p.y + p.dy * amount }
}

function toward(a: Point, b: Point, distance: number) {
  const t = distance / (length(a, b) || 1)
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

function bends(a: Port, b: Port, options: PathOptions = {}): Point[] {
  const step = Math.max(0, Math.min(1, options.stepPosition ?? 0.5))
  const offset = Math.max(0, options.offset ?? 18)
  const facing = (b.x - a.x) * a.dx + (b.y - a.y) * a.dy
  if (a.dx === -b.dx && a.dy === -b.dy && facing > 0) {
    if (a.dx ? a.y === b.y : a.x === b.x) return []
    return [advance(a, facing * step), advance(b, facing * (1 - step))]
  }
  // * 横向和纵向共用一套转折规则，先沿端口法向留出一段直线。
  const p = advance(a, offset)
  const q = advance(b, offset)
  const x = p.x + (q.x - p.x) * step
  const y = p.y + (q.y - p.y) * step
  if (!!a.dx !== !!b.dx) {
    const corner = a.dx ? { x: q.x, y: p.y } : { x: p.x, y: q.y }
    const forward = (s: Port) => (corner.x - s.x) * s.dx + (corner.y - s.y) * s.dy >= 0
    if (forward(p) && forward(q)) return [corner]
    return [p, a.dx ? { x: p.x, y: q.y } : { x: q.x, y: p.y }, q]
  }
  if (a.dx === b.dx && a.dy === b.dy) {
    const outer = (u: number, v: number, d: number) => d > 0 ? Math.max(u, v) : Math.min(u, v)
    const side = a.dx ? outer(p.x, q.x, a.dx) : outer(p.y, q.y, a.dy)
    return a.dx ? [{ x: side, y: p.y }, { x: side, y: q.y }] : [{ x: p.x, y: side }, { x: q.x, y: side }]
  }
  const detourY = p.y === q.y ? y + 36 : y
  const detourX = p.x === q.x ? x + 36 : x
  return [p, ...(a.dx ? [{ x: p.x, y: detourY }, { x: q.x, y: detourY }]
    : [{ x: detourX, y: p.y }, { x: detourX, y: q.y }]), q]
}

function polyline(points: Point[], radius: number) {
  const pts = points.filter((p, i) => !i || length(p, points[i - 1]))
  let path = 'M ' + xy(pts[0])
  let label = pts[0]
  let longest = 0
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1], p = pts[i], next = pts[i + 1]
    const size = length(prev, p)
    if (size > longest) {
      longest = size
      label = toward(prev, p, size / 2)
    }
    const r = next && Math.min(radius, size / 2, length(p, next) / 2)
    path += r ? ` L ${xy(toward(p, prev, r))} Q ${xy(p)} ${xy(toward(p, next, r))}` : ' L ' + xy(p)
  }
  return { path, labelX: label.x, labelY: label.y }
}

function marker(p: Port, config: EdgeMarker) {
  const base = advance(p, config.width ?? 6)
  const half = (config.height ?? 8) / 2
  const wing = (n: number) => xy({ x: base.x - p.dy * n, y: base.y + p.dx * n })
  const closed = config.type === 'arrowclosed'
  return {
    path: `M ${wing(half)} L ${xy(p)} L ${wing(-half)}${closed ? ' Z' : ''}`,
    color: config.color, closed,
  }
}

function controls(source: Port, target: Port, options: EdgeOptions) {
  const position = (p: Port, config?: EdgeMarker | null) =>
    advance(p, (p.size ?? 14) / 2 + (config?.width ?? 6) + 10)
  return [position(source, options.markerStart), position(target, options.markerEnd)]
}

function loopPath(a: Port, b: Port, box: Rect, options?: PathOptions) {
  const margin = Math.max(20, options?.offset ?? 32)
  const x = box.x - margin, y = box.y - margin
  const right = box.x + box.width + margin, bottom = box.y + box.height + margin
  const side = (p: Port) => p.dy < 0 ? 0 : p.dx > 0 ? 1 : p.dy > 0 ? 2 : 3
  const outer = (p: Port) => ({
    x: p.dx ? (p.dx > 0 ? right : x) : p.x,
    y: p.dy ? (p.dy > 0 ? bottom : y) : p.y,
  })
  const turns = [{ x: right, y }, { x: right, y: bottom }, { x, y: bottom }, { x, y }]
  const corners = []
  for (let i = side(a); i !== side(b); i = (i + 1) % 4) corners.push(turns[i])
  return polyline([a, outer(a), ...corners, outer(b), b], Math.max(0, options?.borderRadius ?? 8))
}

export function routeEdge(source: Port, target: Port, selected: boolean, options: EdgeOptions, loopBox?: Rect) {
  const { type, markerStart, markerEnd = { type: 'arrow' }, strokeWidth = selected ? 2.5 : 2 } = options
  const straight = type === 'straight'
  const step = type === 'step' || type === 'smoothstep'
  // * 保留原始贝塞尔 path，兼容直接消费 path 的自定义边。
  if (!straight && !step && type !== 'simplebezier' && !options.pathOptions && !markerStart && options.markerEnd === undefined && !options.strokeWidth
    && !options.strokeDasharray) {
    return { ...edgeGeometry(source, target, selected), markers: [], controls: controls(source, target, options) }
  }
  if (straight) {
    const distance = length(source, target) || 1
    const dx = (target.x - source.x) / distance
    const dy = (target.y - source.y) / distance
    source = { ...source, dx, dy }
    target = { ...target, dx: -dx, dy: -dy }
  }
  const tip = (port: Port) => advance(port, ((port.size ?? 14) + strokeWidth) / 2)
  const a = tip(source), b = tip(target)
  const markers = []
  if (markerStart) markers.push(marker(a, markerStart))
  if (markerEnd) markers.push(marker(b, markerEnd))
  const route = loopBox ? loopPath(a, b, loopBox, options.pathOptions) : getEdgePath(a, b, options)
  return { ...route, markers, controls: controls(source, target, options) }
}

export function getEdgePath(a: Port, b: Port, { type, pathOptions }: EdgeOptions = {}) {
  const radius = Math.max(0, pathOptions?.borderRadius ?? 8)
  const route = type === 'straight' ? polyline([a, b], 0)
    : type === 'step' || type === 'smoothstep'
      ? polyline([a, ...bends(a, b, pathOptions), b], type === 'step' ? 0 : radius)
      : curveGeometry(a, b, pathOptions?.curvature, type === 'simplebezier')
  return { ...route, offsetX: Math.abs(route.labelX - a.x), offsetY: Math.abs(route.labelY - a.y) }
}
