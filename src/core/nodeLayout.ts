import type { FlowNode, Point, Rect } from '../types.js'
import { constrainDrag, type NodeSize } from './geometry.js'

type SizeOf = (id: string) => NodeSize

export function resolveNodes(nodes: FlowNode[], size: SizeOf) {
  const raw = new Map(nodes.map(n => [n.id, n]))
  const absolute = new Map<string, FlowNode>()
  const visiting = new Set<string>()
  function resolve(n: FlowNode): FlowNode {
    const cached = absolute.get(n.id)
    if (cached) return cached
    visiting.add(n.id)
    const parent = n.parentId && !visiting.has(n.parentId) ? raw.get(n.parentId) : undefined
    const base = parent && resolve(parent)
    visiting.delete(n.id)
    const [ox, oy] = n.origin ?? [0, 0]
    const { width, height } = size(n.id)
    const result = base || ox || oy ? {
      ...n, x: (base?.x ?? 0) + n.x - width * ox, y: (base?.y ?? 0) + n.y - height * oy,
      hidden: n.hidden || base?.hidden,
    } : n
    absolute.set(n.id, result)
    return result
  }
  nodes.forEach(resolve)
  return absolute
}

export function ancestors(node: FlowNode, lookup: Map<string, FlowNode>) {
  const result: FlowNode[] = []
  const seen = new Set([node.id])
  while (node.parentId && !seen.has(node.parentId)) {
    const parent = lookup.get(node.parentId)
    if (!parent) break
    seen.add(parent.id)
    result.push(parent)
    node = parent
  }
  return result
}

export function nodeExtent(n: FlowNode, absolute: Map<string, FlowNode>, size: SizeOf) {
  const parent = n.parentId ? absolute.get(n.parentId) : undefined
  if (n.extent === 'parent') {
    if (parent && !n.expandParent) return { x: parent.x, y: parent.y, ...size(parent.id) }
  } else if (n.extent) {
    const [[x, y], [right, bottom]] = n.extent
    return { x: x + (parent?.x ?? 0), y: y + (parent?.y ?? 0), width: right - x, height: bottom - y }
  }
  return null
}

export function limitMove(dx: number, dy: number, origins: Map<string, Point>, absolute: Map<string, FlowNode>,
  size: SizeOf, bounds?: Rect) {
  for (const [id, point] of origins) {
    const node = absolute.get(id)
    if (!node) continue
    const rects = [{ ...point, ...size(id) }]
    const limits = [nodeExtent(node, absolute, size), bounds]
    for (const limit of limits) {
      if (!limit || !(limit.width > 0 && limit.height > 0)) continue
      const delta = constrainDrag(dx, dy, rects, limit)
      dx = delta.dx
      dy = delta.dy
    }
  }
  return { dx, dy }
}

// * 从叶子向上扩容。父节点向左或向上移动时反向修正所有子节点，保持兄弟节点的画布坐标。
export function expandParents(nodes: FlowNode[], changed: Set<string>, size: SizeOf) {
  const lookup = new Map(nodes.map(n => [n.id, n]))
  const ordered = nodes.filter(n => n.expandParent && n.parentId)
    .sort((a, b) => ancestors(b, lookup).length - ancestors(a, lookup).length)
  for (const item of ordered) {
    if (!changed.has(item.id)) continue
    const n = lookup.get(item.id)!
    const parent = lookup.get(n.parentId!)
    if (!parent || parent === n) continue
    const w = n.width ?? size(n.id).width, h = n.height ?? size(n.id).height
    const pw = parent.width ?? size(parent.id).width, ph = parent.height ?? size(parent.id).height
    const x = n.x - w * (n.origin?.[0] ?? 0), y = n.y - h * (n.origin?.[1] ?? 0)
    const left = Math.min(0, x), top = Math.min(0, y)
    const width = Math.max(pw, x + w) - left, height = Math.max(ph, y + h) - top
    if (width === pw && height === ph) continue
    const [ox, oy] = parent.origin ?? [0, 0]
    lookup.set(parent.id, { ...parent, width, height,
      x: parent.x + left + (width - pw) * ox, y: parent.y + top + (height - ph) * oy })
    changed.add(parent.id)
    if (left || top) {
      for (const child of lookup.values()) {
        if (child.parentId === parent.id) lookup.set(child.id, { ...child, x: child.x - left, y: child.y - top })
      }
    }
  }
  return [...lookup.values()]
}

export function moveNodes(nodes: FlowNode[], origins: Map<string, Point>, absolute: Map<string, FlowNode>,
  size: SizeOf, dx: number, dy: number) {
  const moved = nodes.map(n => {
    const origin = origins.get(n.id)
    const current = absolute.get(n.id)
    if (!origin || !current) return n
    return { ...n, x: n.x + origin.x + dx - current.x, y: n.y + origin.y + dy - current.y }
  })
  return expandParents(moved, new Set(origins.keys()), size)
}
