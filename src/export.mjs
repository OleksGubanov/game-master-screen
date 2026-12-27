import { ensure, nameOf } from '../core.mjs'
import { renderTree } from './composer.mjs'
import { input, div, el, btn, select, theme, themes, notice, menu, ask } from './ui.mjs'
import { outputCanvas } from './output-canvas.mjs'
import { initialOutput, geometry, rasterOptions, maskCircle, changeUnit } from './output.mjs'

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
  for (let p = 33; p < bytes.length;) {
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
    mask,
  },
) {
  ensure(
    [width, height, padding].every(Number.isSafeInteger) &&
      width >= 128 &&
      height >= 0 &&
      width <= 8192 &&
      height <= 8192 &&
      density >= (dpi ? 0.75 : 1) &&
      density <= (dpi ? 12.5 : 4) &&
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
      .map((s) => {
        try {
          return [...s.cssRules].map((r) => r.cssText).join('\n')
        } catch {
          return ''
        }
      })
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
      c.arc(...maskCircle({ mask }, width, H), 0, Math.PI * 2)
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
// Old callers still get an exporter, now mounted in the owning dock.
export function exportDialog(d) {
  d.setMode('exporter')
}
export const outputKey = (v) => 'view/' + (v.shared ?? v.id)
async function copy(d, blob) {
  if (d.app.pngClipboard?.writePng) await d.app.pngClipboard.writePng(await blob)
  else {
    if (!navigator.clipboard?.write || !globalThis.ClipboardItem)
      throw Error('Буфер PNG недоступен. Скачайте PNG в экспортёре.')
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
  }
  notice('PNG скопирован')
}
export function quickCopy(d, n, v) {
  const options = d.output.read(outputKey(v))
  if (!options) return notice('Для этого вида откройте «Экспортёр» и нажмите «Сохранить для вида».')
  return copy(
    d,
    renderPng(d, n, v, rasterOptions(options)).then((data) => data.blob),
  )
}
export function exporter(d, n, v) {
  const key = outputKey(v),
    work = 'work/' + encodeURIComponent(d.workspace) + '/' + d.id + '/' + key
  const working = d.output.read(work)
  let changed = !!working
  const config = working ?? d.output.read(key) ?? { ...initialOutput }
  const wrap = div(d.body, 'output'),
    viewport = div(wrap, 'preview-space'),
    stage = div(viewport, 'stage')
  const canvas = outputCanvas(d, wrap, stage, config, () => {
    for (const field of wrap.querySelectorAll('[data-mask]'))
      field.value = config.mask[field.dataset.mask]
    refresh()
  })
  const opts = el(wrap, 'aside', 'export-opts')
  const result = div(opts, 'muted')
  const row = div(opts, 'line export-row')
  const format = select(
    row,
    [['', 'Свой формат'], ...presets.slice(0, -1).map(([label], i) => [i, label])],
    '',
    (i) => {
      if (i === '') return
      const [, w, h, dpi] = presets[i]
      const density = i === '3' ? 1 : 2
      delete config.unitSource
      delete config.legacyDpi
      delete config.mask
      Object.assign(config, geometry(initialOutput), {
        width: w / density,
        height: h / density,
        density,
        round: i === '3',
      })
      if (dpi) Object.assign(config, { unit: 'mm', width: 63, height: 88, padding: 2, dpi })
      else if (config.padding * 2 >= Math.min(config.width, config.height)) config.padding = 8
      draw()
      refresh()
    },
    'Формат',
  )
  let selected
  function applyPreset(p) {
    selected = p
    if (p.kind === 'format' && config.unit !== p.value.unit) changeUnit(config, p.value.unit)
    delete config.unitSource
    delete config.mask
    delete config.legacyDpi
    format.value = ''
    Object.assign(config, structuredClone(p.value))
    draw()
    refresh()
  }
  function notifyLibraries() {
    for (const dock of d.app.docks ?? [])
      dock.root.querySelector('.resources')?.dispatchEvent(new Event('cards-presets'))
  }
  function choose(a) {
    const all = d.output.presets()
    menu(a, [
      ...['format', 'full'].flatMap((kind) => [
        [kind === 'format' ? 'Форматы' : 'Все настройки'],
        ...all.filter((p) => p.kind === kind).map((p) => [p.name, () => applyPreset(p)]),
        [
          kind === 'format' ? 'Сохранить формат…' : 'Сохранить все настройки…',
          () =>
            ask(a, 'Название пресета', '', (name) => {
              if (data) selected = d.output.savePreset(name, kind, config)
              else throw Error('Дождитесь корректного предпросмотра')
              notifyLibraries()
              notice('Пресет сохранён')
            }),
        ],
      ]),
      selected && [
        'Обновить «' + selected.name + '»',
        () => {
          if (!data) throw Error('Проверьте параметры')
          d.output.savePreset(selected.name, selected.kind, config, selected.id)
          notifyLibraries()
          notice('Пресет обновлён')
        },
      ],
    ])
  }
  btn(row, 'Пресеты', (_, a) => choose(a), 'small')
  const fields = div(opts, 'export-fields')
  btn(
    row,
    '…',
    (_, a) =>
      menu(a, [
        [
          'Вернуть настройки вида',
          () => {
            d.output.clear?.(work)
            d.render()
          },
        ],
        [
          'Стандартный формат',
          () => {
            format.value = '0'
            format.onchange()
          },
        ],
        config.round && [
          'Центрировать маску',
          () => {
            config.mask = { x: 50, y: 50, size: 100 }
            draw()
            refresh()
          },
        ],
      ]),
    'bare',
    'Ещё параметры PNG',
  )
  let ratio
  function draw() {
    fields.replaceChildren()
    const mm = config.unit === 'mm'
    ratio = config.width / config.height
    const controls = {}
    const formatValue = (k, v) =>
      mm && ['width', 'height', 'padding'].includes(k) ? +v.toFixed(2) : Math.round(v)
    function field(k, label, values, owner = config) {
      const r = el(fields, 'label', 'line')
      el(r, 'span', 'grow', label)
      const change = () => {
        if (k === 'unit') {
          changeUnit(config, x.value)
          draw()
        } else if (k === 'automatic') {
          config.automatic = x.value === 'auto'
          draw()
        } else {
          owner[k] =
            Array.isArray(values) || x.type === 'color'
              ? x.value
              : x.type === 'checkbox'
                ? x.checked
                : formatValue(k, +x.value)
          if (x.type === 'number' && x.value !== '' && +x.value !== owner[k]) x.value = owner[k]
          if (['width', 'height', 'density', 'dpi', 'padding'].includes(k)) {
            delete config.unitSource
            delete config.legacyDpi
          }
          if (k === 'fixed') ratio = config.width / config.height
          if (
            config.fixed &&
            !config.automatic &&
            ['width', 'height'].includes(k) &&
            ratio > 0 &&
            isFinite(ratio)
          ) {
            const other = k === 'width' ? 'height' : 'width'
            controls[other].value = config[other] = formatValue(
              other,
              k === 'width' ? config.width / ratio : config.height * ratio,
            )
          }
          if (k === 'round' && config.round) config.mask ??= { x: 50, y: 50, size: 100 }
          if (['background', 'round'].includes(k)) draw()
        }
        if (['width', 'height', 'density', 'unit', 'dpi', 'round', 'automatic'].includes(k))
          format.value = ''
        refresh()
      }
      const value = k === 'automatic' ? (config.automatic ? 'auto' : 'manual') : owner[k]
      const x = (controls[k] = Array.isArray(values)
        ? select(r, values, value, change, label)
        : input(r, value, label))
      if (owner !== config) x.dataset.mask = k
      if (!Array.isArray(values)) {
        x.type = values || 'number'
        if (x.type === 'checkbox') x.checked = value
        if (x.type === 'number') {
          x.step = mm && ['width', 'height', 'padding'].includes(k) ? '0.01' : '1'
          x.value = formatValue(k, value)
          x.onblur = () => (x.value = formatValue(k, owner[k]))
        }
        x.oninput = change
      }
    }
    const title = (text) => div(fields, 'eyebrow', text)
    title('Полотно')
    field('automatic', 'Размер полотна', [
      ['manual', 'Ручной размер'],
      ['auto', 'По содержимому'],
    ])
    field('unit', 'Единицы', [
      ['px', 'Пиксели'],
      ['mm', 'Миллиметры'],
    ])
    field('width', mm ? 'Ширина, мм' : 'Ширина, px')
    if (config.automatic) div(fields, 'hint', 'Высота зависит от содержимого при заданной ширине.')
    else {
      field('height', mm ? 'Высота, мм' : 'Высота, px')
      field('fixed', 'Сохранять пропорции', 'checkbox')
    }
    title('Содержимое и маска')
    field('padding', mm ? 'Поля, мм' : 'Поля, px')
    field('fit', 'Кадрирование', [
      ['fit', 'Вместить целиком'],
      ['crop', 'Обрезать по центру'],
    ])
    field('round', 'Круглая маска', 'checkbox')
    if (config.round) {
      config.mask ??= { x: 50, y: 50, size: 100 }
      div(fields, 'hint', 'Тяните центр и край круга. Стрелки меняют положение с шагом 1%.')
      for (const [k, name] of [
        ['x', 'Центр X, %'],
        ['y', 'Центр Y, %'],
        ['size', 'Диаметр, %'],
      ])
        field(k, name, 'number', config.mask)
    }
    title('Оформление')
    field('scheme', 'Тема', themes)
    field('background', 'Фон', [
      ['theme', 'Фон темы'],
      ['transparent', 'Прозрачный фон'],
      ['custom', 'Свой цвет'],
    ])
    if (config.background === 'custom') field('color', 'Цвет', 'color')
    title('Вывод')
    if (mm) field('dpi', 'DPI')
    else field('density', 'Плотность ×')
    div(
      fields,
      'hint',
      mm ? 'Пиксели рассчитываются по DPI.' : 'Итоговые пиксели равны размеру полотна × плотность.',
    )
    div(fields, 'hint', 'Дискета сохраняет быстрый PNG для всех объектов с видом «' + v.name + '».')
  }
  const save = btn(
    d.actions,
    '',
    () => {
      d.output.put(key, config)
      changed = false
      d.output.clear?.(work)
      notice('Настройки сохранены для вида «' + v.name + '»')
      save.classList.remove('dirty')
    },
    'save-icon',
    'Сохранить для вида',
  )
  btn(
    d.footer,
    '',
    () => {
      opts.hidden = d.hideOutput = !d.hideOutput
      d.remember()
    },
    'settings-icon',
    'Настройки вывода',
  )
  opts.hidden = !!d.hideOutput
  let data,
    url,
    timer,
    sequence = 0
  const clipboard = btn(d.footer, '', () => copy(d, data.blob), 'copy-icon', 'Копировать PNG')
  const download = btn(
    d.footer,
    '',
    () => {
      const link = el(null, 'a')
      link.href = url
      link.download = nameOf(n) + ' — ' + v.name + '.png'
      link.click()
    },
    'download-icon primary',
    'Скачать PNG',
  )
  function refresh(edit = true) {
    if (edit) changed = true
    if (changed) {
      try {
        const candidate = rasterOptions(config)
        if (
          candidate.width >= 128 &&
          candidate.width <= 8192 &&
          candidate.height >= 0 &&
          candidate.height <= 8192 &&
          candidate.width * candidate.height <= 16000000 &&
          candidate.padding * 2 < candidate.width &&
          (!candidate.height || candidate.padding * 2 < candidate.height)
        )
          d.output.put(work, config)
      } catch (error) {
        if (error.name === 'QuotaExceededError') notice('Недостаточно места для настроек PNG')
      }
    }
    clearTimeout(timer)
    const token = ++sequence
    data = null
    save.disabled = download.disabled = clipboard.disabled = true
    result.textContent = 'Подготовка…'
    try {
      canvas.paint()
    } catch {}
    save.classList.toggle('dirty', changed)
    timer = setTimeout(async () => {
      let next
      try {
        const value = await renderPng(d, n, v, rasterOptions(config))
        if (token !== sequence) return
        next = URL.createObjectURL(value.blob)
        const img = new Image()
        img.src = next
        await img.decode()
        if (token !== sequence) return
        if (url) URL.revokeObjectURL(url)
        url = next
        canvas.show(value, url)
        next = null

        data = value
        result.textContent =
          value.width +
          ' × ' +
          value.height +
          ' px' +
          (value.overflow ? (config.fit === 'fit' ? ' · Уменьшено' : ' · Обрезано') : '')
        save.disabled = download.disabled = clipboard.disabled = false
        save.classList.toggle(
          'dirty',
          JSON.stringify(config) !== JSON.stringify(d.output.read(key)),
        )
      } catch (e) {
        if (token === sequence) {
          result.textContent = e.message
          stage.querySelector('.paper').hidden = true
        }
      } finally {
        if (next) URL.revokeObjectURL(next)
      }
    }, 130)
  }
  if (d.nextPreset) {
    applyPreset(d.nextPreset)
    delete d.nextPreset
  } else {
    draw()
    if (!working && !d.output.read(key)) format.value = '0'
    refresh(false)
  }
  d.unsub.push(() => {
    clearTimeout(timer)
    sequence++
    if (url) URL.revokeObjectURL(url)
  })
}
