// Audio stays in the trusted GM window. No media URLs or transport state go
// to the public renderer. Only levels and the loop preference are saved.
import { ensure } from '../modules/object-cards/core.mjs'

export class SoundDesk {
  constructor(assets, changed, notify, create = (url) => new Audio(url)) {
    this.assets = assets
    this.changed = changed
    this.notify = notify
    this.create = create
    this.effects = new Set()
    this.loop = null
    this.paused = false
  }
  get settings() {
    return this.assets.mix
  }
  get playing() {
    return !!this.loop || this.effects.size > 0
  }
  volume(channel, value) {
    ensure(
      ['background', 'effect'].includes(channel) &&
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 1,
      'Уровень от 0 до 100%',
    )
    this.settings[channel] = value
    if (channel === 'effect') for (const e of this.effects) e.audio.volume = value
    else if (this.loop) {
      clearInterval(this.fading)
      this.loop.audio.volume = value
    }
    this.changed()
  }
  repeat(value) {
    this.settings.loop = !!value
    if (this.loop) this.loop.audio.loop = !!value
    this.changed()
  }
  release(record) {
    record.audio.onended = record.audio.onerror = null
    record.audio.pause()
    record.audio.muted = true
    record.audio.removeAttribute('src')
    record.audio.load()
    if (record === this.loop) {
      this.loop = null
      this.paused = false
      clearInterval(this.fading)
    }
    this.effects.delete(record)
  }
  has(record) {
    return record === this.loop || this.effects.has(record)
  }
  async play(id, effect = false) {
    const url = this.assets.audio[id]
    ensure(url, 'Звук отсутствует. Выберите другой файл.')
    if (!effect && this.loop?.id === id && this.paused) return this.pause()
    const audio = this.create(url)
    const record = { id, audio }
    audio.loop = !effect && this.settings.loop
    audio.volume = effect ? this.settings.effect : this.settings.background
    if (effect) {
      if (this.effects.size >= 8) this.release(this.effects.values().next().value)
      this.effects.add(record)
    } else {
      if (this.loop) this.release(this.loop)
      this.loop = record
    }
    audio.onended = () => {
      if (!this.has(record)) return
      this.release(record)
      this.notify()
    }
    this.notify()
    try {
      await audio.play()
      // A stop or a newer selection may have won while the decoder started.
      if (!this.has(record)) return
      audio.onerror = () => {
        if (!this.has(record)) return
        this.release(record)
        this.notify('Ошибка воспроизведения · ' + this.assets.names[id])
      }
    } catch {
      if (!this.has(record) || (this.paused && this.loop === record)) return
      this.release(record)
      this.notify()
      throw Error('Не удалось воспроизвести «' + this.assets.names[id] + '»')
    }
  }
  async pause() {
    const current = this.loop
    if (!current) return
    clearInterval(this.fading)
    this.paused = !this.paused
    if (this.paused) current.audio.pause()
    else {
      current.audio.volume = this.settings.background
      try {
        await current.audio.play()
      } catch {
        if (current !== this.loop) return
        this.release(current)
        this.notify()
        throw Error('Не удалось продолжить фон')
      }
    }
    this.notify()
  }
  fade(duration = 1800) {
    const current = this.loop
    if (!current || this.paused) return this.stopBackground()
    clearInterval(this.fading)
    const start = performance.now(),
      initial = current.audio.volume
    this.fading = setInterval(() => {
      if (this.loop !== current) return clearInterval(this.fading)
      const progress = (performance.now() - start) / duration
      if (progress >= 1) return this.stopBackground()
      current.audio.volume = initial * (1 - progress)
    }, 30)
  }
  stopBackground() {
    if (this.loop) this.release(this.loop)
    this.notify()
  }
  stop(id) {
    if (this.loop && (!id || this.loop.id === id)) this.release(this.loop)
    for (const e of this.effects) if (!id || e.id === id) this.release(e)
    this.notify()
  }
}
