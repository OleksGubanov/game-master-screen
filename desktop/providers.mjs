import { publicFrame, nameOf, uid, ensure } from '../modules/object-cards/core.mjs'
import { MapSource, state, nodes, ui, decode } from '../modules/map/src/index.mjs'
import { edit, camera, addMap } from '../modules/map/src/space.mjs'
import { mapAccess, accessReduced } from '../modules/map/src/presentation.mjs'
import {
  Sources,
  raster,
  permittedMap,
  worldAdapters,
  el,
  button,
} from '../modules/presentation/src/index.mjs'
import { mapProjection } from '../modules/presentation/src/sources.mjs'

function videoOf(url) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video')
    v.muted = true
    v.preload = 'auto'
    v.onloadeddata = () => resolve(v)
    v.onerror = () => reject(Error('Неподдерживаемый формат видео'))
    v.src = url
  })
}
export function resources({ store, files, media, data }) {
  const subs = new Set()
  const list = () => [
    ...Object.values(state(store).maps).map((m) => ({
      kind: 'map',
      id: m.id,
      name: m.title,
      summary: 'Карта',
      thumbnail: files[m.image],
    })),
    ...[...media.keys(), ...Object.keys(data.assets.videos)].map((id) => ({
      id,
      kind: 'media',
      name: data.assets.names[id] || 'Материал',
      summary: files[id] ? 'Изображение' : 'Видео',
      thumbnail: files[id],
    })),
  ]
  return {
    list,
    resolve: (kind, id) => list().find((i) => i.kind === kind && i.id === id),
    subscribe(fn) {
      subs.add(fn)
      return () => subs.delete(fn)
    },
    update() {
      for (const fn of subs) fn()
    },
  }
}

export async function providers({
  store,
  data,
  workspace,
  files,
  media,
  world,
  library,
  changed,
  refresh,
  openMap,
  findMap,
  notice,
}) {
  const sources = new Sources(),
    a = data.assets,
    fingerprints = new Map(),
    followers = new Map()
  let motion
  let pointer, pointTimer
  // Bounded to the current public map. Kept in the trusted master process.
  const projection = {},
    privatePreview = {}
  const epoch = (id) => a.epochs[id] || 0
  const current = (id) => state(store).maps[id.slice(4)]
  const masterCamera = (id) => {
    const key = id.slice(4),
      d = followers.get(key)
    return (
      d?.v.cameras[key] ??
      findMap(key)?.cam ??
      Object.values(workspace.contexts).find((v) => v.cameras?.[key])?.cameras[key] ??
      camera(current(id))
    )
  }
  function invalidate(id, redraw = false) {
    a.epochs[id] = epoch(id) + 1
    for (const [key, shot] of Object.entries(a.shots))
      if (shot.parent === id) sources.notify(key, true)
    sources.notify(id, !redraw, redraw)
  }
  function permission(id, allow) {
    const src = sources.items.get(id)
    ensure(src, 'Источник отсутствует')
    if (src.type === 'map') edit(store, current(id).id, 'public', (m) => (m.public = allow))
    else {
      src.granted = a.grants[id] = !!allow
      if (!allow) invalidate(id)
      else sources.notify(id)
      changed()
    }
  }
  function add(id, type, name, rest) {
    sources.add(id, { type, name, granted: a.grants[id] === true, ...rest })
  }
  function flag(d, label, checked, set) {
    const input = el('input')
    input.type = 'checkbox'
    input.checked = checked
    input.onchange = () => ui.attempt(() => set(input.checked))
    d.append(el('label', 'row grant', input, label))
  }
  function cardTools(d, key, id) {
    const n = store.get('nodes', key)
    flag(d, 'Секретный объект · скрыт также на карте', n.secret, (secret) =>
      store.transact('node.visibility', (tx) => (tx.edit('nodes', key).secret = secret)),
    )
    d.append(el('p', 'muted', 'Публикуются только отмеченные открытые поля.'))
    for (const b of n.blocks)
      for (const f of b.fields) {
        if (
          b.secret ||
          f.secret ||
          f.unknown ||
          !['integer', 'number', 'text', 'date', 'boolean'].includes(f.type)
        )
          continue
        const same = (r) => r.block === b.id && r.key === f.key
        flag(d, b.label + ' · ' + f.label, !!a.fields[id]?.some(same), (on) => {
          a.fields[id] = (a.fields[id] || []).filter((r) => !same(r))
          if (on) a.fields[id].push({ block: b.id, key: f.key })
          if (!on) invalidate(id, sources.allowed({ id }))
          else sources.notify(id)
          changed()
          refresh()
        })
      }
  }
  function indexWorld(event) {
    const alive = new Set()
    let listChanged = false
    function register(id, type, name, adapter, stamp, affected) {
      alive.add(id)
      const prev = sources.items.get(id)
      if (!prev || prev.name !== name || (type === 'map' && prev.granted !== current(id).public))
        listChanged = true
      if (!prev) add(id, type, name, adapter)
      const src = sources.items.get(id)
      src.name = name
      if (type === 'map') src.granted = current(id).public
      const before = fingerprints.get(id)
      const restricted = prev && (type === 'map' ? accessReduced(before, stamp) : before !== stamp)
      if (restricted) listChanged = true
      if (restricted) invalidate(id, sources.allowed({ id }))
      else if (prev && affected) sources.notify(id, !sources.allowed({ id }))
      fingerprints.set(id, stamp)
    }
    for (const m of Object.values(state(store).maps)) {
      const id = 'map-' + m.id
      const check = () => permittedMap(store, current(id), media)
      register(
        id,
        'map',
        m.title,
        {
          check,
          read: (l, size, preview, pixels) =>
            mapProjection(
              {
                MapSource,
                store,
                media,
                map: m.id,
                motion:
                  !preview && pixels
                    ? {
                        ...(motion?.map === current(id) ? motion.drag : { ids: [] }),
                        pointer: pointer?.id === id ? pointer.p : null,
                      }
                    : null,
                current: () => current(id),
                master: () => masterCamera(id),
              },
              l,
              size,
              pixels ? (preview ? privatePreview : projection) : undefined,
            ),
          tools: (d) =>
            d.append(
              el(
                'p',
                'muted',
                'Разрешение включает фон. Туман, слои и видимость токенов задаются на карте.',
              ),
            ),
        },
        mapAccess(store, m, media, fingerprints.get(id)),
        event?.targetIds.some((k) => k === 'gms-map-project' || Object.hasOwn(m.tokens, k)),
      )
    }
    for (const n of nodes(store)) {
      const id = 'card-' + n.id
      const grant = () => ({ allowed: true, id: n.id, fields: a.fields[id] || [] })
      const adapter = worldAdapters({ publicFrame, store, grant })
      const signature = n.blocks
        .filter((b) => a.fields[id]?.some((r) => r.block === b.id))
        .map((b) => [
          b.id,
          b.secret,
          b.fields
            .filter((f) => a.fields[id].some((r) => r.block === b.id && r.key === f.key))
            .map((f) => [f.key, f.secret, f.unknown, f.links]),
        ])
      register(
        id,
        'card',
        nameOf(n),
        {
          check: () => !!publicFrame(store, grant())?.fields.length,
          read: adapter.card,
          tools: (d) => cardTools(d, n.id, id),
        },
        JSON.stringify([n.secret, signature]),
        event?.targetIds.includes(n.id),
      )
    }
    for (const scene of world.list().filter((n) => n.kind === 'scene')) {
      const id = 'scene-' + scene.id
      register(
        id,
        'text',
        scene.name,
        {
          check: () => !!world.project(scene.id).text.trim(),
          read: worldAdapters({ scenarioWorld: world, canvas: scene.id }).scenario,
          tools: (d) =>
            d.append(
              el('p', 'muted', 'Только открытые фрагменты сценария без ссылок и служебных полей.'),
            ),
        },
        JSON.stringify(
          world
            .read(scene.id)
            .content.filter((p) => p.attrs.shared)
            .map((p) => p.attrs.id),
        ),
        event?.targetIds.includes(scene.id),
      )
    }
    for (const key of fingerprints.keys())
      if (!alive.has(key)) {
        listChanged = true
        invalidate(key)
        sources.items.delete(key)
        fingerprints.delete(key)
        delete a.grants[key]
      }
    if (event && listChanged) refresh()
  }
  function imageSource(key, img) {
    const name = a.names[key] || 'Изображение'
    add('file-' + key, 'image', name, {
      thumb: raster(img, 200, 'image/jpeg'),
      read: () => raster(img),
      tools: (d) =>
        d.append(
          button(
            'Создать карту',
            'map',
            () =>
              ui.attempt(() => {
                const map = addMap(
                  store,
                  a.names[key] || name,
                  key,
                  img.naturalHeight / img.naturalWidth,
                )
                d.close()
                openMap(map)
              }),
            'Создать карту с этим фоном',
          ),
        ),
    })
  }
  function registerImage(name, url, img) {
    const key = uid()
    a.names[key] = name
    imageSource(key, img)
    files[key] = url
    media.set(key, img)
    changed()
    library.update()
    refresh()
    return { key, img }
  }
  async function videoSource(key, url, name) {
    const poster = await videoOf(url),
      output = await videoOf(url)
    add('file-' + key, 'video', name, { poster, output, thumb: raster(poster, 200, 'image/jpeg') })
  }
  function shotSource(id, shot, img) {
    add(id, 'snapshot', shot.name, {
      parent: shot.parent,
      read: () => raster(img),
      thumb: raster(img, 200),
      check: () => epoch(shot.parent) === shot.epoch && sources.allowed({ id: shot.parent }),
    })
  }
  indexWorld()
  for (const [key, img] of media) imageSource(key, img)
  for (const [key, url] of Object.entries(a.videos)) {
    try {
      await videoSource(key, url, a.names[key])
    } catch (e) {
      notice(e.message)
    }
  }
  for (const [id, shot] of Object.entries(a.shots)) shotSource(id, shot, await decode(shot.url))
  const off = store.subscribe(null, indexWorld)
  return {
    sources,
    epoch,
    permission,
    registerImage,
    camera: masterCamera,
    master(id, x, y, k) {
      const key = id.slice(4),
        d = followers.get(key)
      const dock = d && !d.disposed && d.map.id === key ? d : findMap(key)
      if (!dock) return notice('Откройте карту в доке мастера')
      const c = dock.cam
      dock.setCamera({ x: c.x + x, y: c.y + y, zoom: Math.max(0.15, Math.min(24, c.zoom * k)) })
    },
    motion(map, drag) {
      if (drag && (!map.public || !drag.ids.some((id) => map.tokens[id]?.public))) return
      if (!drag && motion?.map !== map) return
      motion = drag ? { map, drag } : null
      if (state(store).maps[map.id] === map) sources.notify('map-' + map.id)
    },
    point(map, p) {
      const id = 'map-' + map.id
      ensure(map.public && sources.allowed({ id }), 'Карта не открыта игрокам')
      clearTimeout(pointTimer)
      const before = pointer?.id
      pointer = { id, p }
      if (before && before !== id) sources.notify(before)
      sources.notify(id)
      pointTimer = setTimeout(() => {
        pointer = null
        sources.notify(id)
      }, 3000)
    },
    follow(dock) {
      followers.set(dock.map.id, dock)
      sources.notify('map-' + dock.map.id)
    },
    rename(key, name) {
      const item = sources.items.get('file-' + key)
      ensure(item, 'Файл недоступен')
      item.name = a.names[key] = name
      changed()
      library.update()
      refresh()
    },
    async duplicate(key) {
      const name = a.names[key] + ' · копия'
      if (media.has(key)) return registerImage(name, files[key], media.get(key)).key
      const id = uid(),
        url = a.videos[key]
      ensure(url, 'Файл недоступен')
      await videoSource(id, url, name)
      a.videos[id] = url
      a.names[id] = name
      changed()
      library.update()
      refresh()
      return id
    },
    remove(key) {
      const id = 'file-' + key
      const w = state(store)
      const uses = (m) =>
        m.image === key ||
        m.terrain.source === key ||
        Object.values(m.tokens).some((t) => t.override.image === key)
      ensure(
        !Object.values(w.maps).some(uses) &&
          !Object.values(w.styles).some((t) => t.image === key) &&
          !Object.values(workspace.contexts).some((v) => v.draft?.terrain.source === key),
        'Файл используется картой или токеном. Сначала замените его в редакторе.',
      )
      invalidate(id)
      sources.items.delete(id)
      media.delete(key)
      delete files[key]
      delete a.videos[key]
      delete a.names[key]
      delete a.grants[id]
      changed()
      library.update()
      refresh()
    },
    async import(file) {
      if (file.type.startsWith('image/')) {
        const { img, url } = await ui.readMedia(file)
        return registerImage(file.name, url, img).key
      }
      ensure(
        ['video/webm', 'video/mp4'].includes(file.type) && file.size <= 75000000,
        'WebM или MP4 до 75 МБ',
      )
      const key = uid()
      const url = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(file)
      })
      await videoSource(key, url, file.name)
      a.videos[key] = url
      a.names[key] = file.name
      changed()
      library.update()
      refresh()
      return key
    },
    async snapshot(l, frame, ticket) {
      const url = frame.toDataURL(),
        img = await decode(url)
      ensure(
        ticket === epoch(l.id) && sources.allowed(l) && sources.items.get(l.id).type !== 'snapshot',
        'Доступ отозван',
      )
      const id = 'shot-' + uid()
      const shot = {
        url,
        parent: l.id,
        epoch: ticket,
        name: 'Снимок · ' + sources.items.get(l.id).name,
      }
      shotSource(id, shot, img)
      a.shots[id] = shot
      changed()
      refresh()
      return id
    },
    dispose() {
      off()
      sources.stop()
      clearTimeout(pointTimer)
      followers.clear()
    },
  }
}
