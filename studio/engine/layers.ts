import {
  active,
  clamp,
  type Pos,
  type Geometry,
  type Layer,
  type Run,
  type View,
  type Book,
} from '../data/model'
export const layerList = (v: View, r: Run) => [...(v.layers || []), ...(r.layers?.[v.id] || [])]
export const revealed = (l: Layer, r: Run) => r.visible[l.id] ?? l.visible
export const geometry = ({ shape, path }: Geometry) => ({ shape, path })
export const bounds = (path: Pos[]) => {
  const x = path.map((p) => p.x),
    y = path.map((p) => p.y)
  const x1 = Math.min(...x),
    y1 = Math.min(...y),
    x2 = Math.max(...x),
    y2 = Math.max(...y)
  return { x1, x2, y1, y2, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, w: x2 - x1, h: y2 - y1 }
}
export function inside(p: Pos, g: Geometry) {
  const { x, y } = p
  const { x1, x2, y1, y2, cx, cy, w, h } = bounds(g.path)
  if (x < x1 || x > x2 || y < y1 || y > y2) return false
  if (g.shape === 'rect') return true
  if (g.shape === 'ellipse') return (((x - cx) * 2) / w) ** 2 + (((y - cy) * 2) / h) ** 2 <= 1
  let hit = false
  for (let i = 0, j = g.path.length - 1; i < g.path.length; j = i++) {
    const a = g.path[i],
      b = g.path[j]
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
export function movePath(path: Pos[], dx: number, dy: number) {
  const { x1, x2, y1, y2 } = bounds(path)
  return path.map((p) => ({
    x: clamp(p.x + clamp(dx, -x1, 1 - x2)),
    y: clamp(p.y + clamp(dy, -y1, 1 - y2)),
  }))
}
export function writable(b: Book, l: Layer) {
  const { r, v } = active(b)
  return v.layers?.some((a) => a.id === l.id) ? v.layers! : ((r.layers ??= {})[v.id] ??= [])
}
export function masks(v: View, r: Run) {
  return layerList(v, r)
    .filter((l) => l.kind === 'fog' && !revealed(l, r))
    .map(geometry)
}
