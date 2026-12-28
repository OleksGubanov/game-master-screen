import { newer, sceneValid } from './protocol.mjs'
import { paintFrame, rasterOf } from './pixels.mjs'
export async function decode(value) {
  const img = new Image()
  img.src = value
  await img.decode()
  return img
}
function lettering(g, s, w, h) {
  const wrap = (width) => {
    const lines = []
    for (const para of s.split('\n')) {
      let line = ''
      for (const word of para.split(/\s+/)) {
        if (line && g.measureText(line + ' ' + word).width > width) {
          lines.push(line)
          line = ''
        }
        for (const char of (line ? ' ' : '') + word) {
          if (g.measureText(line + char).width > width) {
            lines.push(line)
            line = ''
          }
          line += char
        }
      }
      lines.push(line)
    }
    return lines
  }
  let fs = Math.min(w * 0.061, h * 0.102),
    lines
  do {
    g.font = '500 ' + fs + 'px Georgia, serif'
    lines = wrap(w * 0.84)
    if (lines.length * fs * 1.32 <= h * 0.88) break
    fs *= 0.86
  } while (fs > 1)
  g.fillStyle = 'rgba(10,16,23,.78)'
  const height = fs * (lines.length * 1.32 + 0.7)
  g.fillRect(-w * 0.47, -height / 2, w * 0.94, height)
  g.fillStyle = '#fffaed'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  lines.forEach((l, i) => g.fillText(l, 0, fs * 1.32 * (i - (lines.length - 1) / 2)))
}
export async function renderScene(scene, size) {
  const c = document.createElement('canvas')
  const w = (c.width = size.width),
    h = (c.height = size.height)
  const g = c.getContext('2d', { alpha: false })
  if (!scene) {
    g.fillStyle = '#000'
    g.fillRect(0, 0, w, h)
    return c
  }
  if (!sceneValid(scene)) throw Error('Некорректная композиция')
  const images = await Promise.all(
    scene.layers.map((l) => (l.type === 'image' ? decode(l.value) : null)),
  )
  g.fillStyle = scene.background
  g.fillRect(0, 0, w, h)
  scene.layers.forEach((l, i) => {
    g.save()
    g.translate(w * (0.5 + l.x / 100), h * (0.5 + l.y / 100))
    g.scale(l.scale / 100, l.scale / 100)
    const img = images[i]
    if (img) {
      const k = Math.min(w / img.width, h / img.height)
      g.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k)
    } else lettering(g, l.value, w, h)
    g.restore()
  })
  return c
}
export function dimensions() {
  return {
    width: Math.max(1, Math.round(innerWidth * devicePixelRatio)),
    height: Math.max(1, Math.round(innerHeight * devicePixelRatio)),
  }
}
export function receiveFrames(ack, draw = renderScene) {
  let last = { session: 0, rev: 0 },
    liveCanvas,
    painted = 0,
    ticket = 0
  const clear = () => {
    ticket++
    liveCanvas = null
    painted = 0
    document.body.replaceChildren()
  }
  const receive = async (p) => {
    if (!newer(p, last)) return
    last = { session: p.session, rev: p.rev }
    if (!p.scene) clear()
    const current = ++ticket
    try {
      const frame = rasterOf(p.scene)
      const canvas = frame
        ? paintFrame(frame, liveCanvas, painted)
        : await draw(p.scene, dimensions())
      if (current !== ticket) return
      if (canvas !== liveCanvas) document.body.replaceChildren(canvas)
      liveCanvas = frame ? canvas : null
      painted = p.rev
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (current === ticket) ack({ ...last, state: p.scene ? 'drawn' : 'black' }, canvas)
        }),
      )
    } catch {
      if (current === ticket) {
        clear()
        ack({ ...last, state: 'error' })
      }
    }
  }
  return { receive, clear }
}
