import { useEffect, useRef, useState } from 'react'
import { Image, Film, Music2 } from 'lucide-react'
import type { Asset } from '../data/model'

async function waveform(a: Asset, seconds: number) {
  // Keep decoded PCM bounded even for long background tracks.
  if (!seconds || seconds > 600 || (a.binary?.size ?? a.src.length) > 32 * 1024 ** 2) return
  const data = a.binary ? await a.binary.arrayBuffer() : await (await fetch(a.src)).arrayBuffer()
  const buffer = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(data)
  const samples = buffer.getChannelData(0)
  const peaks = Array.from({ length: 64 }, (_, i) => {
    const start = Math.floor((samples.length * i) / 64),
      end = Math.floor((samples.length * (i + 1)) / 64)
    let peak = 0
    for (let j = start; j < end; j += Math.max(1, Math.floor((end - start) / 512)))
      peak = Math.max(peak, Math.abs(samples[j]))
    return peak
  })
  const top = Math.max(0.001, ...peaks)
  return peaks
    .map((p, i) => 'M' + (i * 3 + 1) + ' ' + (40 - (p / top) * 38) + 'v' + Math.max(1, (p / top) * 76))
    .join('')
}
type Preview = { wave?: string; image?: string; duration?: string }
const cache = new Map<string, Preview>()
const waiting = new Map<string, { a: Asset; listeners: Set<(p: Preview) => void>; active: boolean }>()
let running = 0
function capture(source: HTMLImageElement | HTMLVideoElement, w: number, h: number) {
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 420 / Math.max(w, h))
  canvas.width = w * scale
  canvas.height = h * scale
  canvas.getContext('2d')?.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/webp', 0.78)
}
function read(a: Asset) {
  return new Promise<Preview>((resolve) => {
    const el = document.createElement(a.kind === 'image' ? 'img' : a.kind)
    const preview: Preview = {}
    let done = false
    function finish() {
      if (done) return
      done = true
      clearTimeout(timer)
      el.removeAttribute('src')
      if (el instanceof HTMLMediaElement) el.load()
      resolve(preview)
    }
    const timer = setTimeout(finish, 6000)
    el.onerror = finish
    if (el instanceof HTMLImageElement)
      el.onload = () => {
        try {
          preview.image = capture(el, el.naturalWidth, el.naturalHeight)
        } finally {
          finish()
        }
      }
    else {
      el.preload = a.kind === 'audio' ? 'metadata' : 'auto'
      el.muted = true
      el.onloadedmetadata = () => {
        const t = Math.floor(el.duration)
        if (Number.isFinite(t))
          preview.duration = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
        if (a.kind === 'audio')
          void waveform(a, el.duration)
            .then((w) => (preview.wave = w))
            .catch(() => {})
            .finally(finish)
      }
      if (el instanceof HTMLVideoElement)
        el.onloadeddata = () => {
          try {
            preview.image = capture(el, el.videoWidth, el.videoHeight)
          } finally {
            finish()
          }
        }
    }
    el.src = a.src
  })
}
function pump() {
  for (const [key, job] of waiting) {
    if (running >= 3) return
    if (job.active) continue
    if (!job.listeners.size) {
      waiting.delete(key)
      continue
    }
    running++
    job.active = true
    void read(job.a)
      .then((p) => {
        cache.set(key, p)
        if (cache.size > 320) cache.delete(cache.keys().next().value!)
        job.listeners.forEach((set) => set(p))
      })
      .finally(() => {
        waiting.delete(key)
        running--
        pump()
      })
  }
}
export function Thumb({ a, project }: { a: Asset; project: string }) {
  const key = project + '/' + a.id + '/' + (a.revision ?? '')
  const ref = useRef<HTMLSpanElement>(null),
    [preview, set] = useState(cache.get(key))
  useEffect(() => {
    set(cache.get(key))
    if (!a.src || cache.has(key)) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) {
          waiting.get(key)?.listeners.delete(set)
          return
        }
        if (cache.has(key)) {
          set(cache.get(key))
          io.disconnect()
          return
        }
        if (!waiting.has(key)) waiting.set(key, { a, listeners: new Set(), active: false })
        waiting.get(key)!.listeners.add(set)
        pump()
      },
      { rootMargin: '90px' },
    )
    io.observe(ref.current!)
    return () => {
      io.disconnect()
      waiting.get(key)?.listeners.delete(set)
    }
  }, [key, a.src])
  const Icon = a.kind === 'image' ? Image : a.kind === 'audio' ? Music2 : Film
  return (
    <span ref={ref} className={'amThumb ' + a.kind}>
      {preview?.wave ? (
        <svg className="wave" viewBox="0 0 192 80" preserveAspectRatio="none">
          <path d={preview.wave} stroke="currentColor" strokeWidth={2} />
        </svg>
      ) : preview?.image ? (
        <img src={preview.image} alt="" draggable={false} />
      ) : (
        <Icon size={34} />
      )}
      {preview?.duration && <small>{preview.duration}</small>}
    </span>
  )
}
