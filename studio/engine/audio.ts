import { channel, type Mixer, type Asset } from '../data/model'
type Voice = { gain: GainNode; stop: () => void; asset: Asset }
let ctx: AudioContext | undefined
const voices = new Map<string, Voice>()
export function mixAudio(m: Mixer) {
  for (const v of voices.values())
    v.gain.gain.setTargetAtTime(
      m.volume * (m.channels.find((c) => c.id === channel(m, v.asset))?.gain ?? 0.5),
      ctx!.currentTime,
      0.02,
    )
}
export function silence() {
  for (const v of [...voices.values()]) v.stop()
}
export async function play(a: Asset, m: Mixer, notify: (ids: string[]) => void) {
  if (voices.has(a.id)) return voices.get(a.id)!.stop()
  const c = (ctx ??= new AudioContext())
  void c.resume()
  const gain = c.createGain()
  gain.connect(c.destination)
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
      audio.loop = channel(m, a) === 'music'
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
