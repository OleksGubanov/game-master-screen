import { clamp, type Grid, type Pos, type View } from '../data/model'
export const gridOf = (v: View): Grid =>
  v.mesh ?? {
    type: 'square',
    size: 5,
    x: 0,
    y: 0,
    color: '#ffe6ba',
    width: 1,
    opacity: 0.4,
    snap: false,
    players: v.grid,
  }
// Image width is 1000 logical units. Opposite edges of a hexagon are size units apart.
export function lattice(g: Grid) {
  const d = g.size * 10,
    r = d / Math.sqrt(3)
  const flat = g.type === 'flat'
  const w = flat ? 3 * r : d,
    h = g.type === 'pointy' ? 3 * r : d
  const centers =
    g.type === 'square'
      ? [[d / 2, d / 2]]
      : [
          [0, 0],
          [w / 2, h / 2],
        ]
  return { w, h, centers, r, ox: g.x * 10, oy: g.y * 10 }
}
export function snap(g: Grid, p: Pos, aspect: number) {
  if (!g.snap) return p
  const { w, h, centers, ox, oy } = lattice(g)
  const x = p.x * 1000 - ox,
    y = (p.y * 1000) / aspect - oy
  const candidates = centers.map(([cx, cy]) => ({
    x: cx + w * Math.round((x - cx) / w),
    y: cy + h * Math.round((y - cy) / h),
  }))
  const distance = (q: Pos) => Math.hypot(x - q.x, y - q.y)
  const q = candidates.sort((a, b) => distance(a) - distance(b))[0]
  return { x: clamp((q.x + ox) / 1000), y: clamp(((q.y + oy) * aspect) / 1000) }
}
