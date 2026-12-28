import { imageDataRGB } from 'stackblur-canvas'
import { inkOutline } from './ink.mjs'
import { tokens } from './world.mjs'
import { lattice, transform, distance } from './space.mjs'
import { index, raster, illumination, sources, fogCells } from './terrain.mjs'
export function canvas(w, h) {
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
// Filter light on the receiving surface without blurring across height steps.
function softenLight(field, r, src) {
  const { width, height, step, z } = r
  const raw = new Uint8ClampedArray(field.data)
  if (width > 4 && height > 4) imageDataRGB(field, 0, 0, width, height, 2)
  const tilt = Math.hypot(src.dx, src.dy) || 1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const left = z[x ? i - 1 : i],
        right = z[x + 1 < width ? i + 1 : i]
      const top = z[y ? i - width : i],
        bottom = z[y + 1 < height ? i + width : i]
      const gx = (right - left) / (2 * step),
        gy = (bottom - top) / (2 * step)
      const facing = -(gx * src.dx + gy * src.dy) / (tilt * Math.hypot(1, gx, gy))
      const contrast = src.power ? 0.12 * facing : 0
      // Keep the contact edge and fine silhouettes on the original receiving plane.
      const edge = Math.max(
        Math.abs(left - z[i]),
        Math.abs(right - z[i]),
        Math.abs(top - z[i]),
        Math.abs(bottom - z[i]),
      )
      const keep = Math.min(1, edge / step)
      for (let k = 0; k < 3; k++) {
        const n = 4 * i + k
        field.data[n] = field.data[n] * (1 - keep) + raw[n] * keep + 255 * contrast
      }
    }
  }
}
export function terrainGrid(m, media, resolution = 256) {
  const { width, height } = raster({ ...m, terrain: { edits: [] } }, undefined, resolution)
  let source
  if (m.terrain.source) {
    const g = canvas(width, height).getContext('2d')
    g.drawImage(media.get(m.terrain.source), 0, 0, width, height)
    source = g.getImageData(0, 0, width, height).data.filter((_, i) => i % 4 === 0)
  }
  return raster(m, source, resolution)
}
export function surface(m, light, hour, media, overlay = false) {
  const r = terrainGrid(m, media, overlay ? 512 : 256),
    { width, height } = r,
    mask = canvas(width, height),
    shade = canvas(width, height)
  const fg = mask.getContext('2d'),
    bg = shade.getContext('2d')
  const fog = fg.createImageData(width, height),
    field = bg.createImageData(width, height)
  r.maxHeight = -Infinity
  for (const elevation of r.z) r.maxHeight = Math.max(r.maxHeight, elevation)
  const covered = fogCells(r, m.fog)
  const src = sources(r, light, hour, covered)
  for (let i = 0; i < r.z.length; i++) {
    const j = i * 4
    if (covered[i]) {
      fog.data.set([12, 16, 26, 255], j)
    }
    if (overlay) {
      const f = Math.min(1, Math.max(0, 0.15 + (r.z[i] / m.terrain.range) * 0.85))
      field.data.set([255 * f, 225 * (1 - Math.abs(2 * f - 1)), 240 * (1 - f), 148], j)
    } else if (light.enabled) {
      const a = illumination(r, i, src)
      for (let k = 0; k < 3; k++) field.data[j + k] = 255 * Math.pow(a[k], 1 / 2.2)
      field.data[j + 3] = 255
    }
  }
  fg.putImageData(fog, 0, 0)
  // Grow a soft penumbra into revealed cells. Never make a covered cell
  // transparent. The public pass still masks every covered pixel in seal().
  if (covered.includes(1) && covered.includes(0)) {
    fg.save()
    fg.globalCompositeOperation = 'destination-over'
    fg.filter = 'blur(2.4px)'
    fg.drawImage(mask, 0, 0)
    fg.restore()
  }
  if (light.enabled && !overlay) softenLight(field, r, src)
  bg.putImageData(field, 0, 0)
  return {
    r,
    shade,
    mask,
    covered,
    beacons: light.enabled ? src.lamps.filter((l) => l.marker) : [],
    overlay,
    lit: light.enabled,
    canSee: (p) => covered[index(r, p)] === 0,
  }
}
export function mesh(g, m, t, w, h) {
  const grid = m.grid,
    d = grid.size,
    { r, offsets, basis, w: dx, h: dy } = lattice(grid)
  if (Math.min(dx, dy) * t.k < 5) return
  const start = t.world({ x: 0, y: 0 }),
    end = t.world({ x: w, y: h })
  g.beginPath()
  for (const [i, j] of offsets) {
    const x0 = grid.x + i + Math.floor((start.x - grid.x - i) / dx) * dx
    const y0 = grid.y + j + Math.floor((start.y - grid.y - j) / dy) * dy
    for (let x = x0; x <= end.x + dx; x += dx)
      for (let y = y0; y <= end.y + dy; y += dy) {
        if (grid.type === 'square') g.rect(x - d / 2, y - d / 2, d, d)
        else if (basis) {
          g.moveTo(x, y - dy / 2)
          g.lineTo(x + dx / 2, y)
          g.lineTo(x, y + dy / 2)
          g.lineTo(x - dx / 2, y)
          g.closePath()
        } else {
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3 + (grid.type === 'pointy' ? Math.PI / 6 : 0)
            g[k ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a))
          }
          g.closePath()
        }
      }
  }
  g.strokeStyle =
    (grid.color || '#eef4ff') +
    Math.round(255 * (grid.alpha ?? 0.32))
      .toString(16)
      .padStart(2, '0')
  g.lineWidth = 1 / t.k
  g.stroke()
}
function path(g, kind, ps) {
  const a = ps[0],
    b = ps.at(-1)
  g.beginPath()
  if (kind === 'rect') g.rect(a.x, a.y, b.x - a.x, b.y - a.y)
  else if (kind === 'ellipse')
    g.ellipse(
      (a.x + b.x) / 2,
      (a.y + b.y) / 2,
      Math.abs(b.x - a.x) / 2,
      Math.abs(b.y - a.y) / 2,
      0,
      0,
      Math.PI * 2,
    )
  else {
    g.moveTo(a.x, a.y)
    for (const p of ps) g.lineTo(p.x, p.y)
  }
}
function drawInk(g, mark, live) {
  const outline = inkOutline(mark, live)
  if (!outline.length) return
  g.beginPath()
  g.moveTo(...outline[0])
  for (let i = 1; i < outline.length; i++) g.lineTo(...outline[i])
  g.closePath()
  g.fillStyle = mark.color
  g.fill()
}
function drawMark(g, a, t, selected) {
  const p = a.points[0]
  g.save()
  g.strokeStyle = g.fillStyle = a.color
  g.lineWidth = Math.max(0.08, 2 / t.k)
  g.lineJoin = g.lineCap = 'round'
  if (a.kind === 'text') {
    g.font = 'bold ' + Math.max(13 / t.k, 0.55) + 'px system-ui'
    g.shadowColor = '#000'
    g.shadowBlur = 4
    g.fillText(a.text, p.x, p.y)
  } else if (a.diameter && a.kind === 'brush') {
    drawInk(g, a, false)
  } else {
    path(g, a.kind, a.points)
    g.stroke()
  }
  if (selected) {
    g.fillStyle = 'white'
    for (const q of ['rect', 'ellipse', 'line'].includes(a.kind) ? [p, a.points.at(-1)] : [p])
      g.fillRect(q.x - 4 / t.k, q.y - 4 / t.k, 8 / t.k, 8 / t.k)
  }
  g.restore()
}
function tag(g, text, x, y, color = '#f2f5f9') {
  g.font = '600 12px system-ui'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const label = text.slice(0, 38),
    width = g.measureText(label).width + 14
  g.fillStyle = '#0a1019ee'
  g.beginPath()
  g.roundRect(x - width / 2, y - 10, width, 21, 5)
  g.fill()
  g.fillStyle = color
  g.fillText(label, x, y + 0.5)
}
export const radius = (t, v) => Math.min(55, Math.max(13, t.k * 0.79)) * (v?.scale ?? 1)
function drawToken(g, v, t, selected, time) {
  const { x, y } = t.screen(v),
    r = radius(t, v)
  g.save()
  g.translate(x, y)
  g.save()
  g.rotate(((v.rotation || 0) * Math.PI) / 180)
  if (v.pulse > 0) {
    const f = (time * v.pulse) % 1
    g.globalAlpha = 0.76 * (1 - f)
    g.strokeStyle = v.color
    g.lineWidth = 3
    g.beginPath()
    g.arc(0, 0, r + 3 + f * 14, 0, Math.PI * 2)
    g.stroke()
    g.globalAlpha = 1
  }
  g.shadowBlur = 10
  g.shadowColor = '#000c'
  g.shadowOffsetY = 3
  g.beginPath()
  if (v.frame === 'diamond') {
    g.moveTo(0, -r * 1.15)
    g.lineTo(r * 1.15, 0)
    g.lineTo(0, r * 1.15)
    g.lineTo(-r * 1.15, 0)
    g.closePath()
  } else if (v.frame === 'square') g.roundRect(-r, -r, 2 * r, 2 * r, 5)
  else g.arc(0, 0, r, 0, Math.PI * 2)
  g.fillStyle = '#141c28'
  g.fill()
  g.shadowBlur = 0
  g.shadowOffsetY = 0
  if (selected) {
    g.lineWidth = 8
    g.strokeStyle = 'white'
    g.stroke()
  }
  g.strokeStyle = '#09101c'
  g.lineWidth = 5
  g.stroke()
  g.save()
  g.clip()
  if (v.portrait) g.drawImage(v.portrait, -r, -r, 2 * r, 2 * r)
  else {
    g.fillStyle = v.color + '36'
    g.fill()
    g.fillStyle = v.color
    g.font = 'bold ' + Math.floor(r) + 'px system-ui'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(v.name?.[0]?.toUpperCase() || '•', 0, 0)
  }
  g.restore()
  g.strokeStyle = v.color
  g.lineWidth = 2.8
  g.stroke()
  g.restore()
  if (v.name) tag(g, (v.locked ? '◆ ' : '') + v.name, 0, r + 15)
  if (v.fields.length) tag(g, v.fields.join(' · '), 0, -r - 12, v.color)
  g.restore()
}
export function draw(g, w, h, s, m, c, media, layer, ui = null, time = 0, motion, projection) {
  const viewer = !ui,
    t = transform(m, c, w, h)
  g.save()
  g.fillStyle = '#0b1017'
  g.fillRect(0, 0, w, h)
  if (viewer && !m.public) {
    g.restore()
    return
  }
  const rect = [m.x, m.y, m.width, m.width * m.ratio]
  const world = () => {
    g.translate(t.ox, t.oy)
    g.scale(t.k, t.k)
  }
  function paintBackground(g) {
    g.save()
    g.translate(t.ox, t.oy)
    g.scale(t.k, t.k)
    g.beginPath()
    g.rect(...rect)
    g.clip()
    g.fillStyle = '#222d39'
    g.fillRect(...rect)
    if (m.image) g.drawImage(media.get(m.image), ...rect)
    if (layer.lit || layer.overlay) {
      g.globalCompositeOperation = layer.overlay ? 'source-over' : 'multiply'
      g.drawImage(layer.shade, ...rect)
      g.globalCompositeOperation = 'source-over'
    }
    if (viewer ? m.grid.public : m.grid.show) mesh(g, m, t, w, h)
    for (const l of m.layers) {
      if (!l.show || (viewer && !l.public)) continue
      for (const a of m.marks) {
        if (a.layer !== l.id || (viewer && !a.public)) continue
        if (ui?.stroke?.id === a.id) continue
        drawMark(g, a, t, ui?.mark === a.id)
      }
    }
    g.restore()
  }
  const cache = ui?.background || projection
  if (cache) {
    const keys = [
      projection ? JSON.stringify([m.id, m.grid, m.layers, m.marks]) : m,
      media.get(m.image),
      layer,
      w,
      h,
      t.ox,
      t.oy,
      t.k,
      g.canvas.width,
      g.canvas.height,
      ui?.mark,
      ui?.stroke?.id,
    ]
    if (!cache.keys || keys.some((value, i) => value !== cache.keys[i])) {
      const bitmap = cache.canvas
      if (bitmap.width !== g.canvas.width || bitmap.height !== g.canvas.height) {
        bitmap.width = g.canvas.width
        bitmap.height = g.canvas.height
      }
      const bg = bitmap.getContext('2d')
      bg.setTransform(g.getTransform())
      bg.clearRect(0, 0, w, h)
      paintBackground(bg)
      cache.keys = keys
    }
    g.drawImage(cache.canvas, 0, 0, w, h)
  } else paintBackground(g)
  const a = t.screen(m),
    width = m.width * t.k,
    height = m.width * m.ratio * t.k
  g.save()
  g.beginPath()
  g.rect(a.x, a.y, width, height)
  g.clip()
  for (const gate of m.gates) {
    if (viewer && !(gate.public && gate.discovered && layer.canSee(gate.point))) continue
    const p = t.screen(gate.point)
    tag(g, '◇ ' + gate.title, p.x, p.y, '#ffdb93')
  }
  const pieces = tokens(s, m, viewer, layer.canSee, (key) => media.get(key), motion)
  const plot = () => {
    for (const v of pieces) {
      if (ui?.drag?.ids?.includes(v.id)) {
        v.x += ui.drag.dx
        v.y += ui.drag.dy
      }
      drawToken(g, v, t, ui?.selection.includes(v.id), time)
    }
  }
  if (viewer) {
    for (const l of layer.beacons || []) {
      if (!layer.canSee(l)) continue
      const p = t.screen(l)
      g.save()
      g.shadowBlur = 16
      g.shadowColor = g.strokeStyle = l.color
      g.fillStyle = '#fff3c9'
      g.lineWidth = 3
      g.beginPath()
      g.arc(p.x, p.y, 6, 0, Math.PI * 2)
      g.fill()
      g.stroke()
      g.restore()
    }
    plot()
  }
  const pointer = ui?.pointer || motion?.pointer
  if (pointer && layer.canSee(pointer)) {
    const p = t.screen(pointer)
    g.save()
    g.lineWidth = 4
    g.shadowBlur = 6
    g.shadowColor = '#111'
    g.strokeStyle = g.fillStyle = '#ffe084'
    g.beginPath()
    g.arc(p.x, p.y, 19, 0, Math.PI * 2)
    g.stroke()
    g.beginPath()
    g.arc(p.x, p.y, 5, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }
  // Composite the opaque mask LAST. The recipient never sees the original
  // bitmap, off-screen annotations, backing pixels, DOM, source or asset IDs.
  g.globalAlpha = viewer ? 1 : 0.68
  g.imageSmoothingEnabled = true
  let mask = layer.mask
  if (ui?.stroke?.fog) {
    // Compose only the GM's provisional stroke. Committed visibility stays in the store.
    const scratch = ui.fogCanvas
    const mw = mask.width,
      mh = mask.height
    if (scratch.width !== mw || scratch.height !== mh) {
      scratch.width = mw
      scratch.height = mh
    }
    const ctx = scratch.getContext('2d')
    ctx.clearRect(0, 0, mw, mh)
    ctx.drawImage(mask, 0, 0)
    ctx.save()
    ctx.scale(mw / m.width, mh / (m.width * m.ratio))
    ctx.translate(-m.x, -m.y)
    ctx.globalCompositeOperation = ui.stroke.fog === 'reveal' ? 'destination-out' : 'source-over'
    ctx.fillStyle = ctx.strokeStyle = '#0c101a'
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.lineWidth = 2 * ui.stroke.radius
    path(ctx, 'brush', ui.stroke.points)
    ctx.stroke()
    const p = ui.stroke.points[0]
    ctx.beginPath()
    ctx.arc(p.x, p.y, ui.stroke.radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    mask = scratch
  }
  g.drawImage(mask, a.x, a.y, width, height)
  g.globalAlpha = 1
  if (ui) {
    plot()
    if (ui.lamps)
      for (const l of ui.lamps) {
        const p = t.screen(l)
        g.globalAlpha = l.enabled === false ? 0.4 : 1
        g.strokeStyle = l.color
        g.lineWidth = 2
        g.beginPath()
        if (ui.lampRange) {
          g.save()
          g.globalAlpha = 0.65
          g.setLineDash([5, 5])
          g.arc(p.x, p.y, l.range * t.k, 0, Math.PI * 2)
          g.stroke()
          g.restore()
          g.fillStyle = l.color
          g.fillRect(p.x + l.range * t.k - 4, p.y - 4, 8, 8)
          g.beginPath()
        }
        g.fillStyle = l.id === ui.selectedLamp ? l.color : '#162126'
        g.arc(p.x, p.y, 7, 0, Math.PI * 2)
        g.fill()
        g.stroke()
        g.globalAlpha = 1
      }
    if (ui.brush) {
      const { point, radius, tool } = ui.brush
      const p = t.screen(point)
      g.beginPath()
      g.arc(p.x, p.y, radius * t.k, 0, Math.PI * 2)
      g.lineWidth = 1.5
      g.strokeStyle = tool === 'cover' ? '#bbc6ff' : tool === 'reveal' ? '#7ef0cb' : '#ffd08b'
      g.stroke()
      tag(g, (radius * 2).toFixed(1) + ' м', p.x, p.y + radius * t.k + 13)
    }
    if (ui.stroke?.id) {
      g.save()
      world()
      drawMark(g, ui.stroke, t, true)
      g.restore()
    } else if (ui.stroke && !ui.stroke.fog) {
      const st = ui.stroke
      g.save()
      world()
      if (st.diameter && st.kind === 'brush') drawInk(g, st, true)
      else path(g, st.kind, st.points)
      g.strokeStyle = st.color || '#ffbd65'
      g.globalAlpha = 0.78
      g.lineCap = g.lineJoin = 'round'
      g.lineWidth = st.kind === 'brush' && st.radius ? st.radius * 2 : 2 / t.k
      if (!st.diameter || st.kind !== 'brush') g.stroke()
      g.restore()
    }
    if (ui.measure) {
      const [p, q] = ui.measure.map(t.screen)
      g.strokeStyle = '#ffce73'
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(p.x, p.y)
      g.lineTo(q.x, q.y)
      g.stroke()
      tag(
        g,
        distance(...ui.measure).toFixed(2) + ' м',
        (p.x + q.x) / 2,
        (p.y + q.y) / 2 - 13,
        '#ffdb93',
      )
    }
  }
  g.restore()
  g.restore()
}
