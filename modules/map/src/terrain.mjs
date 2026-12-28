// Height, sight and illumination share coordinates but never share masks.
export function raster(m, original, limit = 256) {
  const width = Math.max(1, Math.round(limit / Math.max(1, m.ratio)))
  const height = Math.max(1, Math.round(width * m.ratio)),
    step = m.width / width
  const z = new Float32Array(width * height)
  if (original) for (let i = 0; i < z.length; i++) z[i] = (original[i] * m.terrain.range) / 255
  const r = { width, height, step, z, x: m.x, y: m.y }
  for (const shape of m.terrain.edits) {
    visitShape(r, shape, (i) => {
      z[i] =
        shape.mode === 'reset'
          ? ((original?.[i] || 0) * m.terrain.range) / 255
          : shape.mode === 'add'
            ? z[i] + shape.value
            : shape.value
    })
  }
  return r
}
export function index(r, p) {
  const i = Math.floor((p.x - r.x) / r.step),
    j = Math.floor((p.y - r.y) / r.step)
  return i < 0 || j < 0 || i >= r.width || j >= r.height ? -1 : j * r.width + i
}
export function cell(r, i) {
  return {
    x: r.x + ((i % r.width) + 0.5) * r.step,
    y: r.y + (Math.floor(i / r.width) + 0.5) * r.step,
  }
}
export function segment(p, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const f = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
  )
  return Math.hypot(p.x - a.x - f * dx, p.y - a.y - f * dy)
}
export function inside(shape, p) {
  const { points, kind, radius } = shape,
    a = points[0],
    b = points.at(-1)
  if (kind === 'rect') return (p.x - a.x) * (p.x - b.x) <= 0 && (p.y - a.y) * (p.y - b.y) <= 0
  if (kind === 'ellipse')
    return (
      Math.hypot(
        (2 * p.x - a.x - b.x) / (a.x - b.x || 0.0001),
        (2 * p.y - a.y - b.y) / (a.y - b.y || 0.0001),
      ) <= 1
    )
  return points.some((q, i) => segment(p, q, points[i - 1] || q) <= radius)
}
function visitShape(r, shape, visit) {
  const brush = shape.kind === 'brush'
  const count = brush ? shape.points.length : 1
  const visited = brush && count > 1 ? new Uint8Array(r.z.length) : null
  for (let n = 0; n < count; n++) {
    const a = shape.points[Math.max(0, n - 1)]
    const b = brush ? shape.points[n] : shape.points.at(-1)
    const k = brush ? shape.radius : 0
    const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - k - r.x) / r.step)),
      x1 = Math.min(r.width - 1, Math.floor((Math.max(a.x, b.x) + k - r.x) / r.step))
    const y0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - k - r.y) / r.step)),
      y1 = Math.min(r.height - 1, Math.floor((Math.max(a.y, b.y) + k - r.y) / r.step))
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const i = y * r.width + x
        if (visited?.[i]) continue
        const p = cell(r, i)
        if (brush ? segment(p, a, b) > k : !inside(shape, p)) continue
        if (visited) visited[i] = 1
        visit(i)
      }
  }
}
export function fogCells(r, fog) {
  const result = new Uint8Array(r.z.length).fill(Number(fog.cover))
  for (const stroke of fog.strokes)
    visitShape(r, stroke, (i) => {
      result[i] = Number(!!stroke.cover)
    })
  if (fog.los)
    for (let i = 0; i < result.length; i++) {
      if (!result[i] && !sight(r, fog.los, cell(r, i))) result[i] = 1
    }
  return result
}
// Sample a finite segment at half-cell intervals, skipping both endpoints.
// The receiver starts at its own absolute elevation, including on steps.
export function clearRay(r, i, toX, toY, toZ, eye = 0) {
  if (Math.min(r.z[i] + eye, toZ) >= r.maxHeight) return true
  const x = (i % r.width) + 0.5,
    y = Math.floor(i / r.width) + 0.5
  const dx = toX - x,
    dy = toY - y,
    steps = Math.ceil(2 * Math.max(Math.abs(dx), Math.abs(dy)))
  const z = r.z[i] + eye,
    slope = (toZ - z) / (dx * dx + dy * dy || 1)
  for (let j = 1; j < steps; j++) {
    const u = Math.floor(x + (dx * j) / steps),
      v = Math.floor(y + (dy * j) / steps)
    if (u < 0 || v < 0 || u >= r.width || v >= r.height) break
    if (u === Math.floor(toX) && v === Math.floor(toY)) break
    // Compare at the cell centre projected onto the ray. Comparing at entry
    // spuriously shadows a smooth rising slope at half-cell steps.
    const along = (u + 0.5 - x) * dx + (v + 0.5 - y) * dy
    if (v * r.width + u !== i && r.z[v * r.width + u] > z + along * slope + 0.002) return false
  }
  return true
}
export function sight(r, eye, p) {
  const i = index(r, p),
    j = index(r, eye)
  if (i < 0 || j < 0 || Math.hypot(p.x - eye.x, p.y - eye.y) > eye.range) return false
  return clearRay(r, i, (eye.x - r.x) / r.step, (eye.y - r.y) / r.step, r.z[j] + eye.height, 1)
}
export function visible(r, fog, p) {
  if (fog.los && !sight(r, fog.los, p)) return false
  for (let j = fog.strokes.length - 1; j >= 0; j--) {
    const s = fog.strokes[j]
    if (inside(s, p)) return !s.cover
  }
  return !fog.cover
}
export const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
const rad = Math.PI / 180
export function sources(r, light, hour, covered) {
  const t = light.clock ? hour : light.hour
  const day = Math.max(0, Math.sin(((t - 6) * Math.PI) / 12))
  const sun = day > 0,
    body = sun ? light.sun : light.moon
  const d = Math.hypot(r.width, r.height) + 2
  return {
    ambient: light.ambient * (0.28 + 0.72 * day),
    power: body.alt <= 0 ? 0 : (1 - light.cloud) * (sun ? 0.9 * day : 0.35),
    dx: d * Math.cos(body.angle * rad),
    dy: d * Math.sin(body.angle * rad),
    dz: d * r.step * Math.tan(body.alt * rad),
    tint: sun ? [1, 0.7 + 0.28 * day, 0.47 + 0.42 * day] : [0.48, 0.66, 1],
    lamps: light.lamps
      .filter(
        (p) => p.enabled !== false && !(light.viewer && covered && covered[index(r, p)] !== 0),
      )
      .map((p) => ({ ...p, rgb: rgb(p.color), z: (r.z[index(r, p)] ?? 0) + p.height })),
  }
}
export function illumination(r, i, src) {
  const arr = [src.ambient, src.ambient, src.ambient]
  const x = (i % r.width) + 0.5,
    y = Math.floor(i / r.width) + 0.5
  if (src.power && clearRay(r, i, x + src.dx, y + src.dy, r.z[i] + src.dz)) {
    for (let k = 0; k < 3; k++) arr[k] += src.power * src.tint[k]
  }
  for (const l of src.lamps) {
    const u = (l.x - r.x) / r.step,
      v = (l.y - r.y) / r.step
    const f = 1 - Math.hypot((u - x) * r.step, (v - y) * r.step, l.z - r.z[i]) / l.range
    if (f <= 0 || !clearRay(r, i, u, v, l.z)) continue
    const intensity = (l.strength ?? 2) * Math.pow(f, 0.25 + 3.5 * (l.softness ?? 0.5))
    for (let k = 0; k < 3; k++) arr[k] += l.rgb[k] * intensity
  }
  return arr
}
