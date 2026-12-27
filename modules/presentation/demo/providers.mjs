import {
  project,
  state,
  create,
  move,
  updateTokens,
  MapSource,
} from '../../../.deps/map/modules/map/src/index.mjs'
import { identity, byKey, publicFrame } from '../../../.deps/cards/core.mjs'
import { scenarioWorld, piece } from '../../../.deps/scenario/modules/scenario/src/index.mjs'
import { el, button, Sources, worldAdapters, raster, permittedMap, decode } from '../src/index.mjs'
import valley from './DT82.jpg'
import temple from './DT1540.jpg'
import forest from './DT78.jpg'
import sky from './sky.webm'

// A painted demo texture. Map alone renders fog, grid, tokens and lighting.
function coast() {
  const c = document.createElement('canvas')
  c.width = 1440
  c.height = 810
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(c.width, c.height)
  let seed = 48
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const grid = Float32Array.from({ length: 512 * 512 }, rand)
  const value = (x, y) => grid[(x & 511) + 512 * (y & 511)]
  const blend = (a, b, f) => a + (b - a) * f * f * (3 - 2 * f)
  function noise(x, y) {
    const u = Math.floor(x),
      v = Math.floor(y)
    return blend(
      blend(value(u, v), value(u + 1, v), x - u),
      blend(value(u, v + 1), value(u + 1, v + 1), x - u),
      y - v,
    )
  }
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      let v = 0
      for (let step = 256; step >= 2; step /= 2)
        v += (noise(x / step, y / step) - 0.5) * Math.pow(step / 256, 0.7)
      v += 0.32 - 0.68 * Math.hypot((x - 704) / 895, (y - 402) / 614)
      const rgb =
        v < -0.12
          ? [38, 81, 98]
          : v < -0.04
            ? [57, 111, 121]
            : v < 0
              ? [119, 157, 145]
              : v < 0.035
                ? [231, 211, 157]
                : v < 0.27
                  ? [151, 162, 109]
                  : v < 0.5
                    ? [89, 122, 91]
                    : [184, 157, 105]
      const grain = (rand() - 0.5) * 17 + ((v * 80) % 9)
      const offset = (y * c.width + x) * 4
      for (let k = 0; k < 3; k++) img.data[offset + k] = rgb[k] + grain
      img.data[offset + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
  return c
}
const blobDB = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open('gms-demo-renditions', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('assets', { keyPath: 'id' })
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  })
async function mediaFile(entry) {
  const db = await blobDB()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('assets', entry ? 'readwrite' : 'readonly')
      const assets = tx.objectStore('assets')
      const request = entry ? assets.put(entry) : assets.getAll()
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
function videoOf(url) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video')
    v.preload = 'auto'
    v.muted = true
    v.playsInline = true
    v.onloadeddata = () => resolve(v)
    v.onerror = () => reject(Error('Видео недоступно'))
    v.src = url
  })
}
const paragraph = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
export async function makeProviders(settings, save, warning) {
  const sources = new Sources()
  const defaults = { x: 20, y: 11.25, zoom: 1.55 }
  const camera = (settings.master ??= { ...defaults })
  const media = new Map([['coast', coast()]])
  const store = project('Архипелаг', 'coast', 9 / 16)
  const map = Object.keys(state(store).maps)[0]
  const actor = create(store, map, { x: settings.position ?? 18, y: 10 }, 'Адель')
  const hidden = create(store, map, { x: 22, y: 14 }, 'ТАЙНЫЙ_СТРАЖ')
  const publicText = piece('text', [
    paragraph('У перевала вы видите огни. Дозорные уже зажгли сигнальные костры.'),
  ])
  publicText.attrs.shared = true
  const scenario = scenarioWorld(store, { canProject: (_, id) => id === publicText.attrs.id })
  const canvas = scenario.create('Задание мастера', {
    type: 'doc',
    content: [publicText, piece('note', [paragraph('СЕКРЕТ_СЦЕНАРИЯ')])],
  })
  const editMap = (fn) => updateTokens(store, map, [actor], fn)
  const current = () => state(store).maps[map]
  function fog(m) {
    m.fog.strokes = settings.cover
      ? [
          {
            kind: 'rect',
            points: [
              { x: 25, y: 0 },
              { x: 40, y: 22.5 },
            ],
            cover: true,
          },
        ]
      : []
  }
  editMap((token, m, w) => {
    m.public = true
    m.grid.public = true
    token.public = true
    token.fields = ['identification/name']
    m.layers.push({ id: 'shore', title: 'Берег', public: true, show: true })
    m.marks = ['Лисья бухта', 'ЗАКРЫТЫЙ_СЛОЙ'].map((text, i) => ({
      id: 'mark' + i,
      kind: 'text',
      color: '#fff7db',
      public: true,
      layer: i ? m.layers[0].id : 'shore',
      text,
      points: [{ x: 9, y: 7 + i * 2 }],
    }))
    fog(m)
    w.zones[m.zone].light.enabled = !!settings.light
  })
  const changeFact = (text) =>
    store.transact('demo.fact', (tx) => {
      const ident = identity(tx.edit('nodes', actor))
      byKey(ident, 'summary').value = text
      byKey(ident, 'aliases').value = 'ЛИЧНЫЙ_ПСЕВДОНИМ'
    })
  changeFact(settings.fact || 'Проводница из Лисьей бухты. Ведёт караван через перевал.')
  const grant = () => ({
    id: actor,
    label: 'Адель',
    allowed: true,
    fields: [{ block: identity(store.get('nodes', actor)).id, key: 'summary' }],
  })
  const adapters = worldAdapters({
    store,
    publicFrame,
    grant,
    scenarioWorld: scenario,
    canvas,
    map: { MapSource, media, map, current, master: () => camera },
  })
  const add = (id, type, name, entry) => {
    sources.add(id, { name, type, granted: !settings.denied.includes(id), ...entry })
  }
  async function addImage(id, name, url) {
    const image = await decode(url)
    const safe = raster(image, 2400, 'image/jpeg')
    add(id, 'image', name, { thumb: raster(image, 220, 'image/jpeg'), read: () => safe })
  }
  async function addVideo(id, name, url) {
    const [poster, output] = await Promise.all([videoOf(url), videoOf(url)])
    output.onerror = () => sources.notify(id, true)
    add(id, 'video', name, { poster, output, thumb: raster(poster, 220, 'image/jpeg') })
  }
  await addImage('peak', 'Горный перевал', valley)
  await addImage('temple', 'Старый храм', temple)
  add('map', 'map', 'Лисья бухта', {
    read: adapters.map,
    thumb: raster(media.get('coast'), 220),
    check: () => permittedMap(store, current(), media),
  })
  add('actor', 'card', 'Адель', {
    read: adapters.card,
    check: () => !!publicFrame(store, grant())?.fields.length,
  })
  add('fragment', 'text', 'Послание', {
    read: adapters.scenario,
    check: () => !!scenario.project(canvas).text,
  })
  await addImage('forest', 'Зелёная долина', forest)
  try {
    await addVideo('sky', 'Полярная ночь', sky)
  } catch {
    warning('Видеокодек недоступен')
  }
  const registered = new Map()
  async function register(entry) {
    const { id, name, file, parent, permit } = entry
    const url = URL.createObjectURL(file)
    if (parent) {
      const image = await decode(url)
      add(id, 'snapshot', name, {
        parent,
        thumb: raster(image, 220),
        read: () => raster(image, 1920),
        check: () => sources.allowed({ id: parent }) && (settings.epochs[parent] || 0) === permit,
      })
    } else if (file.type.startsWith('video/')) await addVideo(id, name, url)
    else await addImage(id, name, url)
    registered.set(id, url)
  }
  try {
    const entries = await mediaFile()
    for (const entry of entries)
      try {
        await register(entry)
      } catch {
        warning('Один из файлов недоступен')
      }
  } catch {
    warning('Хранилище медиа недоступно')
  }
  async function put(file, name, parent, permit) {
    const id = crypto.randomUUID()
    const entry = { id, name, file, parent, permit }
    await register(entry)
    try {
      await mediaFile(entry)
    } catch {
      sources.items.delete(id)
      throw Error('Место для файла недоступно')
    }
    return id
  }
  function invalidateSnapshots(parent) {
    settings.epochs[parent] = (settings.epochs[parent] || 0) + 1
    for (const [id, entry] of sources.items) if (entry.parent === parent) sources.notify(id, true)
  }
  function permission(id, allow) {
    const denied = new Set(settings.denied)
    if (!allow) {
      denied.add(id)
      invalidateSnapshots(id)
    } else denied.delete(id)
    settings.denied = [...denied]
    sources.grant(id, allow)
    save()
  }
  // An actual Map snapshot watcher tracks the provider's permission fingerprint.
  let guard
  function watch() {
    guard?.dispose()
    let ready = false
    guard = new MapSource(store, media, (frame) => {
      if (ready && !frame.pixels) {
        invalidateSnapshots('map')
        sources.notify('map', true)
      }
      ready = !!frame.pixels
    })
    guard.start(map, 'snapshot', () => camera, 160, 90)
  }
  watch()
  const stop = store.subscribe(null, (e) => {
    if (!guard.active && current().public) watch()
    if (!permittedMap(store, current(), media)) invalidateSnapshots('map')
    if (e.targetIds.includes(actor)) sources.notify('actor')
    if (e.targetIds.includes(canvas)) sources.notify('fragment')
    sources.notify('map')
  })
  const p = {
    dispose() {
      stop()
      guard.dispose()
      for (const url of registered.values()) URL.revokeObjectURL(url)
    },
    sources,
    settings,
    camera,
    permission,
    async import(file) {
      if (
        !file ||
        !['video/webm', 'video/mp4', 'image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
        file.size > 64 * 1024 * 1024
      )
        throw Error('Нужен PNG, JPEG, WebP, WebM или MP4 до 64 МБ')
      return put(file, file.name)
    },
    async snapshot(layer, frame) {
      const item = sources.items.get(layer.id)
      if (!sources.allowed(layer) || item.type === 'snapshot') throw Error('Источник недоступен')
      const permit = settings.epochs[layer.id] || 0
      const file = await new Promise((r) => frame.toBlob(r))
      if (!file || !sources.allowed(layer) || permit !== (settings.epochs[layer.id] || 0))
        throw Error('Снимок отозван')
      return put(file, 'Снимок · ' + item.name, layer.id, permit)
    },
    move() {
      settings.position = (settings.position ?? 18) >= 24 ? 12 : (settings.position ?? 18) + 3
      move(store, map, [actor], { x: settings.position, y: 10 })
      save()
    },
    fog() {
      settings.cover = !settings.cover
      editMap((_, m) => fog(m))
      save()
    },
    light() {
      settings.light = !settings.light
      editMap((_, m, w) => {
        w.zones[m.zone].light.enabled = settings.light
      })
      save()
    },
    master(dx, dy, k) {
      camera.x += dx
      camera.y += dy
      camera.zoom = Math.max(0.2, Math.min(6, camera.zoom * k))
      sources.notify('map')
      save()
    },
    fact: () => byKey(identity(store.get('nodes', actor)), 'summary').value,
    edit(text) {
      changeFact(text)
      settings.fact = text
      save()
    },
  }

  for (const id of ['actor', 'map']) {
    const item = sources.items.get(id)
    item.tools = (d) => {
      if (item.type === 'map') {
        d.append(
          el(
            'p',
            '',
            'Изменения учебного мира сразу видны на живой карте. Смена тумана отзывает прежний кадр.',
          ),
        )
        d.append(
          el(
            'div',
            'row wrapping',
            button('Шаг Адель', 'move', p.move, 'Шаг Адель'),
            button('Сменить туман', 'fog', p.fog, 'Туман'),
            button('Сменить свет', 'light', p.light, 'Свет'),
          ),
        )
      }
      if (item.type === 'card') {
        const input = el('textarea')
        input.setAttribute('aria-label', 'Открытое описание')
        input.value = p.fact()
        input.maxLength = 600
        d.append(
          input,
          button(
            'Изменить факт',
            'pencil',
            () => {
              if (input.value.trim()) p.edit(input.value)
              d.close()
            },
            'Изменить факт',
          ),
        )
      }
    }
  }
  return p
}
