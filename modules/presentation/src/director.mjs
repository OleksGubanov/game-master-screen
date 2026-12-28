import { sceneValid } from './protocol.mjs'
import { changedRegion, rasterOf } from './pixels.mjs'

function singleMap(draft) {
  const l = draft.layers[0]
  return draft.layers.length === 1 && l.visible && l.x === 0 && l.y === 0 && l.scale === 100
}

export async function compose(draft, sources, size, preview = false) {
  const layers = []
  for (const l of draft.layers.filter((item) => item.visible)) {
    const { type, value } = await sources.resolve(l, size, preview, !preview && singleMap(draft))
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
    this.ticket++
    this.sources.stop()
    this.displayed = null
    this.redacting = false
    this.active = null
    this.pending = null
    this.busy = false
    this.dirty = false
    this.paused = false
    this.frozen = false
    this.confirmed = null
    this.previousPixels = this.inFlightPixels = null
    this.delayed = false
    this.status = status
  }
  curtain(reason = 'hidden') {
    this.reason = this.session ? reason : null
    this.reset(this.session ? 'hiding' : 'offline')
    this.host.black()
    this.changed()
  }
  event(e) {
    if (e.kind === 'window') {
      this.window = e
    } else if (e.kind === 'delayed' && e.session === this.session && e.rev === this.rev) {
      this.delayed = true
    } else if (e.kind === 'resize' && e.session === this.session) {
      this.size = e.size
      this.refresh()
    } else if (['offline', 'removed', 'error'].includes(e.kind)) {
      this.window = null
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
      this.delayed = false
      if (e.rev === 0) {
        if (this.status !== 'hiding') return
        this.status = this.reason || 'hidden'
        this.reason = null
      } else {
        if (!this.pending || this.status === 'hiding') return
        this.pending = null
        if (this.redacting) {
          this.redacting = false
          this.status = this.frozen ? 'frozen' : 'loading'
          if (!this.frozen) this.refresh()
          this.changed()
          return
        }
        this.displayed = this.active
        this.previousPixels = this.inFlightPixels
        this.inFlightPixels = null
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
  invalidate({ id, revoke = false, redact = false }) {
    const uses = (scene) => scene?.layers.some((l) => l.id === id)
    const current = uses(this.active)
    // While switching materials the outgoing image is still on the screen.
    if (!current && !uses(this.displayed)) return
    if ((current && revoke) || !this.allowed()) return this.curtain('revoked')
    if (redact || revoke) {
      if (this.redacting) return
      // A revision within this session clears pixels immediately and cancels
      // any in-flight decode. Only an emergency curtain rotates the session.
      this.ticket++
      this.busy = false
      this.previousPixels = this.inFlightPixels = null
      this.displayed = this.confirmed = null
      // A live single map can immediately replace a restricted frame with
      // the full, sealed current map. Never wait for an older in-flight ACK.
      // Frozen views, mixed layers and failed projections close first.
      if (redact && current && !this.frozen && singleMap(this.active)) {
        try {
          const value = this.sources.sealed?.(this.active.layers[0], this.size)
          if (value) {
            const scene = {
              background: this.active.background,
              layers: [{ type: 'pixels', value, x: 0, y: 0, scale: 100 }],
            }
            if (sceneValid(scene) && this.allowed()) {
              this.dirty = false
              this.send(scene)
              return
            }
          }
        } catch {
          // A failed synchronous replacement must collapse to black.
        }
      }
      this.redacting = true
      this.status = 'redacting'
      this.pending = ++this.rev
      this.host.send({ session: this.session, rev: this.rev, scene: null })
      this.changed()
    } else if (current && !this.frozen) this.refresh()
  }
  publish(draft, sound = false) {
    if (!this.session || this.status === 'hiding' || this.pending || this.busy) return false
    const next = structuredClone(draft)
    next.layers = next.layers.filter((l) => l.visible)
    if (!next.layers.length || !next.layers.every((l) => this.sources.allowed(l))) return false
    this.sources.stop()
    this.ticket++
    this.active = next
    this.previousPixels = null
    this.frozen = this.paused = this.dirty = false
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
    try {
      const scene = await compose(this.active, this.sources, this.size)
      if (job !== this.ticket) return
      this.busy = false
      if (this.dirty) return this.refresh()
      if (!this.allowed()) return this.curtain('revoked')
      this.send(scene)
    } catch {
      if (job !== this.ticket) return
      this.busy = false
      if (this.dirty) return this.refresh()
      this.curtain('failed')
    }
  }
  send(scene) {
    const pixels = rasterOf(scene)
    this.inFlightPixels = pixels
    if (pixels)
      scene.layers[0].value = changedRegion(pixels, this.previousPixels, this.confirmed?.rev)
    const packet = { session: this.session, rev: ++this.rev, scene }
    this.pending = this.rev
    if (!this.confirmed) this.status = 'sending'
    this.changed()
    this.host.send(packet)
  }
  toggleFreeze() {
    if (!this.active || (!this.confirmed && !this.frozen)) return
    if (!this.allowed()) return this.curtain('revoked')
    this.frozen = !this.frozen
    if (this.frozen && this.busy) {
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
