import '@fontsource-variable/golos-text'
import '@fontsource-variable/lora'
import '../modules/object-cards/style.css'
import '../vendor/spatial-dock/src/themes/base.css'
import '../vendor/spatial-dock/src/themes/dark.css'
import '../modules/map/src/map.css'
import '../modules/scenario/src/style.css'
import '../modules/presentation/src/style.css'
import './studio.css'
import { DockRenderer } from '../vendor/spatial-dock/dist/renderer/index.js'
import {
  contentRegistry,
  workbench,
  ensure,
  relationsOf,
  nameOf,
} from '../modules/object-cards/core.mjs'
import { addMap, duplicateMap, deleteMap, edit } from '../modules/map/src/space.mjs'
import { localImages } from '../modules/object-cards/src/identity.mjs'
import { spatialContents } from '../modules/object-cards/src/workspace.mjs'
import {
  move,
  addResource,
  adjustResource,
  MapDock,
  typeId,
  pack,
  load,
  database,
  save,
  rootId,
  nodes,
  ui,
} from '../modules/map/src/index.mjs'
import {
  state,
  selectable,
  newNode,
  canRemoveNode,
  deleteObject,
  duplicateObject,
} from '../modules/map/src/world.mjs'
import {
  scenarioWorld,
  scenarioContent,
  scenarioType,
  initialContext,
} from '../modules/scenario/src/index.mjs'
import {
  mountPresentation,
  prepId,
  controlId,
  el,
  button,
  icon,
  dialog,
  statuses,
} from '../modules/presentation/src/index.mjs'
import { openProject, blank, writer, cardId, activities, layout as preset } from './project.mjs'
import { providers as makeProviders, resources } from './providers.mjs'
import { SoundDesk } from './audio.mjs'
import { QuickShow, sourceId } from './quick-show.mjs'
import { table, usedFiles, tableId } from './table-state.mjs'
import { GameTable } from './table.mjs'
import { accept, formatOf, importBatch } from './media.mjs'

const bar = document.querySelector('#bar'),
  info = document.querySelector('#info'),
  root = document.querySelector('#workspace')
const { toast: notice, attempt } = ui
const host = window.presentationHost
const saved = el('span', 'saved', 'Открытие…')
info.append(saved, el('span', 'grow'), el('span', 'version', 'GMS · ' + __BUILD__))
const saveStatus = (message, fail = false) => {
  saved.textContent = message
  saved.classList.toggle('fail', fail)
}
function download(data) {
  const link = el('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  link.download = 'GMS-' + new Date().toISOString().slice(0, 10) + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
async function boot() {
  const db = await database()
  const record = await load(db)
  let opened
  try {
    opened = await openProject(record?.data ?? blank())
  } catch (error) {
    const backup = await load(db, 'backup')
    const box = document.querySelector('#loading')
    box.replaceChildren(
      el('p', '', 'Не удалось открыть проект. Исходные данные сохранены. ' + error.message),
      button('Скачать исходник', 'upload', () => download(record.data), 'Скачать исходник'),
    )
    if (backup)
      box.append(
        button(
          'Восстановить резерв',
          'undo',
          () =>
            attempt(async () => {
              await openProject(backup.data)
              await save(db, backup.data, record.revision, false)
              host.reloadProject()
            }),
          'Восстановить резерв',
        ),
      )
    return
  }
  const { store, core, files, media, data, workspace } = opened
  const maps = new Map(),
    cards = new Map(),
    scenes = new Map()
  let active,
    renderer,
    module,
    leaving = false,
    nextTarget,
    timer
  const io = writer({ db, revision: record?.revision ?? 0, capture, status: saveStatus })
  const changed = io.changed
  let play, quick
  const sound = new SoundDesk(data.assets, changed, (message) => {
    if (message) notice(message)
    mute.classList.toggle('on', sound.playing)
    play?.updateSound()
  })
  function silence() {
    sound.stop()
    providers.sources.sound = false
    providers.sources.audible()
    document.querySelectorAll('audio,video').forEach((v) => {
      v.muted = true
      v.pause()
    })
    notice('Все звуки остановлены')
  }
  const mute = button('Отключить все звуки · Ctrl+Shift+M', 'mute', silence, '', 'silence')
  const cache = workbench(store.projectId, data.preferences, changed)
  function capture() {
    for (const [id, api] of cards) workspace.cards[id] = api.captureState()
    return structuredClone({
      ...data,
      map: pack(store, files, workspace),
      preferences: cache.capture(),
      layout: JSON.parse(core.serialize()),
    })
  }
  function refresh() {
    clearTimeout(timer)
    timer = setTimeout(() => module?.refresh(), 80)
  }
  function run(command) {
    const result = core.execute(command)
    ensure(result.ok, result.reason || 'Команда раскладки недоступна')
  }
  function split(content, reopen) {
    if (core.mode) run({ type: 'exit' })
    const areas = core.layout.areas
    const empty = areas.find((a) => !a.content && !a.collapsed)
    if (empty && !reopen) {
      run({ type: 'replaceContentReference', id: empty.id, content })
      return empty.id
    }
    if (areas.every((a) => a.collapsed)) {
      run({ type: 'restore', id: areas[0].id })
      return split(content, reopen)
    }
    const area = areas.filter((a) => !a.collapsed).sort((a, b) => size(b) - size(a))[0]
    function size({ rect: r }) {
      return (r.right - r.left) * (r.bottom - r.top)
    }
    ensure(area, 'Сначала восстановите док')
    const r = area.rect
    const side = r.right - r.left > (r.bottom - r.top) * 1.26 ? 'right' : 'bottom'
    const newId = reopen || crypto.randomUUID()
    run({ type: 'split', id: area.id, side, newId, content })
    return newId
  }
  function find(type, target) {
    let a = core.layout.areas.find((a) => a.content === type && a.id === target)
    a ??=
      core.layout.areas.find((a) => a.content === type && !a.collapsed) ??
      core.layout.areas.find((a) => a.content === type)
    if (!a) return split(type)
    if (core.mode && core.mode.id !== a.id) run({ type: 'exit' })
    if (a.collapsed) run({ type: 'restore', id: a.id })
    return a.id
  }
  const first = () => nodes(store)[0]?.id
  const view = (id) => store.get('nodes', id)?.views[0]?.id
  function card(id, content) {
    ensure(selectable(store.get('nodes', id)), 'Карточка недоступна')
    const open = core.layout.areas.filter((a) => a.content === cardId && cards.has(a.id))
    const same = open.find((a) => cards.get(a.id).captureState().target === id)
    const free = open.find((a) => {
      const api = cards.get(a.id)
      return !api.captureState().pinned && api.canClose()
    })
    nextTarget = id
    try {
      const key = same || free ? find(cardId, (same || free).id) : split(cardId)
      const api = cards.get(key)
      const { projectId, workspace, dock, kind, target } = api.captureState()
      if (target !== id || content) {
        ensure(
          api.updateContext({
            projectId,
            workspace,
            dock,
            kind,
            target: id,
            view: view(id),
            ...(content && { content }),
          }),
          'Завершите правку в открытой форме',
        )
        changed()
      }
    } finally {
      nextTarget = null
    }
  }
  const library = resources(opened)
  const findMap = (id) => [...maps.values()].find((m) => m.v.map === id && !m.disposed)
  function openMap(id) {
    ensure(state(store).maps[id], 'Карта недоступна')
    const d = maps.get(find(typeId, findMap(id)?.id))
    if (d.v.map !== id) d.switch(id)
    else play?.follow(id)
  }
  function navigate({ kind, id }) {
    if (kind === 'node') return card(id)
    if (kind === 'map') return openMap(id)
    if (kind === 'scene') return scenario.open(scenes.get(find(scenarioType)), id)
    if (kind === 'relations') {
      const d = dialog('Отношения')
      const all = relationsOf(store, id)
      if (!all.length) d.append(el('p', 'muted', 'Связей пока нет'))
      for (const r of all) {
        const other = r.from === id ? r.to : r.from
        const title = r.meaning + ' · ' + nameOf(store.get('nodes', other))
        d.append(
          button(
            title,
            'card',
            () =>
              attempt(() => {
                d.close()
                card(other)
              }),
            title,
          ),
        )
      }
      return
    }
    const item = library.resolve(kind, id)
    ensure(item, 'Нет материала')
    const d = dialog(item.name)
    if (item.type === 'text') d.append(el('pre', 'gms-document', data.assets.texts[id]))
    else if (item.type === 'audio') {
      d.append(
        el('p', 'muted', 'Звук пойдёт на выбранное в Windows устройство.'),
        button('Включить фоном', 'sound', () => attempt(() => sound.play(id)), 'Фон'),
        button('Воспроизвести эффект', 'play', () => attempt(() => sound.play(id, true)), 'Эффект'),
        button('Остановить этот звук', 'power', () => sound.stop(id), 'Стоп'),
      )
      return
    } else {
      const image = el(files[id] ? 'img' : 'video')
      image.src = files[id] || data.assets.videos[id]
      image.controls = true
      image.classList.add('private-trial')
      d.onclose = () => image.pause?.()
      d.append(image)
    }
    d.append(
      button(
        'Передать в подготовку',
        'layers',
        () => {
          d.close()
          attempt(() => prepare(item))
        },
        'К показу',
      ),
    )
    if (quick)
      d.append(
        button(
          'Показать сейчас',
          'monitor',
          () => {
            d.close()
            attempt(() => quick.show('file-' + id))
          },
          'Показать сейчас',
          'accent',
        ),
      )
  }
  function hasDraft(id) {
    return (
      cardHost.docks.some(
        (d) =>
          (d.target === id && d.hasDraft) ||
          [...(d.pendingDrafts?.values() ?? [])].some((draft) => draft.base.id === id),
      ) ||
      cache.capture().entries.some(([key, raw]) => {
        if (key.endsWith('-draft')) return JSON.parse(raw).base?.id === id
        return key.endsWith('-pending') && JSON.parse(raw).some(([, draft]) => draft.base.id === id)
      })
    )
  }
  const world = scenarioWorld(store, {
    resources: library,
    canProject: () => true,
    canRead: (n) => n.id !== rootId,
    canRemove: (id) => canRemoveNode(store, id) && !hasDraft(id),
    navigate,
  })
  async function addFiles(files, asMap = false, replaceKey) {
    const { added, errors } = await importBatch(
      files,
      (f) => providers.import(f, replaceKey),
      (i, n) => {
        if (n > 1) notice('Загрузка · ' + i + ' / ' + n)
      },
    )
    if (errors.length) {
      const d = dialog('Добавлено · ' + added.length + ' из ' + files.length)
      d.append(
        el('p', 'muted', 'Не удалось добавить следующие файлы'),
        el('pre', 'gms-document', errors.join('\n')),
      )
    } else if (added.length) {
      notice(
        replaceKey
          ? 'Файл заменён. Проверьте доступ перед показом.'
          : 'Добавлено в библиотеку · ' + added.length,
      )
    }
    if (asMap && added.length) mapFromImage(added[0], files[0].name)
    return added
  }
  function importFile(asMap = false, replaceKey) {
    const input = el('input')
    input.type = 'file'
    input.multiple = !asMap && !replaceKey
    input.accept = asMap
      ? accept.image
      : replaceKey
        ? accept[formatOf(files, data.assets, replaceKey)]
        : Object.values(accept).join(',')
    input.onchange = () => attempt(() => addFiles(input.files, asMap, replaceKey))
    input.click()
  }
  function mapFromImage(id, name) {
    const img = media.get(id)
    ensure(img, 'Для карты нужно изображение')
    openMap(
      addMap(
        store,
        name.replace(/\.[^.]*$/, '') || 'Карта',
        id,
        img.naturalHeight / img.naturalWidth,
      ),
    )
  }
  async function createMaterial(kind) {
    if (kind === 'media' || kind === 'background') return importFile(kind === 'background')
    const label = { node: 'Имя объекта', scene: 'Название полотна', map: 'Название карты' }
    const name = await ui.ask(label[kind])
    if (!name) return
    if (kind === 'scene') return navigate({ kind, id: world.create(name) })
    if (kind === 'map') return openMap(addMap(store, name, null, 0.625))
    const n = newNode(name)
    n.secret = true
    store.dispatch('node.create', { node: n })
    card(n.id, 'editor')
  }
  function prepare({ kind, id }) {
    const key = { node: 'card', media: 'file', map: 'map', scene: 'scene' }[kind] + '-' + id
    ensure(providers.sources.items.has(key), 'Источник недоступен')
    find(controlId)
    module.prepare(key)
    notice('Материал готовится к показу. Проверьте доступ и предпросмотр в пульте игроков.')
  }
  function place(id) {
    const d = maps.get(find(typeId))
    d.existing = id
    d.v.section = 'objects'
    d.tool('place')
    d.canvas.focus()
    notice('Укажите место для токена на карте «' + d.map.title + '».')
  }
  function removeMaterial(item) {
    const { kind, id, name } = item
    const subject = store.get('nodes', id)
    const map = state(store).maps[id]
    const d = dialog('Удалить «' + name + '»?')
    const effects = {
      node: 'Объект и его токены будут удалены. Ссылки в тексте можно будет переназначить.',
      scene: 'Полотно и его текст будут удалены. Связанные объекты останутся в проекте.',
      map: 'Переходы на эту карту будут удалены. Объекты и файл фона останутся в проекте.',
      media: 'Файл будет удалён из проекта. Сохраните копию проекта, если он ещё нужен.',
    }
    d.append(el('p', 'muted', effects[kind]))
    command(d, 'Удалить', 'trash', () => {
      ensure(world.resolve({ kind, target: id })?.name === name, 'Материал уже изменён')
      if (kind === 'media') return providers.remove(id)
      if (kind === 'map') {
        ensure(state(store).maps[id] === map, 'Карта уже изменена')
        ensure(
          !Object.values(workspace.contexts).some((v) => v.draft?.map === id),
          'Сначала примените или отмените черновик карты',
        )
        deleteMap(store, id)
        return
      }
      ensure(store.get('nodes', id) === subject, 'Материал уже изменён')
      if (kind === 'scene') return world.remove(id)
      ensure(!hasDraft(id), 'Сначала примените или отмените черновик карточки')
      deleteObject(store, id)
    })
    d.append(button('Отмена', 'x', () => d.close(), 'Отмена'))
  }
  const materials = {
    quick: true,
    list: () => world.list(),
    subscribe: (fn) => world.subscribe(fn),
    create: createMaterial,
    menu() {
      const d = dialog('Создать материал')
      for (const [kind, name, glyph] of [
        ['node', 'Карточка объекта', 'card'],
        ['scene', 'Полотно сценария', 'text'],
        ['map', 'Пустая карта', 'map'],
        ['background', 'Карта из файла', 'image'],
        ['media', 'Файлы · изображения, видео, звук, TXT и MD', 'upload'],
      ])
        command(d, name, glyph, () => createMaterial(kind))
    },
    async run(item, action) {
      const { id, kind, name } = item
      if (action === 'replace') return importFile(false, id)
      if (action === 'category') {
        const label = await ui.ask('Категория файла', data.assets.categories[id] || '')
        if (label !== null) providers.categorize(id, label)
        return
      }
      if (action === 'play') return sound.play(id)
      if (action === 'effect') return sound.play(id, true)
      if (action === 'show') return quick.show(sourceId(item))
      if (action === 'prepare') return prepare(item)
      if (action === 'place') return place(id)
      if (action === 'map') return mapFromImage(id, name)
      if (action === 'delete') return removeMaterial(item)
      if (action === 'edit') {
        if (kind === 'node') return card(id, 'editor')
        const title = await ui.ask('Название материала', name)
        if (!title || title === name) return
        ensure(world.resolve({ kind, target: id })?.name === name, 'Материал уже изменён')
        if (kind === 'media') return providers.rename(id, title)
        if (kind === 'map')
          return edit(store, id, 'title', (m) => {
            m.title = title
          })
        return world.update(id, { name: title }, { name })
      }
      if (action === 'copy') {
        if (kind === 'map') return openMap(duplicateMap(store, id))
        if (kind === 'node') {
          ensure(!hasDraft(id), 'Примените черновик перед копированием')
          return card(duplicateObject(store, id), 'editor')
        }
        if (kind === 'scene') return navigate({ kind, id: world.duplicate(id) })
        const copy = await providers.duplicate(id)
        if (data.assets.audio[copy]) return notice('Звук скопирован')
        return prepare({ kind, id: copy })
      }
      return navigate(item)
    },
  }
  const scenario = scenarioContent({
    materials,
    world,
    changed,
    contextFor: (id) => (data.scenario[id] ??= initialContext(data.first)),
  })
  const scenarioEntry = {
    ...scenario,
    create(ctx) {
      const node = scenario.create(ctx)
      scenes.set(ctx.areaId, node)
      return node
    },
    dispose(node) {
      scenes.delete(node.dataset.area)
      scenario.dispose(node)
    },
  }
  const cardHost = {
    materials,
    workspace: 'unified',
    docks: [],
    tools: contentRegistry(),
    preferences: cache,
    assets: {
      read: localImages.read,
      list: () => library.list().filter((x) => x.kind === 'media' && files[x.id]),
      select(id) {
        const img = media.get(id)
        ensure(img, 'Файл недоступен')
        // Cards 26.8 stores a bounded private rendition in its image slot.
        const scale = Math.min(1, 360 / Math.max(img.naturalWidth, img.naturalHeight))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        return canvas.toDataURL()
      },
    },
    allowed: selectable,
    persist: changed,
  }
  const cardsBridge = spatialContents({
    store,
    host: cardHost,
    initial: ({ areaId, typeId: kind }) => {
      const target = nextTarget || workspace.cards[areaId]?.target || first()
      return {
        target,
        view: view(target),
        mode: kind === 'gms.cards.library' ? 'materials' : undefined,
        dockId: kind.split('.').at(-1) + '-' + areaId,
      }
    },
  })
  const native = cardsBridge.contents.map((entry) => ({
    ...entry,
    create(ctx) {
      const node = entry.create(ctx)
      if (entry.id === cardId) {
        const api = cardsBridge.handle(node)
        cards.set(ctx.areaId, api)
        const before = workspace.cards[ctx.areaId]
        if (before?.workspace === 'unified' && !nextTarget) api.restoreState(before)
      }
      return node
    },
    dispose(node) {
      for (const [id, api] of cards)
        if (api === cardsBridge.handle(node)) {
          workspace.cards[id] = api.captureState()
          cards.delete(id)
        }
      entry.dispose(node)
    },
  }))
  const providers = await makeProviders({
    ...opened,
    world,
    library,
    changed,
    refresh,
    openMap,
    findMap,
    notice,
    sound,
    related: (key) => usedFiles(table(store)).has(key),
  })
  providers.importBatch = (files) => addFiles(files)
  const mapHost = {
    onMap: (id) => play?.follow(id),
    materials,
    store,
    media,
    files,
    changed,
    card,
    source: {
      mode: 'follow',
      motion: providers.motion,
      point: (map, p) => {
        const d = module.director
        ensure(
          d.status === 'live' &&
            d.active?.layers.length === 1 &&
            d.active.layers[0].id === 'map-' + map.id,
          'Сначала покажите эту карту в эфире отдельно',
        )
        providers.point(map, p)
      },
      update: (d) => providers.follow(d),
      clear: () => module.director.curtain(),
    },
    registerImage: providers.registerImage,
    prepare: (id) => prepare({ kind: 'map', id }),
  }
  const mapEntry = {
    id: typeId,
    name: 'Карта',
    category: 'Мир',
    icon: () => icon('map'),
    create({ areaId }) {
      const d = new MapDock(mapHost, areaId, workspace.contexts[areaId])
      workspace.contexts[areaId] = d.v
      maps.set(areaId, d)
      return d.root
    },
    dispose(node) {
      for (const [key, d] of maps)
        if (d.root === node) {
          d.dispose()
          maps.delete(key)
        }
    },
  }
  const brand = el('div', 'brand', el('i', 'mark', icon('layers', 23)), el('strong', '', 'Ширма'))
  const signal = el('span')
  const output = button(
    'Открыть пульт игроков',
    'monitor',
    () =>
      attempt(() => {
        find(controlId)
        root.querySelector('.pw-control select')?.focus()
      }),
    'Экран игроков',
    'connection',
  )
  output.append(signal)
  const blackout = button(
    'Затемнить · Ctrl+Shift+B',
    'black',
    () => module.director.curtain(),
    'Затемнить',
    'blackout',
  )
  const key = el('kbd', '', 'Ctrl Shift B')
  blackout.append(key)
  const hint = el('span', 'hint')
  const screens = await host.list()
  hint.textContent = screens.shortcut ? 'Ctrl+Shift+B · глобально' : 'Ctrl+Shift+B · в окне'
  let request = 0
  const bridge = {
    ...host,
    screens,
    listen: (fn) =>
      host.listen(async (e) => {
        if (e.kind !== 'displays') return fn(e)
        if (e.missing) notice('Монитор недоступен. Выберите другой экран.')
        const ticket = ++request
        const result = await host.list()
        if (ticket !== request) return
        screens.displays = result.displays
        module.controls()
      }),
  }
  const status = (d) => {
    quick?.sync()
    if (['hiding', 'offline', 'removed', 'error'].includes(d.status))
      document.querySelectorAll('.private-trial').forEach((v) => {
        v.muted = true
        v.pause?.()
      })
    signal.textContent = d.window?.minimized
      ? 'Свёрнуто'
      : d.delayed
        ? 'Нет подтверждения'
        : statuses[d.status]
    output.classList.toggle('on', !!d.confirmed && !d.window?.minimized && !d.delayed)
    if (d.status === 'error') notice('Связь с окном игроков потеряна. Подключите его снова.')
    if (d.status === 'removed') notice('Монитор игроков отключён. Выберите другой экран.')
  }
  module = mountPresentation({
    state: data.show,
    host: bridge,
    providers,
    save: changed,
    notice,
    status,
    editLayers: () =>
      attempt(() =>
        core.layout.areas.some((a) => a.content === prepId) ? find(prepId) : switchSpace('show'),
      ),
  })
  quick = new QuickShow({
    providers,
    director: module.director,
    store,
    media,
    notice,
    refresh,
    monitor: () => find(controlId),
    monitorLive: module.monitorLive,
  })
  status(module.director)

  const contents = [scenarioEntry, mapEntry, ...native, ...module.contents]
  function openStory(target) {
    const slot = scenes.has('story') ? 'story' : scenes.keys().next().value
    if (!slot) return
    const context = data.scenario[slot]
    const mode =
      data.activity === 'game' ? 'read' : data.activity === 'prepare' ? 'write' : context.mode
    if (context.target !== target || context.mode !== mode)
      scenario.open(scenes.get(slot), target, mode)
  }
  play = new GameTable({
    ...opened,
    library,
    world,
    notice,
    changed,
    quick,
    sound,
    card,
    host,
    hasDraft,
    openMap,
    openStory,
    place,
    prepare,
    materials,
    importFile,
    silence,
    switchSpace,
    mapNow: () => maps.get('atlas') || maps.values().next().value,
  })
  contents.push(play.entry)
  const tasks = el('nav', 'tasks')
  tasks.setAttribute('aria-label', 'Рабочее пространство')
  for (const [mode, label] of Object.entries(activities)) {
    const b = button('Режим · ' + label, null, () => attempt(() => switchSpace(mode)), label)
    b.dataset.activity = mode
    tasks.append(b)
  }
  function activityUI() {
    document.body.dataset.activity = data.activity
    for (const b of tasks.children)
      b.setAttribute('aria-pressed', String(b.dataset.activity === data.activity))
  }
  activityUI()
  function switchSpace(mode, reset = false) {
    if (core.mode) run({ type: 'exit' })
    if (mode === data.activity && !reset) return
    const before = data.activity
    const previous = JSON.parse(core.serialize())
    const next = (!reset && data.spaces[mode]) || JSON.parse(preset(null, mode).serialize())
    const result = core.load(JSON.stringify(next))
    ensure(result.ok, result.reason || 'Раскладку не удалось сменить')
    if (before !== mode) data.spaces[before] = previous
    delete data.spaces[mode]
    data.activity = mode
    active = undefined
    activityUI()
    const tab =
      mode === 'combat'
        ? 'combat'
        : before === 'combat' || mode === 'prepare'
          ? 'place'
          : data.tableView.tab
    play.updateView({ tab })
    const atlas = play.mapNow()
    if (atlas && ['game', 'prepare'].includes(mode)) {
      play.follow(atlas.map.id)
      if (data.scenario.story?.target) openStory(data.scenario.story.target)
    }
    changed()
  }
  const off = store.subscribe(null, (event) => {
    changed()
    if (!store.get('nodes', data.first)) {
      data.first = world.list().find((item) => item.kind === 'scene').id
    }
    if (event.targetIds.includes(rootId)) library.update()
    if (!cards.size || !first()) return
    for (const api of cards.values())
      if (
        !store.get('nodes', api.captureState().target) &&
        core.layout.areas.some((a) => a.content === cardId && cards.get(a.id) === api)
      ) {
        queueMicrotask(() => {
          if (!store.get('nodes', api.captureState().target) && first())
            attempt(() => card(first()))
        })
        break
      }
  })
  function command(d, name, glyph, fn) {
    d.append(
      button(
        name,
        glyph,
        () => {
          d.close()
          attempt(fn)
        },
        name,
      ),
    )
  }
  async function replace(raw) {
    const incoming = await openProject(raw)
    const agreed = await new Promise((resolve) => {
      const box = dialog('Заменить активный проект?')
      box.append(
        el(
          'p',
          'muted',
          'Показ будет отключён. Текущая запись останется в резерве до следующего сохранения.',
        ),
        button('Заменить проект', 'check', () => box.close('replace'), 'Заменить проект', 'accent'),
        button('Отмена', 'x', () => box.close(), 'Отмена'),
      )
      box.addEventListener('close', () => resolve(box.returnValue === 'replace'), { once: true })
    })
    if (!agreed) return
    document.body.inert = true
    try {
      silence()
      module.director.curtain()
      host.disconnect()
      await io.replace(incoming.data)
      leaving = true
      host.reloadProject()
    } catch (e) {
      document.body.inert = false
      throw e
    }
  }
  function projectMenu() {
    const d = dialog('Проект')
    command(d, 'Новый проект', 'plus', () => replace(blank()))
    command(d, 'Открыть копию JSON', 'upload', () => {
      const picker = el('input')
      picker.type = 'file'
      picker.accept = '.json'
      picker.onchange = () =>
        attempt(async () => {
          if (picker.files[0]) await replace(JSON.parse(await picker.files[0].text()))
        })
      picker.click()
    })
    command(d, 'Сохранить · Ctrl+S', 'check', () => io.flush())
    command(d, 'Скачать копию JSON', 'copy', () => download(capture()))
    command(d, 'Восстановить предыдущую запись', 'undo', async () => {
      const backup = await load(db, 'backup')
      ensure(backup, 'Резерв пока пуст')
      await replace(backup.data)
    })
    command(d, 'Создать объект', 'card', () => createMaterial('node'))
    command(d, 'Создать материал', 'plus', materials.menu)
    command(d, 'Импорт файлов', 'upload', () => importFile())
  }
  function docksMenu() {
    const d = dialog('Доки')
    if (data.activity !== 'original' && data.spaces.original)
      command(d, 'Моя исходная раскладка', 'panel', () => switchSpace('original'))
    command(d, 'Вернуть стандартные размеры этого режима', 'refresh', () =>
      switchSpace(data.activity, true),
    )
    for (const [id, ctx] of Object.entries(workspace.cards)) {
      if (core.layout.areas.some((a) => a.id === id) || !selectable(store.get('nodes', ctx.target)))
        continue
      command(d, 'Вернуть карточку · ' + nameOf(store.get('nodes', ctx.target)), 'card', () =>
        split(cardId, id),
      )
    }
    for (const [id, ctx] of Object.entries(workspace.contexts)) {
      if (ctx.draft && !core.layout.areas.some((a) => a.id === id))
        command(d, 'Вернуть карту с черновиком', 'map', () => split(typeId, id))
    }
    for (const item of contents)
      command(
        d,
        'Добавить · ' + item.name,
        item.id === typeId
          ? 'map'
          : item.id === scenarioType
            ? 'text'
            : item.id === cardId
              ? 'card'
              : 'plus',
        () => split(item.id),
      )
    command(d, 'Отменить раскладку · Ctrl+Alt+Z', 'undo', () => run({ type: 'undo' }))
    command(d, 'Вернуть раскладку · Ctrl+Alt+Y', 'redo', () => run({ type: 'redo' }))
  }
  function travel(redo = false, geometry = false) {
    if (geometry) return run({ type: redo ? 'redo' : 'undo' })
    const op = redo ? 'redo' : 'undo'
    const type = core.layout.areas.find((a) => a.id === active)?.content
    ensure(type, 'Выберите редактор для отмены или повтора')
    if (type === prepId || type === controlId) return module.history(redo)
    if (type === scenarioType)
      return scenes
        .get(active)
        ?.querySelector('[title*="Ctrl+' + (redo ? 'Y' : 'Z') + '"]')
        ?.click()
    const origin = type === typeId || type === tableId ? 'map' : 'nexus'
    ensure(store.can('data', redo, origin), 'В этом редакторе история пуста')
    store[op]('data', origin)
  }
  bar.append(
    brand,
    button('Проект', 'layers', projectMenu, 'Проект', 'compact'),
    tasks,
    button(
      'Библиотека',
      'card',
      () => attempt(() => find('gms.cards.library')),
      'Библиотека',
      'compact',
    ),
    button('Создать материал', 'plus', materials.menu),
    button('Доки', 'panel', docksMenu, 'Доки', 'compact'),
    button('Отменить · Ctrl+Z', 'undo', () => attempt(() => travel())),
    button('Вернуть · Ctrl+Y', 'redo', () => attempt(() => travel(true))),
    el('div', 'grow'),
    quick.back,
    mute,
    output,
    blackout,
  )
  info.insertBefore(hint, info.lastChild)
  document.querySelector('#loading').remove()
  renderer = new DockRenderer(root, core, {
    contents,
    theme: 'dark',
    openWindow: false,
    showCollapse: true,
    onError: notice,
    onSplit: (a) => a.content || typeId,
    beforeRemove(areas) {
      for (const { id } of areas) {
        for (const dock of cardHost.docks.filter((d) => d.areaId === id)) {
          if (dock.type !== 'workspace') {
            ensure(!dock.hasDraft, 'Завершите правку в форме библиотеки перед закрытием дока')
            continue
          }
          dock.preserveForClose()
          workspace.cards[id] = dock.adapter.capture()
          if (dock.hasDraft) notice('Черновик сохранён. Откройте его через «Доки».')
        }
      }
      return true
    },
    controllerPositions: { expanded: { align: 'center', side: 'top' } },
    appearance: { sizes: { radius: 8, notchRadius: 7, notchDepth: 26, gutter: 6 } },
  })
  // SpatialDock tracks hover. Toolbar commands need the last editor used,
  // even after the pointer crosses other docks on its way to the toolbar.
  const rememberEditor = (e) => {
    const id = e.target.closest('.sd-area')?.dataset.id
    if (id) active = id
  }
  root.addEventListener('pointerdown', rememberEditor, true)
  root.addEventListener('focusin', rememberEditor, true)
  let layout = core.serialize()
  core.subscribe(() => {
    const next = core.serialize()
    if (next !== layout) {
      layout = next
      changed()
    }
  })
  addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return
    if (e.shiftKey && e.code === 'KeyM') {
      e.preventDefault()
      if (!e.repeat) silence()
      return
    }
    if (e.shiftKey && e.code === 'KeyB') {
      e.preventDefault()
      if (!e.repeat) module.director.curtain()
      return
    }
    if (e.code === 'KeyS') {
      e.preventDefault()
      attempt(() => io.flush())
      return
    }
    if (e.defaultPrevented || e.target.closest('dialog,input,select,textarea,[contenteditable]'))
      return
    if (['KeyZ', 'KeyY'].includes(e.code)) {
      e.preventDefault()
      attempt(() => travel(e.code === 'KeyY' || e.shiftKey, e.altKey))
    }
  })
  addEventListener('beforeunload', (e) => {
    if (!io.busy || leaving) return
    e.preventDefault()
    e.returnValue = false
    attempt(async () => {
      await io.flush()
      if (!io.busy) {
        leaving = true
        window.close()
      }
    })
  })
  addEventListener('pagehide', () => {
    play.dispose()
    sound.stop()
    quick.dispose()
    off()
    module.dispose()
    providers.dispose()
    clearTimeout(timer)
    renderer.destroy()
    db.close()
  })
  if (__TEST__)
    window.gmsTest = {
      db,
      load,
      save,
      blank,
      openProject,
      move,
      addResource,
      adjustResource,
      store,
      core,
      io,
      capture,
      world,
      providers,
      sound,
      quick,
      addFiles,
      play,
      switchSpace,
      library,
      materials,
      module,
      cards,
      cardHost,
      maps,
      scenes,
      split,
      run,
      card,
      openMap,
      replace,
      travel,
    }
  if (record) {
    if (!io.busy) saveStatus('Сохранено локально')
  } else {
    changed()
    await io.flush()
  }
}
boot().catch((e) => {
  console.error(e)
  const loading = document.querySelector('#loading')
  if (loading) loading.textContent = 'Ошибка открытия · ' + e.message
  notice(e)
})
