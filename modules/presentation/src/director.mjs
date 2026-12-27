import { sceneValid } from './protocol.mjs'

export async function compose(draft, sources, size, preview = false) {
  const layers = []
  for (const l of draft.layers.filter((item) => item.visible)) {
    const { type, value } = await sources.resolve(l, size, preview)
    layers.push({ type, value, x: l.x, y: l.y, scale: l.scale })
  }
  const scene = { background: draft.background, layers }
  if (!sceneValid(scene)) throw Error('Проверьте слои и размер кадра')
  return scene
}

export class Director {
  constructor(host, sources, changed) {
    this.host = host
    this.sources = sources
    this.changed = changed
    this.session = 0
    this.ticket = 0
    this.rev = 0
    this.status = 'offline'
    this.offHost = host.listen((e) => this.event(e))
    this.offSources = sources.subscribe((e) => this.invalidate(e))
  }
  reset(status) {
    clearTimeout(this.loadTimer)
    this.ticket++
    this.sources.stop()
    this.active = null
    this.pending = null
    this.busy = false
    this.dirty = false
    this.paused = false
    this.frozen = false
    this.confirmed = null
    this.status = status
  }
  curtain(reason = 'hidden') {
    this.reason = this.session ? reason : null
    this.reset(this.session ? 'hiding' : 'offline')
    this.host.black()
    this.changed()
  }
  event(e) {
    if (e.kind === 'offline' || e.kind === 'error') {
      this.session = 0
      this.reason = null
      this.reset(e.kind)
    } else if (e.kind === 'sending' && e.rev === 0) {
      if (e.session <= this.session) return
      this.reset('hiding')
      this.session = e.session
      this.rev = 0
      this.size = e.size
    } else if (e.kind === 'ack') {
      if (e.session !== this.session || e.rev !== this.rev || !this.session) return
      if (e.rev === 0) {
        if (this.status !== 'hiding') return
        this.status = this.reason || 'hidden'
        this.reason = null
      } else {
        if (!this.pending || this.status === 'hiding') return
        this.pending = null
        this.status = this.frozen ? 'frozen' : this.paused ? 'paused' : 'live'
        this.confirmed = { rev: e.rev, image: e.image }
        this.sources.audible?.()
        if (this.dirty && !this.frozen) this.refresh()
      }
    }
    this.changed()
  }
  allowed() {
    return this.active?.layers.every((l) => this.sources.allowed(l)) === true
  }
  invalidate({ id, revoke = false }) {
    if (!this.active?.layers.some((l) => l.id === id)) return
    if (revoke || !this.allowed()) return this.curtain('revoked')
    if (!this.frozen) this.refresh()
  }
  publish(draft, sound = false) {
    if (!this.session || this.status === 'hiding' || this.pending || this.busy) return false
    const next = structuredClone(draft)
    next.layers = next.layers.filter((l) => l.visible)
    if (!next.layers.length || !next.layers.every((l) => this.sources.allowed(l))) return false
    this.sources.stop()
    this.ticket++
    this.active = next
    this.frozen = this.paused = this.dirty = false
    this.confirmed = null
    this.status = 'loading'
    try {
      this.sources.start(next.layers, sound)
      this.changed()
      this.refresh()
      return true
    } catch {
      this.curtain('failed')
      return false
    }
  }
  async refresh() {
    if (!this.active || this.frozen) return
    if (this.pending || this.busy) {
      this.dirty = true
      return
    }
    const job = ++this.ticket
    this.dirty = false
    this.busy = true
    this.loadTimer = setTimeout(() => {
      if (job === this.ticket) this.curtain('failed')
    }, 8000)
    try {
      const scene = await compose(this.active, this.sources, this.size)
      if (job !== this.ticket) return
      clearTimeout(this.loadTimer)
      this.busy = false
      if (!this.allowed()) return this.curtain('revoked')
      const packet = { session: this.session, rev: ++this.rev, scene }
      this.pending = this.rev
      if (!this.confirmed) this.status = 'sending'
      this.changed()
      this.host.send(packet)
    } catch {
      if (job === this.ticket) this.curtain('failed')
    }
  }
  toggleFreeze() {
    if (!this.active || !this.confirmed) return
    if (!this.allowed()) return this.curtain('revoked')
    this.frozen = !this.frozen
    if (this.frozen && this.busy) {
      clearTimeout(this.loadTimer)
      this.ticket++
      this.busy = false
    }
    this.sources.pause(this.frozen || this.paused)
    if (!this.pending) this.status = this.frozen ? 'frozen' : this.paused ? 'paused' : 'live'
    if (!this.frozen) this.refresh()
    this.changed()
  }
  togglePause() {
    if (!this.active || this.frozen || !this.sources.videoActive()) return
    this.paused = !this.paused
    this.sources.pause(this.paused)
    if (!this.pending) this.status = this.paused ? 'paused' : 'live'
    this.changed()
  }
  dispose() {
    this.offSources()
    this.offHost()
    this.reset('offline')
    this.host.disconnect()
  }
}
