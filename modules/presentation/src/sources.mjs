// Source adapters live entirely in the trusted process.
export function raster(input, limit = 1920, format = 'image/png') {
  const width = input.videoWidth || input.naturalWidth || input.width
  const height = input.videoHeight || input.naturalHeight || input.height
  if (!width || !height) throw Error('Источник не готов')
  const ratio = Math.min(limit / width, limit / height, 1)
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(width * ratio))
  c.height = Math.max(1, Math.round(height * ratio))
  const g = c.getContext('2d', { alpha: false })
  g.drawImage(input, 0, 0, c.width, c.height)
  return c.toDataURL(format, 0.91)
}
// Map 26.2 uses a token allowlist. Cards 26.8 also has individual
// secret/unknown flags. Reject the projection if those grants disagree.
export function permittedMap(store, m, media) {
  if (m?.public !== true || [m.image, m.terrain.source].some((key) => key && !media.has(key)))
    return false
  for (const token of Object.values(m.tokens)) {
    if (!token.public) continue
    const node = store.get('nodes', token.id)
    if (!node || node.secret) continue
    for (const ref of token.fields) {
      const [def, key] = ref.split('/')
      const legacy=node.blocks.filter(b=>b.defId===def)
      const block=node.blocks.find(b=>b.id===def) ?? (legacy.length===1?legacy[0]:null)
      const field = block?.fields.find((f) => f.key === key)
      if (!field || block.secret || field.secret || field.unknown || field.links?.length)
        return false
    }
  }
  return true
}
export function mapProjection({ MapSource, store, media, map, master, current }, layer, size) {
  if (!permittedMap(store, current(), media)) throw Error('Доступ к карте закрыт')
  let result
  const k = Math.min(1, 3840 / size.width, 2160 / size.height)
  const w = Math.max(1, Math.round(size.width * k)),
    h = Math.max(1, Math.round(size.height * k))
  const renderer = new MapSource(store, media, (frame) => {
    if (frame.pixels) result = frame.pixels
  })
  try {
    renderer.start(map, layer.mode, () => (layer.mode === 'follow' ? master() : layer.camera), w, h)
    if (!result) throw Error('Показ карты закрыт')
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    c.getContext('2d', { alpha: false }).putImageData(result, 0, 0)
    return c.toDataURL()
  } finally {
    renderer.dispose()
  }
}
export function worldAdapters({ publicFrame, store, grant, scenarioWorld, canvas, map }) {
  return {
    card() {
      const data = publicFrame(store, grant())
      if (!data || !data.fields.length) throw Error('Поля карточки недоступны')
      return [
        data.label,
        ...data.fields.map((f) => (f.label ? f.label + ' · ' + f.value : String(f.value))),
      ].join('\n')
    },
    scenario() {
      const text = scenarioWorld.project(canvas).text
      if (!text.trim()) throw Error('Нет открытых фрагментов')
      return text
    },
    map: (layer, size) => mapProjection({ ...map, store }, layer, size),
  }
}

export class Sources {
  constructor() {
    this.items = new Map()
    this.listeners = new Set()
    this.playing = new Map()
  }
  add(id, item) {
    if (this.items.has(id)) throw Error('Повторный ID источника')
    this.items.set(id, item)
  }
  allowed(layer) {
    const item = this.items.get(layer.id)
    try {
      return !!item && item.granted === true && (!item.check || item.check(layer) === true)
    } catch {
      return false
    }
  }
  subscribe(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  notify(id, revoke = false) {
    for (const fn of this.listeners) fn({ id, revoke })
  }
  grant(id, granted) {
    const entry = this.items.get(id)
    if (!entry) return
    entry.granted = granted
    this.notify(id, !granted)
  }
  async resolve(layer, size, preview) {
    const { id } = layer,
      item = this.items.get(id)
    if (!this.allowed(layer)) throw Error('Доступ отозван')
    if (item.type === 'video') {
      const video = preview ? item.poster : this.playing.get(id)
      return { type: 'image', value: raster(video, 960, 'image/jpeg') }
    }
    const value = await item.read(layer, size)
    if (!this.allowed(layer)) throw Error('Доступ отозван')
    return { type: item.type === 'text' || item.type === 'card' ? 'text' : 'image', value }
  }
  videoActive() {
    return this.playing.size > 0
  }
  start(layers, sound) {
    for (const l of layers) {
      const item = this.items.get(l.id)
      if (item.type !== 'video' || this.playing.has(l.id)) continue
      const video = item.output
      video.muted = true
      video.currentTime = 0
      video.loop = true
      this.playing.set(l.id, video)
      this.sound = !!sound
      this.pause(false)
    }
    if (this.videoActive())
      this.timer = setInterval(() => {
        for (const [id, v] of this.playing) if (!v.paused && v.readyState >= 2) this.notify(id)
      }, 150)
  }
  audible() {
    for (const video of this.playing.values()) video.muted = !this.sound
  }
  pause(paused) {
    const ticket = (this.run = Symbol())
    for (const [id, video] of this.playing) {
      if (paused) video.pause()
      else
        video.play().catch(() => {
          if (this.run === ticket) this.notify(id, true)
        })
    }
  }
  stop() {
    clearInterval(this.timer)
    this.pause(true)
    for (const v of this.playing.values()) v.muted = true
    this.playing.clear()
    this.sound = false
  }
}
