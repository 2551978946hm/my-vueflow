import type { EdgeOptions, Point, Rect } from '../types.js'
import type { Port } from './geometry.js'

export function bufferedArea(view: Rect, zoom: number, buffer: number): Rect {
  if (!view.width || !view.height) return view
  const pad = Number.isFinite(buffer) ? Math.max(0, buffer) / zoom : 0
  return { x: view.x - pad, y: view.y - pad, width: view.width + pad * 2, height: view.height + pad * 2 }
}

export function intersects(area: Rect, box: Rect) {
  return area.width > 0 && area.height > 0 && box.x < area.x + area.width && box.y < area.y + area.height
    && box.x + box.width > area.x && box.y + box.height > area.y
}

// * 先用保守包围盒筛选，允许少量额外挂载。两端都在屏外时，曲线、折线和自环仍可能经过视口。
export function edgeBounds(from: Point, a: Port, to: Point, b: Port, options: EdgeOptions, loop?: Rect): Rect {
  const ax = from.x + a.x, ay = from.y + a.y, bx = to.x + b.x, by = to.y + b.y
  const { type, pathOptions, markerStart, markerEnd } = options
  const stroke = Math.max(2.5, options.strokeWidth ?? 0)
  const tip = (Math.max(a.size ?? 14, b.size ?? 14) + stroke) / 2
  const pad = tip + stroke + Math.max(6, markerStart?.width ?? 0, markerEnd?.width ?? 0)
    + Math.max(8, markerStart?.height ?? 0, markerEnd?.height ?? 0) / 2
  let left = Math.min(ax, bx), top = Math.min(ay, by)
  let right = Math.max(ax, bx), bottom = Math.max(ay, by)
  let margin = pad
  if (loop) {
    left = Math.min(left, loop.x)
    top = Math.min(top, loop.y)
    right = Math.max(right, loop.x + loop.width)
    bottom = Math.max(bottom, loop.y + loop.height)
    margin += Math.max(20, pathOptions?.offset ?? 32)
  } else if (type === 'step' || type === 'smoothstep') {
    margin += Math.max(0, pathOptions?.offset ?? 18) + 36
  } else if (type !== 'straight') {
    // * 贝塞尔曲线位于控制点的凸包内。端点因箭头和线宽产生偏移，需计入控制臂长度的上界。
    const distance = Math.hypot(bx - ax, by - ay) + 2 * pad
    const bend = type === 'simplebezier' ? distance / 2
      : pathOptions?.curvature == null ? Math.max(32, distance / 2) : Math.max(0, pathOptions.curvature) * distance
    left = Math.min(left, ax + a.dx * bend, bx + b.dx * bend)
    right = Math.max(right, ax + a.dx * bend, bx + b.dx * bend)
    top = Math.min(top, ay + a.dy * bend, by + b.dy * bend)
    bottom = Math.max(bottom, ay + a.dy * bend, by + b.dy * bend)
  }
  return { x: left - margin, y: top - margin, width: right - left + 2 * margin, height: bottom - top + 2 * margin }
}
