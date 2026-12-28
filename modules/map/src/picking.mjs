import RBush from 'rbush'
import { tokens } from './world.mjs'
import { distance } from './space.mjs'
import { inkContains } from './ink.mjs'
import { inside, segment } from './terrain.mjs'
import { radius } from './render.mjs'

function hitIndex(d, t) {
  const map = d.map
  if (d.pickCache?.map === map && d.pickCache.k === t.k) return d.pickCache.tree
  const items = []
  const add = (type, item, points, pad) => {
    const box = {
      minX: Infinity,
      minY: Infinity,
      maxX: -Infinity,
      maxY: -Infinity,
      type,
      item,
      order: items.length,
    }
    for (const p of points) {
      box.minX = Math.min(box.minX, p.x - pad)
      box.maxX = Math.max(box.maxX, p.x + pad)
      box.minY = Math.min(box.minY, p.y - pad)
      box.maxY = Math.max(box.maxY, p.y + pad)
    }
    if (type === 'mark' && item.kind === 'text') {
      const ctx = d.canvas.getContext('2d')
      ctx.save()
      ctx.font = 'bold ' + Math.max(13 / t.k, 0.55) + 'px system-ui'
      const width = ctx.measureText(item.text).width
      ctx.restore()
      const origin = item.points[0]
      box.minX = origin.x - 5 / t.k
      box.maxX = origin.x + width + 5 / t.k
      box.minY = origin.y - Math.max(13 / t.k, 0.55) - 4 / t.k
      box.maxY = origin.y + 5 / t.k
    }
    items.push(box)
  }
  const layers = new Map(map.layers.map((l, i) => [l.id, l.show ? i : -1]))
  for (const m of [...map.marks].sort((a, b) => layers.get(a.layer) - layers.get(b.layer))) {
    if (layers.get(m.layer) < 0) continue
    add('mark', m, m.points, (m.kind === 'text' ? 35 : 10) / t.k + (m.diameter || 0))
  }
  for (const g of map.gates) add('gate', g, [g.point], 36 / t.k)
  for (const token of tokens(d.s, map))
    add('token', token, [token], (radius(t, token) * 1.42 + 4) / t.k)
  const tree = new RBush().load(items)
  d.pickCache = { map, k: t.k, tree }
  return tree
}
export function pick(d, p, t) {
  const hits = hitIndex(d, t).search({ minX: p.x, maxX: p.x, minY: p.y, maxY: p.y })
  return hits
    .sort((a, b) => b.order - a.order)
    .find(({ type, item }) => {
      if (type === 'token') {
        const rad = (item.rotation * Math.PI) / 180
        const dx = (p.x - item.x) * t.k,
          dy = (p.y - item.y) * t.k
        const x = Math.abs(dx * Math.cos(rad) + dy * Math.sin(rad))
        const y = Math.abs(dy * Math.cos(rad) - dx * Math.sin(rad))
        const r = radius(t, item)
        return item.frame === 'square'
          ? Math.max(x, y) <= r + 4
          : item.frame === 'diamond'
            ? x + y <= 1.15 * r + 4
            : Math.hypot(x, y) <= r + 4
      }
      if (type === 'gate') return distance(item.point, p) * t.k < 36
      if (item.kind === 'text') return true
      if (['ellipse', 'rect'].includes(item.kind)) return inside(item, p)
      if (item.diameter && inkContains(item, p)) return true
      return item.points.some(
        (q, i) => segment(p, q, item.points[i - 1] || q) * t.k < (item.kind === 'text' ? 35 : 10),
      )
    })
}
export function lampAt(d, p, k) {
  const lamps = (d.v.draft?.light || d.zone.light).lamps
  const center = lamps.findLast((l) => distance(l, p) * k <= 12)
  if (center) return { lamp: center, type: 'lamp' }
  const handle = lamps.findLast((l) => Math.abs(distance(l, p) - l.range) * k <= 8)
  return handle && { lamp: handle, type: 'range' }
}
