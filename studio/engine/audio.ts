import { log } from './diagnostics'
import { useSyncExternalStore } from 'react'
import { channel, clamp, type Mixer, type Asset } from '../data/model'
type Voice = { gain: GainNode; stop: () => void; asset: Asset }
let ctx: AudioContext | undefined
const voices = new Map<string, Voice>()
const buses = new Map<
  string,
  { meter: AnalyserNode; samples: Float32Array<ArrayBuffer>; gain: GainNode }
>()
let mixer: Mixer
function bus(id: string) {
  const c = ctx!
  if (!buses.has(id)) {
    const meter = c.createAnalyser(),
      gain = c.createGain()
    meter.fftSize = 1024
    gain.connect(meter).connect(c.destination)
    buses.set(id, { meter, samples: new Float32Array(meter.fftSize), gain })
  }
  return buses.get(id)!
}
// Peak in the last sampling window, normalized from -60 .. 0 dB.
export function peak(id: string) {
  const source = buses.get(id)
  if (!source) return 0
  source.meter.getFloatTimeDomainData(source.samples)
  let signal = 0
  for (const sample of source.samples) signal = Math.max(signal, Math.abs(sample))
  return clamp((20 * Math.log10(Math.max(signal, 0.001)) + 60) / 60)
}
type Queue = { list: Asset[]; index: number; paused: boolean; error?: string }
let current: Queue = { list: [], index: 0, paused: false }
let audio: HTMLAudioElement | undefined, background: GainNode | undefined
const listeners = new Set<() => void>()
export const useSong = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    () => current,
  )
function emit(patch: Partial<Queue>) {
  if (patch.error) log('media', 'playback', 'error')
  current = { ...current, ...patch }
  listeners.forEach((fn) => fn())
}
export const playhead = () => ({ elapsed: audio?.currentTime || 0, duration: audio?.duration || 0 })
export function seek(t: number) {
  if (audio && isFinite(audio.duration)) audio.currentTime = clamp(t, 0, audio.duration)
}
export function syncRoutes(assets:Asset[],mix:Mixer){
  if(!voices.size&&!current.list.length)return
  const live=new Map(assets.map(a=>[a.id,a]))
  for(const v of voices.values())v.asset=live.get(v.asset.id)??v.asset
  if(current.list.length)emit({list:current.list.map(a=>live.get(a.id)??a)})
  mixAudio(mix)
}
export function mixAudio(m: Mixer) {
  mixer = m
  if (!ctx) return
  for (const c of m.channels) {
    const { gain } = bus(c.id)
    gain.gain.setTargetAtTime(m.muted?.includes(c.id) ? 0 : m.volume * c.gain, ctx.currentTime, 0.012)
  }
  for (const v of voices.values()) {
    v.gain.disconnect()
    v.gain.connect(bus(channel(m, v.asset)).gain)
  }
  if (background && current.list[current.index]) {
    background.disconnect()
    background.connect(bus(channel(m, current.list[current.index])).gain)
  }
}
function stopPlayer() {
  if (audio) {
    audio.onended = null
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }
  audio = undefined
  background?.disconnect()
  background = undefined
}
export function stopMusic() {
  stopPlayer()
  emit({ list: [], index: 0, paused: false, error: '' })
}
export function silence() {
  stopMusic()
  for (const v of [...voices.values()]) v.stop()
}
export function pauseMusic() {
  if (!audio) return
  if (!audio.paused) {
    audio.pause()
    emit({ paused: true })
  } else {
    void audio
      .play()
      .then(() => emit({ paused: false, error: '' }))
      .catch(() => emit({ error: 'Проверьте файл' }))
  }
}
export function skip(by: number) {
  if (!current.list.length) return
  queue(current.list, (current.index + by + current.list.length) % current.list.length, mixer)
}
export function queue(list: Asset[], index: number, mix: Mixer) {
  const track = list[index]
  if (!track?.src || track.kind !== 'audio') return
  stopPlayer()
  const c = (ctx ??= new AudioContext())
  void c.resume()
  const elem = (audio = new Audio(track.src))
  background = c.createGain()
  c.createMediaElementSource(elem).connect(background)
  emit({ list, index, paused: false, error: '' })
  mixAudio(mix)
  elem.onended = () => {
    if (audio !== elem) return
    if (mixer.repeat === 'none' && index === list.length - 1) stopMusic()
    else skip(mixer.repeat === 'one' ? 0 : 1)
  }
  void elem.play().catch(() => {
    if (elem === audio) emit({ paused: true, error: 'Не удалось воспроизвести · ' + track.name })
  })
}

export async function play(a: Asset, m: Mixer, notify: (ids: string[]) => void) {
  if (!a.src && !['rain', 'lute', 'knock', 'thunder'].includes(a.id)) throw Error('Missing audio')
  if (voices.has(a.id)) return voices.get(a.id)!.stop()
  const c = (ctx ??= new AudioContext())
  void c.resume()
  const gain = c.createGain()

  const off: (() => void)[] = []
  function stop() {
    if (voices.get(a.id)?.gain !== gain) return
    voices.delete(a.id)
    off.forEach((f) => f())
    gain.disconnect()
    notify([...voices.keys()])
  }
  voices.set(a.id, { gain, stop, asset: a })
  mixAudio(m)
  notify([...voices.keys()])
  try {
    if (a.src) {
      const audio = new Audio(a.src)
      audio.loop = false
      c.createMediaElementSource(audio).connect(gain)
      audio.onended = stop
      off.push(() => {
        audio.pause()
        audio.removeAttribute('src')
      })
      await audio.play()
      return
    }
    function note(hz: number, duration: number, vol: number, delay = 0) {
      const t = c.currentTime + delay,
        g = c.createGain(),
        o = c.createOscillator()
      o.type = hz > 140 ? 'triangle' : 'sine'
      o.frequency.value = hz
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      o.connect(g)
      g.connect(gain)
      o.start(t)
      o.stop(t + duration)
    }
    if (a.id === 'lute') {
      let i = 0
      const melody = () => {
        const f = [
          146.83, 220, 293.66, 329.63, 349.23, 293.66, 220, 196, 130.81, 196, 261.63, 329.63, 293.66,
          220, 196, 164.81,
        ][i++ % 16]
        note(f, 2.1, 0.37)
        note(f * 2, 1, 0.12)
      }
      melody()
      const timer = setInterval(melody, 425)
      off.push(() => clearInterval(timer))
      return
    }
    if (a.id === 'knock') {
      ;[0, 0.23, 0.61].forEach((d) => {
        note(93, 0.27, 0.88, d)
        note(213, 0.09, 0.25, d)
      })
    } else {
      const rain = a.id === 'rain',
        buffer = c.createBuffer(1, c.sampleRate * 5, c.sampleRate)
      const wave = buffer.getChannelData(0)
      for (let i = 0; i < wave.length; i++)
        wave[i] = (Math.random() * 2 - 1) * (rain ? 0.28 : 4 * Math.exp(-i / c.sampleRate))
      const o = c.createBufferSource(),
        filter = c.createBiquadFilter()
      filter.frequency.value = rain ? 3600 : 125
      o.buffer = buffer
      o.loop = rain
      o.connect(filter)
      filter.connect(gain)
      o.start()
      off.push(() => o.stop())
      if (rain) return
    }
    const timer = setTimeout(stop, a.id === 'knock' ? 1050 : 4800)
    off.push(() => clearTimeout(timer))
  } catch (e) {
    stop()
    throw e
  }
}
export const queued = (id:string) => current.list.some(a=>a.id===id)
