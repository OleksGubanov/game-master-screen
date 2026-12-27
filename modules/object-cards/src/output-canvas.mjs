import { zoom, panViewport } from './chrome.mjs'
import { el, div, btn } from './ui.mjs'
import { maskCircle } from './output.mjs'

// Stage coordinates are independent of devicePixelRatio and PNG density.
export function outputCanvas(d, wrap, stage, o, update) {
  const paper = div(stage, 'paper')
  const preview = el(paper, 'img')
  preview.alt = 'Результат PNG'
  preview.draggable = false
  const mask = div(paper, 'mask')
  const center = btn(mask, '✥', () => {}, 'mask-move', 'Переместить маску')
  const edge = btn(mask, '↔', () => {}, 'mask-size', 'Изменить диаметр маски')
  paper.hidden = true
  let w = 0,
    h = 0,
    scale = 1,
    dx = 0,
    dy = 0
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
  function paint() {
    if (!w || !stage.clientWidth || !stage.clientHeight) return
    const fit = Math.max(
      0.001,
      Math.min((stage.clientWidth - 38) / w, (stage.clientHeight - 38) / h),
    )
    const width = w * fit * scale,
      height = h * fit * scale
    dx = clamp(dx, (-stage.clientWidth - width) / 2 + 32, (stage.clientWidth + width) / 2 - 32)
    dy = clamp(dy, (-stage.clientHeight - height) / 2 + 32, (stage.clientHeight + height) / 2 - 32)
    Object.assign(paper.style, {
      width: width + 'px',
      height: height + 'px',
      left: (stage.clientWidth - width) / 2 + dx + 'px',
      top: (stage.clientHeight - height) / 2 + dy + 'px',
    })
    mask.hidden = !o.round
    if (!o.round) return
    const [x, y, r] = maskCircle(o, width, height)
    Object.assign(mask.style, {
      left: x - r + 'px',
      top: y - r + 'px',
      width: 2 * r + 'px',
      height: 2 * r + 'px',
    })
  }
  function edit(type, deltaX, deltaY) {
    const m = (o.mask ??= { x: 50, y: 50, size: 100 })
    if (type === 'move') {
      m.x = clamp(Math.round(m.x + deltaX), 0, 100)
      m.y = clamp(Math.round(m.y + deltaY), 0, 100)
    } else m.size = clamp(Math.round(m.size + deltaX), 1, 200)
    paint()
    update()
  }
  function handle(button, type) {
    let start
    button.onpointerdown = (e) => {
      e.stopPropagation()
      button.setPointerCapture(e.pointerId)
      start = { x: e.clientX, y: e.clientY, m: { x: 50, y: 50, size: 100, ...o.mask } }
    }
    button.onpointermove = (e) => {
      if (!button.hasPointerCapture(e.pointerId)) return
      const rect = paper.getBoundingClientRect()
      o.mask = { ...start.m }
      const x = e.clientX - start.x,
        y = e.clientY - start.y
      edit(
        type,
        type === 'move'
          ? (x * 100) / rect.width
          : ((x + y) * Math.SQRT2 * 100) / Math.min(rect.width, rect.height),
        (y * 100) / rect.height,
      )
    }
    button.onkeydown = (e) => {
      if (!e.key.startsWith('Arrow')) return
      e.preventDefault()
      const step = e.shiftKey ? 5 : 1
      const x = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
      const y = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
      edit(type, type === 'size' ? x - y : x, y)
    }
  }
  handle(center, 'move')
  handle(edge, 'size')
  panViewport(stage, (x, y) => {
    dx += x
    dy += y
    paint()
  })
  zoom(
    wrap,
    stage,
    d.scales.exporter ?? 1,
    (x) => {
      d.scales.exporter = x
      d.remember()
    },
    {
      viewport: stage,
      modifier: d.app.zoomModifier,
      fit: () => 1,
      transform: (next, prev, e, reset) => {
        const rect = stage.getBoundingClientRect()
        const x = e ? e.clientX - rect.left - rect.width / 2 : 0,
          y = e ? e.clientY - rect.top - rect.height / 2 : 0
        dx = reset ? 0 : x - ((x - dx) * next) / scale
        dy = reset ? 0 : y - ((y - dy) * next) / scale
        scale = next
        paint()
      },
    },
  )
  const observer = new ResizeObserver(paint)
  observer.observe(stage)
  d.unsub.push(() => observer.disconnect())
  return {
    paint,
    show(data, url) {
      w = data.width
      h = data.height
      preview.src = url
      paper.hidden = false
      paint()
    },
  }
}
