import { ensure, nameOf } from '../core.mjs'
import { renderTree } from './composer.mjs'
import { popup, input, div, el, btn, select, theme, themes, close } from './ui.mjs'

const presets = [
  ['Игровая · 2∶3', 800, 1200],
  ['Персонаж · 3∶4', 900, 1200],
  ['Квадрат · 1∶1', 1024, 1024],
  ['Токен', 512, 512],
  ['Экран игроков · 16∶9', 1920, 1080],
  [
    'Печать · 63 × 88 мм, 300 DPI',
    Math.round((63 / 25.4) * 300),
    Math.round((88 / 25.4) * 300),
    300,
  ],
  ['Произвольный', 960, 1280],
]
// A PNG pHYs chunk is an unsigned pair of pixels per metre and a unit byte.
// Insert before IDAT and remove the browser's default density.
async function physical(blob, dpi) {
  const bytes = new Uint8Array(await blob.arrayBuffer()),
    data = new DataView(bytes.buffer)
  const chunk = new Uint8Array(21),
    v = new DataView(chunk.buffer)
  v.setUint32(0, 9)
  chunk.set([112, 72, 89, 115], 4)
  v.setUint32(8, Math.round(dpi / 0.0254))
  v.setUint32(12, Math.round(dpi / 0.0254))
  chunk[16] = 1
  let crc = -1
  for (const byte of chunk.slice(4, 17)) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  v.setUint32(17, ~crc)
  const out = [bytes.slice(0, 33), chunk]
  for (let p = 33; p < bytes.length; ) {
    const end = p + 12 + data.getUint32(p)
    if (data.getUint32(p + 4) !== 0x70485973) out.push(bytes.slice(p, end))
    p = end
  }
  return new Blob(out, { type: 'image/png' })
}
export async function renderPng(
  d,
  n,
  v,
  {
    width,
    height,
    density = 2,
    padding = 16,
    scheme = 'inherit',
    background = 'theme',
    fit = 'fit',
    dpi,
    round = false,
  },
) {
  ensure(
    [width, height, padding].every(Number.isSafeInteger) &&
      width >= 128 &&
      height >= 0 &&
      width <= 8192 &&
      height <= 8192 &&
      density >= 1 &&
      density <= 4 &&
      padding >= 0 &&
      padding * 2 < width &&
      (!height || padding * 2 < height),
    'Проверьте размеры и поля',
  )
  const host = div(document.body, 'print-host')
  Object.assign(host.style, {
    position: 'fixed',
    left: '-30000px',
    top: '0',
    width: width / density + 'px',
    padding: padding / density + 'px',
    font: 'var(--font)',
    color: 'var(--text)',
  })
  const resolved =
    scheme === 'inherit'
      ? v.theme === 'inherit'
        ? document.documentElement.dataset.theme
        : v.theme
      : scheme
  theme(host, resolved || 'dark')
  const content = div(host, 'content')
  content.style.background = 'transparent'
  const ctx = Object.create(d, {
    model: { value: n },
    editing: { value: true },
    preview: { value: true },
    static: { value: true },
    inline: { value: null },
    frames: { value: new Map(d.frames) },
    tabs: { value: new Map(d.tabs) },
  })
  try {
    renderTree(ctx, content, n, v, false, false, null, 'read')
    host
      .querySelectorAll('.tools,.pencil,.resource-controls,.tray,.inline-form,.actions')
      .forEach((x) => x.remove())
    for (const x of host.querySelectorAll('button')) {
      const label = el(null, 'span', x.className)
      label.append(...x.childNodes)
      x.replaceWith(label)
    }
    for (const x of host.querySelectorAll('progress,meter')) {
      const bar = div(null, 'print-progress')
      const fill = div(bar)
      fill.style.width = (100 * (x.value - (x.min || 0))) / (x.max - (x.min || 0)) + '%'
      x.replaceWith(bar)
    }
    await document.fonts.ready
    await Promise.all(
      [...host.querySelectorAll('img')].map(async (x) => {
        ensure(x.src.startsWith('data:image/'), 'Для экспорта загрузите изображение в проект')
        await x.decode()
      }),
    )
    const h = Math.ceil(host.getBoundingClientRect().height),
      w = Math.max(width / density, host.scrollWidth)
    const bg = background === 'theme' ? getComputedStyle(host).getPropertyValue('--bg') : background
    const H = height || Math.ceil(h * density)
    ensure(
      h > 0 && H > 0 && H <= 8192 && width * H <= 16000000 && w * h <= 16000000,
      'Слишком большой PNG. Уменьшите размер или выберите другой вид',
    )
    const overflow = h * density > H + 1 || w * density > width + 1
    const scale = fit === 'crop' ? density : Math.min(density, width / w, H / h)
    const css = [...document.styleSheets]
      .map((s) => [...s.cssRules].map((r) => r.cssText).join('\n'))
      .join('\n')
    const root = host.cloneNode(true)
    root.style.position = 'relative'
    root.style.left = '0'
    root.style.top = '0'
    const style = el(root, 'style', '', css)
    root.prepend(style)
    const xml = new XMLSerializer().serializeToString(root)
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width +
      '" height="' +
      H +
      '"><foreignObject width="' +
      w +
      '" height="' +
      h +
      '" transform="translate(' +
      (width - w * scale) / 2 +
      ' ' +
      (H - h * scale) / 2 +
      ') scale(' +
      scale +
      ')">' +
      xml +
      '</foreignObject></svg>'
    const img = new Image()
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    await img.decode()
    const canvas = el(null, 'canvas')
    canvas.width = width
    canvas.height = H
    const c = canvas.getContext('2d')
    if (round) {
      c.beginPath()
      c.arc(width / 2, H / 2, Math.min(width, H) / 2, 0, Math.PI * 2)
      c.clip()
    }
    if (bg !== 'transparent') {
      c.fillStyle = bg
      c.fillRect(0, 0, width, H)
    }
    c.drawImage(img, 0, 0)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    ensure(blob, 'Ошибка кодирования PNG')
    return { width, height: H, overflow, blob: dpi ? await physical(blob, dpi) : blob }
  } finally {
    host.remove()
  }
}
export function exportDialog(d, a, n, v) {
  const state = popup(a, 'catalogue'),
    p = state.panel
  const head = div(p, 'line')
  el(head, 'h3', 'grow', 'Экспорт · ' + nameOf(n))
  btn(head, '×', () => close(), 'square', 'Закрыть')
  const row = div(p, 'split-catalog'),
    opts = div(row, 'export-opts'),
    preview = div(row, 'print-preview')
  let url,
    sequence = 0,
    timer
  const preset = select(
    opts,
    presets.map(([title], i) => [i, title]),
    0,
    (i) => {
      const [, w, h] = presets[i]
      width.value = w
      height.value = h
      automatic.checked = false
      ratio = w / h
      fixed.checked = true
      density.value = i === '3' ? 1 : 2
    },
    'Формат',
  )
  function number(label, value, type = 'number') {
    const row = el(opts, 'label', 'line')
    el(row, 'span', 'grow', label)
    const x = input(row, value, label)
    x.type = type
    return x
  }
  const width = number('Ширина, px', 800),
    height = number('Высота, px', 1200),
    fixed = number('Пропорции', 1, 'checkbox'),
    automatic = number('По содержимому', 0, 'checkbox')
  let ratio = 2 / 3
  fixed.checked = true
  width.oninput = () => {
    if (fixed.checked) height.value = Math.round(width.value / ratio)
  }
  height.oninput = () => {
    if (fixed.checked) width.value = Math.round(height.value * ratio)
  }
  fixed.onchange = () => {
    ratio = width.value / height.value
  }
  const density = number('Плотность', 2),
    padding = number('Поля, px', 16)
  density.min = 1
  density.max = 4
  density.step = 0.25
  const scheme = select(opts, themes, 'inherit', () => {}, 'Тема')
  const fit = select(
    opts,
    [
      ['fit', 'Вместить целиком'],
      ['crop', 'Обрезать по центру'],
    ],
    'fit',
    () => {},
    'Кадрирование',
  )
  const bg = select(
    opts,
    [
      ['theme', 'Фон темы'],
      ['transparent', 'Прозрачный фон'],
      ['custom', 'Свой цвет'],
    ],
    'theme',
    () => {},
    'Фон',
  )
  const color = number('Цвет', '#152030', 'color')
  const result = div(opts, 'muted'),
    save = btn(
      opts,
      'Скачать PNG',
      () => {
        const link = el(null, 'a')
        link.href = url
        link.download = nameOf(n) + ' — ' + v.name + '.png'
        link.click()
      },
      'primary',
    )
  function refresh() {
    clearTimeout(timer)
    const ticket = ++sequence
    save.disabled = true
    result.textContent = 'Подготовка…'
    height.disabled = automatic.checked
    color.parentNode.hidden = bg.value !== 'custom'
    timer = setTimeout(async () => {
      try {
        const data = await renderPng(d, n, v, {
          width: +width.value,
          height: automatic.checked ? 0 : +height.value,
          density: +density.value,
          padding: +padding.value,
          scheme: scheme.value,
          background: bg.value === 'custom' ? color.value : bg.value,
          fit: fit.value,
          dpi:
            preset.value === '5' &&
            +width.value === 744 &&
            +height.value === 1039 &&
            !automatic.checked
              ? 300
              : 0,
          round: preset.value === '3',
        })
        if (ticket !== sequence) return
        if (url) URL.revokeObjectURL(url)
        url = URL.createObjectURL(data.blob)
        preview.replaceChildren()
        el(preview, 'img').src = url
        result.textContent =
          data.width +
          ' × ' +
          data.height +
          ' px' +
          (data.overflow
            ? fit.value === 'fit'
              ? ' · Содержимое уменьшено'
              : ' · Края будут обрезаны'
            : '')
        save.disabled = false
        state.place()
      } catch (e) {
        if (ticket === sequence) result.textContent = 'Ошибка экспорта. ' + e.message
      }
    }, 130)
  }
  opts.oninput = opts.onchange = refresh
  state.cleanup = () => {
    sequence++
    clearTimeout(timer)
    if (url) URL.revokeObjectURL(url)
  }
  refresh()
}
