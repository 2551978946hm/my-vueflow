import type { FlowEdge, FlowNode, Viewport } from 'my-vueflow'

export const scales = [100, 1000, 10000] as const
export type Scale = typeof scales[number]
export const actions = ['拖拽', '平移', '缩放'] as const
export type Action = typeof actions[number]
export const initialView = { x: 32, y: 36, zoom: 1 }
export const maxEdges = (count: number) => Math.min(count * 4, 20000)

export function generateGraph(count: Scale, edgeCount: number, seed: number) {
  if (!Number.isInteger(edgeCount) || edgeCount < 0 || edgeCount > maxEdges(count)) {
    throw new RangeError('连线数量超出范围')
  }
  let state = seed
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
  const columns = Math.ceil(Math.sqrt(count))
  const nodes: FlowNode[] = Array.from({ length: count }, (_, i) => ({
    id: String(i + 1), label: '节点 ' + (i + 1),
    x: i % columns * 182 + Math.round(random() * 20),
    y: Math.floor(i / columns) * 108 + Math.round(random() * 28),
    width: 98, height: 52,
  }))

  // * 先连同一行，再向相邻行扩展。每种偏移只用一次，避免重边和随机重试。
  const edges: FlowEdge[] = []
  for (const dy of [0, 1, -1, 2, -2, 3]) {
    const start = Math.floor(random() * count)
    for (let j = 0; j < count && edges.length < edgeCount; j++) {
      const i = (start + j) % count
      const target = i + columns * dy + 1
      if (i % columns === columns - 1 || !nodes[target]) continue
      edges.push({ id: 'e' + edges.length, source: nodes[i].id, target: nodes[target].id })
    }
  }
  return { nodes, edges }
}

export function visibleCount(nodes: FlowNode[], view: Viewport, width: number, height: number) {
  let count = 0
  for (const node of nodes) {
    const x = node.x * view.zoom + view.x
    const y = node.y * view.zoom + view.y
    if (x < width && y < height && x + node.width! * view.zoom > 0 && y + node.height! * view.zoom > 0) count++
  }
  return count
}

export type Sample = { ms: number, routes: number }
export function summarize(samples: Sample[]) {
  if (!samples.length) return null
  const times = samples.map(s => s.ms).sort((a, b) => a - b)
  const duration = times.reduce((sum, ms) => sum + ms, 0)
  const paths = samples.reduce((sum, s) => sum + s.routes, 0)
  return {
    fps: 1000 * samples.length / duration,
    p95: times[Math.ceil(times.length * 0.95) - 1],
    routes: paths / samples.length,
    maxRoutes: samples.reduce((max, s) => Math.max(max, s.routes), 0),
  }
}
