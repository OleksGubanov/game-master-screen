import { state, object, styleOf, ensure, address, publicField } from './world.mjs'
import { camera, transform } from './space.mjs'
import { surface, draw, canvas, terrainGrid } from './render.mjs'

import { fogCells, index } from './terrain.mjs'

// A moving light must never disclose a hidden character by its glow.
export function publicLight(s, m) {
  const light = state(s).zones[m.zone].light
  return {
    ...light,
    viewer: true,
    lamps: light.lamps.filter((l) => {
      if (!l.owner) return true
      if (!m.tokens[l.owner]?.public) return false
      const n = object(s, l.owner),
        p = address(n)
      return !n.secret && p?.zone === m.zone && p.x === l.x && p.y === l.y
    }),
  }
}

// GM-only list of what the previous frame could reveal. Compare actual fog
// cells, so revealing an area or moving a visible token needs no blackout.
export function mapAccess(s, m, media, previous) {
  const geometry = JSON.stringify([m.x, m.y, m.width, m.ratio])
  const signature = JSON.stringify([geometry, m.fog, m.fog.los && m.terrain])
  let mask = previous?.mask
  if (mask?.signature !== signature) {
    const r = terrainGrid(m.fog.los ? m : { ...m, terrain: { edits: [] } }, media)
    mask = { signature, geometry, r, covered: fogCells(r, m.fog) }
  }
  const visible = (p) => mask.covered[index(mask.r, p)] === 0
  const grants = new Set()
  const grant = (...key) => grants.add(JSON.stringify(key))
  if (m.public) grant('map', m.image)
  if (m.grid.public) grant('grid')
  const light = publicLight(s, m)
  if (light.enabled)
    for (const lamp of light.lamps)
      if (lamp.enabled !== false && visible(lamp)) grant('lamp', lamp.id, !!lamp.marker)
  for (const a of m.marks) {
    const layer = m.layers.find((l) => l.id === a.layer)
    if (a.public && layer?.public && layer.show) grant('mark', a.id)
  }
  for (const g of m.gates) if (g.public && g.discovered && visible(g.point)) grant('gate', g.id)
  for (const t of Object.values(m.tokens)) {
    const n = object(s, t.id),
      p = address(n)
    if (!t.public || n.secret || p?.zone !== m.zone || !visible(p)) continue
    grant('token', t.id)
    const style = styleOf(state(s), t)
    if (t.portrait && style.image) grant('portrait', t.id, style.image)
    if (style.text && publicField(n, t, 'identification/name')) grant('name', t.id)
    for (const ref of style.fields) if (publicField(n, t, ref)) grant('field', t.id, ref)
  }
  return { mask, grants }
}
export function accessReduced(before, after) {
  if (
    before.mask !== after.mask &&
    (before.mask.geometry !== after.mask.geometry ||
      after.mask.covered.some((cell, i) => cell && !before.mask.covered[i]))
  )
    return true
  for (const key of before.grants) if (!after.grants.has(key)) return true
  return false
}
// Only opaque RGBA and monotonic ordering cross this boundary.
export class MapSource {
  #current
  #number = 0
  constructor(store, media, sink, cache) {
    this.store = store
    this.media = media
    this.sink = sink
    this.cache = cache
    // A one-shot projection is driven by the host and needs no subscription.
    this.stop = cache ? () => {} : store.subscribe(null, () => this.update(true))
  }
  get active() {
    return !!this.#current
  }
  get mode() {
    return this.#current?.mode
  }
  start(id, mode, readCamera, width = 960, height = 540, motion) {
    const m = state(this.store).maps[id]
    ensure(m?.public === true, 'Разрешите показ этой карты')
    ensure(['fit', 'follow', 'free', 'fixed', 'snapshot'].includes(mode), 'Неизвестная камера')
    this.clear()
    this.#current = {
      id,
      mode,
      readCamera,
      motion,
      c: { ...readCamera() },
      width,
      height,
      access: mode === 'snapshot' ? mapAccess(this.store, m, this.media) : null,
    }
    this.update(true)
  }
  pan(dx, dy, factor = 1) {
    const a = this.#current
    ensure(a?.mode === 'free', 'Нужен независимый ракурс')
    a.c.x += dx
    a.c.y += dy
    a.c.zoom = Math.max(0.15, Math.min(24, a.c.zoom * factor))
    this.update()
  }
  update(changed = false) {
    const q = this.#current
    if (!q) return
    try {
      const w = state(this.store),
        m = w.maps[q.id]
      if (
        !m?.public ||
        (q.mode === 'snapshot' &&
          accessReduced(q.access, mapAccess(this.store, m, this.media, q.access)))
      )
        return this.clear()
      if (q.mode === 'snapshot' && q.ready) return
      if (changed || !q.layer) {
        const light = publicLight(this.store, m)
        const signature = JSON.stringify([
          m.id,
          m.x,
          m.y,
          m.width,
          m.ratio,
          m.fog,
          m.terrain,
          light,
          light.clock ? w.hour : light.hour,
        ])
        const shared = this.cache
        const heightSource = this.media.get(m.terrain.source)
        if (shared && signature === shared.signature && shared.heightSource === heightSource) {
          q.layer = shared.layer
        } else if (signature !== q.surfaceSignature) {
          q.layer = surface(m, light, w.hour, this.media)
          q.surfaceSignature = signature
          if (shared) Object.assign(shared, { signature, heightSource, layer: q.layer })
        }
      }
      const { width, height } = q
      const cameraValue = q.mode === 'fit' ? camera(m) : q.mode === 'follow' ? q.readCamera() : q.c
      if (!cameraValue) return this.clear()
      const cache = this.cache || q
      if (cache.canvas?.width !== width || cache.canvas.height !== height) {
        cache.canvas = canvas(width, height)
        cache.background = { canvas: canvas(width, height) }
      }
      const g = cache.canvas.getContext('2d', { willReadFrequently: true, alpha: false })
      draw(
        g,
        width,
        height,
        this.store,
        m,
        cameraValue,
        this.media,
        q.layer,
        null,
        0,
        q.motion,
        cache.background,
      )
      const pixels = g.getImageData(0, 0, width, height)
      seal(pixels, m, cameraValue, q.layer, cache)
      q.ready = true
      this.sink({ seq: ++this.#number, pixels })
    } catch (error) {
      this.clear()
      throw error
    }
  }
  clear() {
    this.#current = null
    this.sink({ seq: ++this.#number, pixels: null })
  }
  dispose() {
    this.clear()
    this.stop()
  }
}
export function consumer(target) {
  let seq = 0
  return (frame) => {
    if (frame.seq <= seq) return false
    seq = frame.seq
    const { pixels } = frame
    target.width = pixels?.width || 1
    target.height = pixels?.height || 1
    const g = target.getContext('2d', { alpha: false })
    if (pixels) g.putImageData(pixels, 0, 0)
    else g.fillRect(0, 0, 1, 1)
    return true
  }
}

// Canvas antialiasing at fractional viewport edges must never leave a
// transparent seam. Cover every output pixel overlapping any hidden cell.
export function seal({ width, height, data }, m, c, { r, covered }, cache = {}) {
  const t = transform(m, c, width, height),
    o = t.screen(m)
  const sx = r.width / (m.width * t.k),
    sy = r.height / (m.width * m.ratio * t.k)
  const keys = [covered, width, height, o.x, o.y, sx, sy]
  // Cache only opaque spans computed from exactly this mask and camera.
  // New content (tokens, labels and markers) is always sealed after drawing.
  if (!cache.sealKeys || keys.some((k, i) => k !== cache.sealKeys[i])) {
    cache.spans = sealedSpans(width, height, r, covered, o, sx, sy)
    cache.sealKeys = keys
  }
  const pixels = new Uint32Array(data.buffer, data.byteOffset, width * height)
  const color = new Uint32Array(new Uint8Array([12, 16, 26, 255]).buffer)[0]
  for (let i = 0; i < cache.spans.length; i += 2)
    pixels.fill(color, cache.spans[i], cache.spans[i + 1])
}

function sealedSpans(width, height, r, covered, o, sx, sy) {
  const spans = []
  let lastTop, lastBottom, row
  for (let y = 0; y < height; y++) {
    const top = Math.floor((y - o.y) * sy),
      bottom = Math.ceil((y + 1 - o.y) * sy) - 1
    if (top !== lastTop || bottom !== lastBottom) {
      lastTop = top
      lastBottom = bottom
      row = []
      let masked = false
      for (let x = 0; x < width; x++) {
        const left = Math.floor((x - o.x) * sx),
          right = Math.ceil((x + 1 - o.x) * sx) - 1
        let hide = left < 0 || right >= r.width || top < 0 || bottom >= r.height
        for (let v = top; !hide && v <= bottom; v++)
          for (let u = left; u <= right; u++)
            if (covered[v * r.width + u]) {
              hide = true
              break
            }
        if (hide !== masked) row.push(x)
        masked = hide
      }
      if (masked) row.push(width)
    }
    for (const boundary of row) spans.push(y * width + boundary)
  }
  return new Uint32Array(spans)
}
