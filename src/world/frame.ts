import { type World, type Of, type Point, type Fog, privateToken, nameOf } from './model'
import { gateEnd } from './queries'

export type Piece = Point & { label: string; size: number; image?: string }
export type Surface = { cols: number; rows: number; grid: boolean; background?: string }
export type PublicFrame =
  | ({ kind: 'map'; pieces: Piece[]; gates: Point[]; fog: Fog[] } & Surface)
  | { kind: 'card'; text: string; image?: string }
export type Images = Record<string, string>

export function surface(z: Of<'zone'>, m: Of<'map'>, images: Images): Surface {
  return { cols: z.cols, rows: z.rows, grid: z.grid, background: m.image ? images[m.image] : undefined }
}
// Produce opaque, non-overlapping runs. The order of reveal/cover strokes matters.
export function mask(z: Surface, strokes: Fog[]) {
  const runs: Fog[] = []
  if (!strokes.length) return runs
  const cells = new Uint8Array(z.cols * z.rows)
  for (const r of strokes)
    for (let y = r.y; y < r.y + r.h; y++) cells.fill(+r.cover, y * z.cols + r.x, y * z.cols + r.x + r.w)
  for (let y = 0; y < z.rows; y++) {
    let x = 0
    while (x < z.cols) {
      if (!cells[y * z.cols + x]) {
        x++
        continue
      }
      const start = x
      while (x < z.cols && cells[y * z.cols + x]) x++
      runs.push({ x: start, y, w: x - start, h: 1, cover: true })
    }
  }
  return runs
}

export function frame(w: World, id: string, images: Images): PublicFrame | null {
  const n = w.nodes[id]
  if (!n || n.archived) return null
  if (n.kind === 'material' && n.publicText.trim())
    return { kind: 'card', text: n.publicText, image: n.image ? images[n.image] : undefined }
  if (n.kind !== 'map') return null
  const z = w.nodes[n.zone]
  if (z.kind !== 'zone' || z.archived) return null
  const view = surface(z, n, images)
  const fog = mask(view, n.fog)
  const clear = (p: Point, r = 0.01) =>
    !fog.some((f) => p.x + r > f.x && p.x - r < f.x + f.w && p.y + r > f.y && p.y - r < f.y + f.h)
  const pieces: Piece[] = [],
    gates: Point[] = []
  for (const e of Object.values(w.edges)) {
    if (e.kind === 'located' && e.b === z.id && e.point) {
      const t = n.tokens[e.a] ?? privateToken,
        node = w.nodes[e.a]
      if (t.visible && t.public && !node.archived && clear(e.point, t.size / 2)) {
        pieces.push({
          x: e.point.x,
          y: e.point.y,
          label: nameOf(node),
          size: t.size,
          image: t.portrait && node.image ? images[node.image] : undefined,
        })
      }
    }
    if (e.kind === 'gate' && (e.a === z.id || e.b === z.id) && e.show && e.discovered) {
      const p = gateEnd(e, z.id)
      if (clear(p, 0.4)) gates.push({ x: p.x, y: p.y })
    }
  }
  return { kind: 'map', ...view, pieces, gates, fog }
}
