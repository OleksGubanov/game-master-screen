import { rasterOf } from './pixels.mjs'
// Only renderer-safe values. Private IDs never enter the envelope.
export const exact = (o, fields) =>
  !!o &&
  typeof o === 'object' &&
  !Array.isArray(o) &&
  Object.keys(o).length === fields.length &&
  fields.every((k) => Object.hasOwn(o, k))
const between = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi
const positive = (n) => Number.isSafeInteger(n) && n > 0
export const viewport = (o) =>
  exact(o, ['width', 'height']) &&
  positive(o.width) &&
  positive(o.height) &&
  o.width <= 8192 &&
  o.height <= 8192 &&
  o.width * o.height <= 34000000
export const color = (c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)
export const placement = (o) =>
  between(o.x, -100, 100) && between(o.y, -100, 100) && between(o.scale, 5, 300)
function validPixels(v) {
  if (!exact(v, ['width', 'height', 'x', 'y', 'w', 'h', 'base', 'bytes'])) return false
  const { width, height, x, y, w, h, base, bytes } = v
  return (
    positive(width) &&
    positive(height) &&
    width <= 3840 &&
    height <= 2160 &&
    positive(w) &&
    positive(h) &&
    Number.isSafeInteger(x) &&
    Number.isSafeInteger(y) &&
    x >= 0 &&
    y >= 0 &&
    x + w <= width &&
    y + h <= height &&
    (positive(base) || (base === 0 && w === width && h === height)) &&
    bytes instanceof ArrayBuffer &&
    bytes.byteLength === w * h * 4
  )
}
export function sceneValid(o) {
  if (
    !exact(o, ['background', 'layers']) ||
    !color(o.background) ||
    !Array.isArray(o.layers) ||
    !o.layers.length ||
    o.layers.length > 12
  )
    return false
  let bytes = 0
  for (const l of o.layers) {
    if (!exact(l, ['x', 'y', 'scale', 'type', 'value']) || !placement(l)) return false
    if (l.type === 'pixels')
      return (
        o.layers.length === 1 && l.x === 0 && l.y === 0 && l.scale === 100 && validPixels(l.value)
      )
    if (typeof l.value !== 'string') return false
    bytes += l.value.length
    if (bytes > 32 * 1024 * 1024) return false
    if (l.type === 'text') {
      if (!l.value.trim() || l.value.length > 4000) return false
    } else if (
      l.type !== 'image' ||
      !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(l.value)
    )
      return false
  }
  return true
}
export const validPacket = (p) =>
  exact(p, ['session', 'rev', 'scene']) &&
  positive(p.session) &&
  Number.isSafeInteger(p.rev) &&
  p.rev >= 0 &&
  (p.scene === null || (p.rev > 0 && sceneValid(p.scene)))
export const validAck = (a) =>
  exact(a, ['session', 'rev', 'state']) &&
  positive(a.session) &&
  Number.isSafeInteger(a.rev) &&
  a.rev >= 0 &&
  ['black', 'drawn', 'error'].includes(a.state)
export function newer(p, last) {
  return (
    validPacket(p) &&
    (p.session > last.session ? p.rev === 0 : p.session === last.session && p.rev > last.rev)
  )
}

// Owned by the host. Every curtain rotates the session, invalidating queued sends.
export class OutputLink {
  constructor({ notify, deliver, disconnect, capture, timeout = 5000 }) {
    Object.assign(this, { notify, deliver, disconnect, capture, timeout })
    this.session = 0
  }
  start(size) {
    if (!viewport(size)) return this.disconnect()
    this.size = size
    this.black()
  }
  resize(size) {
    if (!this.size || !viewport(size)) return
    if (size.width === this.size.width && size.height === this.size.height) return
    this.size = size
    this.notify({ kind: 'resize', session: this.session, size })
  }
  stop() {
    clearTimeout(this.timer)
    this.pending = null
    this.size = null
    this.rev = 0
    this.session++
  }
  black() {
    if (!this.size) return
    this.session++
    this.issue({ session: this.session, rev: 0, scene: null })
  }
  send(p) {
    if (
      !this.size ||
      !validPacket(p) ||
      p.session !== this.session ||
      p.rev <= this.rev ||
      (this.pending && p.scene !== null && !(this.rev && rasterOf(p.scene)?.base === 0)) ||
      (rasterOf(p.scene)?.base && rasterOf(p.scene).base !== this.rev)
    )
      return false
    this.issue(p)
    return true
  }
  issue(p) {
    clearTimeout(this.timer)
    const { session, rev } = p
    this.rev = rev
    this.pending = { session, rev, black: p.scene === null }
    this.notify({ kind: 'sending', session, rev, size: this.size })
    this.timer = setTimeout(() => {
      this.notify({ kind: 'delayed', session, rev })
    }, this.timeout)
    this.deliver(p)
  }
  async ack(a, copy) {
    const pending = this.pending
    if (
      !pending ||
      pending.reading ||
      !validAck(a) ||
      a.session !== pending.session ||
      a.rev !== pending.rev
    )
      return false
    if (a.state === 'error' || pending.black !== (a.state === 'black')) {
      this.disconnect('error')
      return false
    }
    pending.reading = true
    try {
      const image = await this.capture(copy, a)
      if (pending !== this.pending) return false
      if (!image) throw Error()
      clearTimeout(this.timer)
      this.pending = null
      this.notify({ kind: 'ack', session: a.session, rev: a.rev, image })
      return true
    } catch {
      if (pending === this.pending) this.disconnect('error')
      return false
    }
  }
}
