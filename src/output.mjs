// Project preferences, deliberately separate from node data and undo.
export const initialOutput = {
  version: 2,
  unit: 'px',
  width: 400,
  height: 600,
  density: 2,
  dpi: 300,
  padding: 8,
  automatic: false,
  fixed: true,
  round: false,
  background: 'theme',
  color: '#152030',
  fit: 'fit',
  scheme: 'inherit',
}
export function migrateOutput(o = {}) {
  if (o.version === 2) return { ...initialOutput, ...o }
  const density = o.density ?? 2
  return {
    ...initialOutput,
    ...o,
    version: 2,
    unit: 'px',
    width: (o.width ?? 800) / density,
    height: (o.height ?? 1200) / density,
    padding: (o.padding ?? 16) / density,
    automatic: o.height === 0,
    dpi: o.dpi || 300,
    legacyDpi: o.dpi || 0,
  }
}
export function geometry(o) {
  const { unit, width, height, density, round, mask, automatic, fixed, dpi, legacyDpi } = o
  return {
    unit,
    width,
    height,
    density,
    round,
    mask: mask && { ...mask },
    automatic,
    fixed,
    dpi,
    legacyDpi,
  }
}
export function rasterOptions(o) {
  const mm = o.unit === 'mm'
  const scale = mm ? o.dpi / 96 : o.density
  if (
    !(
      Number.isFinite(scale) &&
      scale > 0 &&
      o.width > 0 &&
      (o.automatic || o.height > 0) &&
      o.padding >= 0
    ) ||
    (mm ? !Number.isInteger(o.dpi) || o.dpi < 72 || o.dpi > 1200 : scale < 1 || scale > 4)
  )
    throw Error('Проверьте формат и плотность')
  if (o.round) maskCircle(o, 1, 1)
  const pixels = (x) => Math.round(x * (mm ? o.dpi / 25.4 : scale))
  return {
    ...o,
    width: pixels(o.width),
    height: o.automatic ? 0 : pixels(o.height),
    padding: pixels(o.padding),
    density: scale,
    dpi: mm ? o.dpi : o.legacyDpi || 0,
    background: o.background === 'custom' ? o.color : o.background,
  }
}
export function preferences(storage, projectId) {
  const prefix = 'cards:output:' + encodeURIComponent(projectId) + ':'
  function read(key) {
    const raw = storage.getItem(prefix + key)
    return raw ? JSON.parse(raw) : null
  }
  function put(key, value) {
    storage.setItem(prefix + key, JSON.stringify(value))
  }
  return {
    presets: () => read('presets') ?? [],
    savePreset(name, kind, value, id = crypto.randomUUID()) {
      const items = this.presets()
      if (!name.trim() || !['format', 'full'].includes(kind)) throw Error('Укажите имя и тип')
      const updated = {
        id,
        kind,
        name: name.trim(),
        value: kind === 'format' ? geometry(value) : { ...value },
      }
      put('presets', [...items.filter((x) => x.id !== id), updated])
      return updated
    },
    remove(id) {
      put(
        'presets',
        this.presets().filter((x) => x.id !== id),
      )
    },
    read(key) {
      const o = read(key)
      return o && migrateOutput(o)
    },
    clear: (key) => storage.removeItem(prefix + key),
    put,
  }
}

// Keep the exact source until the user actually edits geometry. Conversions
// never feed a previously rounded display value back into the next conversion.
export function changeUnit(o, unit) {
  if (unit === o.unit) return
  const { width, height, padding } = o
  const from = o.unit
  if (o.unitSource?.unit === unit) {
    Object.assign(o, o.unitSource)
    delete o.unitSource
    return
  }
  o.unitSource = { unit: from, width, height, padding }
  const k = o.dpi / (25.4 * o.density)
  for (const prop of ['width', 'height', 'padding'])
    o[prop] = unit === 'px' ? Math.round(o[prop] * k) : Number((o[prop] / k).toFixed(2))
  o.unit = unit
}
export function maskCircle(o, w, h) {
  const { x = 50, y = 50, size = 100 } = o.mask ?? {}
  if (
    ![x, y, size].every(Number.isFinite) ||
    x < 0 ||
    x > 100 ||
    y < 0 ||
    y > 100 ||
    size < 1 ||
    size > 200
  )
    throw Error('Проверьте центр и диаметр маски')
  return [(w * x) / 100, (h * y) / 100, (Math.min(w, h) * size) / 200]
}
