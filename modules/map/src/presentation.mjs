import { state, object, styleOf, ensure, address } from './world.mjs'
import { camera, transform } from './space.mjs'
import { surface, draw, canvas } from './render.mjs'

// Private policy fingerprint. Freeze content, but invalidate on permission
// changes, including domain undo. Never bind a snapshot to a debug channel.
export function policy(s, m) {
  const w = state(s)
  return JSON.stringify([
    m.public,
    m.image,
    m.grid.public,
    m.fog,
    m.fog.los ? m.terrain : null,
    m.layers.map((l) => [l.id, l.public, l.show]),
    m.marks.map((a) => [a.id, a.public, a.layer]),
    m.gates.map((g) => [g.id, g.public, g.discovered]),
    Object.values(m.tokens).map((t) => {
      const n = object(s, t.id),
        style = styleOf(w, t)
      return [
        t.id,
        t.public,
        n.secret,
        t.portrait,
        style.image,
        t.fields,
        style.fields,
        style.text,
        address(n)?.zone,
      ]
    }),
  ])
}
// Only opaque RGBA and monotonic ordering cross this boundary.
export class MapSource {
  #current
  #number = 0
  constructor(store, media, sink) {
    this.store = store
    this.media = media
    this.sink = sink
    this.stop = store.subscribe(null, () => this.update(true))
  }
  get active() {
    return !!this.#current
  }
  get mode() {
    return this.#current?.mode
  }
  start(id, mode, readCamera, width = 960, height = 540) {
    const m = state(this.store).maps[id]
    ensure(m?.public === true, 'Разрешите показ этой карты')
    ensure(['fit', 'follow', 'free', 'fixed', 'snapshot'].includes(mode), 'Неизвестная камера')
    this.clear()
    this.#current = {
      id,
      mode,
      readCamera,
      c: { ...readCamera() },
      width,
      height,
      policy: policy(this.store, m),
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
      if (!m?.public || (q.mode === 'snapshot' && q.policy !== policy(this.store, m)))
        return this.clear()
      if (q.mode === 'snapshot' && q.ready) return
      if (changed || !q.layer) {
        const light = w.zones[m.zone].light
        const signature = JSON.stringify([
          m.x,
          m.y,
          m.width,
          m.ratio,
          m.fog,
          m.terrain,
          light,
          light.clock ? w.hour : light.hour,
        ])
        if (signature !== q.surfaceSignature) {
          q.layer = surface(m, light, w.hour, this.media)
          q.surfaceSignature = signature
        }
      }
      const { width, height } = q
      const cameraValue = q.mode === 'fit' ? camera(m) : q.mode === 'follow' ? q.readCamera() : q.c
      if (!cameraValue) return this.clear()
      const g = canvas(width, height).getContext('2d')
      draw(g, width, height, this.store, m, cameraValue, this.media, q.layer)
      const pixels = g.getImageData(0, 0, width, height)
      seal(pixels, m, cameraValue, q.layer)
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
export function seal({ width, height, data }, m, c, { r, covered }) {
  const t = transform(m, c, width, height),
    o = t.screen(m)
  const sx = r.width / (m.width * t.k),
    sy = r.height / (m.width * m.ratio * t.k)
  for (let y = 0; y < height; y++) {
    const top = Math.floor((y - o.y) * sy),
      bottom = Math.ceil((y + 1 - o.y) * sy) - 1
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
      if (hide) {
        const i = (y * width + x) * 4
        data[i] = 12
        data[i + 1] = 16
        data[i + 2] = 26
        data[i + 3] = 255
      }
    }
  }
}
