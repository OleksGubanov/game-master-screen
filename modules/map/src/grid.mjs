import { applyToPoint, inverse } from 'transformation-matrix'

export const gridShapes = [
  ['square', 'Квадрат'],
  ['iso2', 'Изометрия 2:1'],
  ['iso30', 'Изометрия 30°'],
  ['diamond', 'Ромб 1:1'],
  ['flat', 'Гекс · грань'],
  ['pointy', 'Гекс · вершина'],
]
const aspects = { iso2: 0.5, iso30: 1 / Math.sqrt(3), diamond: 1 }
export function lattice(g) {
  const d = g.size
  const aspect = aspects[g.type]
  if (aspect) {
    const h = d * aspect
    // The two basis vectors meet at the top corner of cell (0, 0).
    const basis = { a: d / 2, b: h / 2, c: -d / 2, d: h / 2, e: g.x, f: g.y }
    return {
      basis,
      w: d,
      h,
      offsets: [
        [0, h / 2],
        [d / 2, 0],
      ],
    }
  }
  const r = d / Math.sqrt(3)
  const w = g.type === 'flat' ? 3 * r : d
  const h = g.type === 'pointy' ? 3 * r : d
  return {
    w,
    h,
    r,
    offsets:
      g.type === 'square'
        ? [[d / 2, d / 2]]
        : [
            [0, 0],
            [w / 2, h / 2],
          ],
  }
}
export function snap(g, p) {
  if (!g.snap) return p
  const { w, h, offsets, basis } = lattice(g)
  if (basis) {
    const local = applyToPoint(inverse(basis), p)
    return applyToPoint(basis, { x: Math.floor(local.x) + 0.5, y: Math.floor(local.y) + 0.5 })
  }
  const nearest = (v, origin, step) => origin + Math.round((v - origin) / step) * step
  const distance = (q) => Math.hypot(q.x - p.x, q.y - p.y)
  return offsets
    .map(([x, y]) => ({ x: nearest(p.x, g.x + x, w), y: nearest(p.y, g.y + y, h) }))
    .sort((a, b) => distance(a) - distance(b))[0]
}
