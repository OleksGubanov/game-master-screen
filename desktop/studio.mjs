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
import { selectable, newNode } from '../modules/map/src/world.mjs'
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
  select,
  dialog,
  statuses,
} from '../modules/presentation/src/index.mjs'
import { openProject, blank, writer, cardId } from './project.mjs'
import { providers as makeProviders, resources } from './providers.mjs'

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
  function split(content) {
    const areas = core.layout.areas
    const empty = areas.find((a) => !a.content && !a.collapsed)
    if (empty) {
      run({ type: 'replaceContentReference', id: empty.id, content })
      return empty.id
    }
    const area = areas.filter((a) => !a.collapsed).sort((a, b) => size(b) - size(a))[0]
    function size({ rect: r }) {
      return (r.right - r.left) * (r.bottom - r.top)
    }
    ensure(area, 'Сначала восстановите док')
    const r = area.rect
    const side = r.right - r.left > (r.bottom - r.top) * 1.26 ? 'right' : 'bottom'
    const newId = crypto.randomUUID()
    run({ type: 'split', id: area.id, side, newId, content })
    return newId
  }
  function find(type, target) {
    let a = core.layout.areas.find((a) => a.content === type && a.id === target)
    a ??=
      core.layout.areas.find((a) => a.content === type && !a.collapsed) ??
      core.layout.areas.find((a) => a.content === type)
    if (!a) return split(type)
    if (a.collapsed) run({ type: 'restore', id: a.id })
    return a.id
  }
  const first = () => nodes(store)[0]?.id
  const view = (id) => store.get('nodes', id)?.views[0]?.id
  function card(id) {
    ensure(selectable(store.get('nodes', id)), 'Карточка недоступна')
    nextTarget = id
    try {
      const key = find(cardId, [...cards].find(([, v]) => v.captureState().target === id)?.[0])
      const api = cards.get(key)
      const { projectId, workspace, dock, kind, target, pinned } = api.captureState()
      if (target !== id) {
        ensure(
          !pinned &&
            api.updateContext({ projectId, workspace, dock, kind, target: id, view: view(id) }),
          'Карточка закреплена или есть черновик',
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
    const d = maps.get(find(typeId, findMap(id)?.id))
    if (d.v.map !== id) d.switch(id)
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
    const d = dialog(item.name),
      image = el(files[id] ? 'img' : 'video')
    image.src = files[id] || data.assets.videos[id]
    image.controls = true
    d.onclose = () => {
      image.pause?.()
      d.remove()
    }
    d.append(image)
  }
  const world = scenarioWorld(store, {
    resources: library,
    canProject: () => true,
    canRead: (n) => n.id !== rootId,
    canRemove: () => false,
    navigate,
  })
  const scenario = scenarioContent({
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
    workspace: 'unified',
    docks: [],
    tools: contentRegistry(),
    preferences: cache,
    assets: {
      read:localImages.read,
      list:()=>library.list().filter(x=>x.kind==='media' && files[x.id]),
      select(id){
        const img=media.get(id)
        ensure(img,'Файл недоступен')
        // Cards 26.8 stores a bounded private rendition in its image slot.
        const scale=Math.min(1,360/Math.max(img.naturalWidth,img.naturalHeight))
        const canvas=document.createElement('canvas')
        canvas.width=Math.max(1,Math.round(img.naturalWidth*scale))
        canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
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
      return { target, view: view(target), dockId: kind.split('.').at(-1) + '-' + areaId }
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
  })
  const mapHost = {
    store,
    media,
    files,
    changed,
    card,
    source: {
      mode: 'follow',
      update: (d) => providers.follow(d),
      clear: () => module.director.curtain(),
    },
    registerImage: providers.registerImage,
    prepare(id) {
      find(prepId)
      module.prepare('map-' + id)
      notice('Карта в подготовке. Для вывода нажмите «Показать».')
    },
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
  const output = el('div', 'row connection')
  const target = select('Монитор', [], null, () => {})
  const connect = button(
    'Подключить',
    'power',
    () => host.connect(target.value),
    'Подключить',
    'connect',
  )
  const close = button('Отключить', 'power', () => host.disconnect(), 'Отключить')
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
  async function reloadDisplays() {
    const { displays, shortcut } = await host.list()
    target.replaceChildren(...displays.map((d) => new Option(d.name, d.id)))
    hint.textContent = shortcut ? 'Ctrl+Shift+B · глобально' : 'Ctrl+Shift+B · в окне'
  }
  await reloadDisplays()

  const bridge = {
    ...host,
    listen: (fn) =>
      host.listen((e) => {
        if (e.kind === 'displays') reloadDisplays()
        else fn(e)
      }),
  }
  const status = (d) => {
    const connected = !!d.session
    if (['hiding', 'offline', 'error'].includes(d.status))
      document.querySelectorAll('.private-trial').forEach((v) => {
        v.muted = true
        v.pause()
      })
    connect.hidden = connected
    close.hidden = !connected
    target.disabled = connected
    hint.title = statuses[d.status]
    if (d.status === 'error')
      notice('Экран отключён. Проверьте дисплей и разрешение всплывающих окон.')
  }
  module = mountPresentation({
    state: data.show,
    host: bridge,
    providers,
    save: changed,
    notice,
    status,
  })
  status(module.director)

  const contents = [scenarioEntry, mapEntry, ...native, ...module.contents]
  const off = store.subscribe(null, (event) => {
    changed()
    if (event.targetIds.includes(rootId)) library.update()
    if (!cards.size || !first()) return
    for (const api of cards.values())
      if (!api.captureState().target) queueMicrotask(() => attempt(() => card(first())))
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
    const agreed = await new Promise(resolve => {
      const box = dialog('Заменить активный проект?')
      box.append(
        el('p','muted','Показ будет отключён. Текущая запись останется в резерве до следующего сохранения.'),
        button('Заменить проект','check',()=>box.close('replace'),'Заменить проект','accent'),
        button('Отмена','x',()=>box.close(),'Отмена'),
      )
      box.addEventListener('close',()=>resolve(box.returnValue==='replace'),{once:true})
    })
    if (!agreed) return
    document.body.inert = true
    try {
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
    command(d, 'Создать объект', 'card', async () => {
      const name = await ui.ask('Имя объекта')
      if (!name?.trim()) return
      const n = newNode(name)
      n.secret = true
      store.dispatch('node.create', { node: n })
      card(n.id)
    })
  }
  function docksMenu() {
    const d = dialog('Доки')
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
    if (type === prepId) return module.history(redo)
    if (type === scenarioType)
      return scenes
        .get(active)
        ?.querySelector('[title*="Ctrl+' + (redo ? 'Y' : 'Z') + '"]')
        ?.click()
    if (type === controlId) return notice('Управление показом доступно в контроле')
    const origin = type === typeId ? 'map' : 'nexus'
    ensure(store.can('data', redo, origin), 'В этом редакторе история пуста')
    store[op]('data', origin)
  }
  output.append(icon('monitor', 18), target, connect, close)
  bar.append(
    brand,
    button('Проект', 'layers', projectMenu, 'Проект'),
    button('Доки', 'panel', docksMenu, 'Доки'),
    button('Отменить · Ctrl+Z', 'undo', () => attempt(() => travel())),
    button('Вернуть · Ctrl+Y', 'redo', () => attempt(() => travel(true))),
    el('div', 'grow'),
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
    onActive: (id) => (active = id),
    onSplit: (a) => a.content || typeId,
    canCommand: (t) => !['attach', 'detach', 'newWindow', 'copy'].includes(t),
    beforeRemove: (areas) => areas.every((a) => cards.get(a.id)?.canClose() !== false),
    controllerPositions: { expanded: { align: 'center', side: 'top' } },
    appearance: { sizes: { radius: 8, notchRadius: 7, notchDepth: 26, gutter: 6 } },
  })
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
  navigator.mediaDevices?.addEventListener('devicechange', () => {
    if (providers.sources.videoActive()) module.director.curtain()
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
    off()
    module.dispose()
    providers.dispose()
    clearTimeout(timer)
    renderer.destroy()
    db.close()
  })
  if (__TEST__)
    window.gmsTest = {
      db,load,save,blank,openProject,
      move,
      addResource,
      adjustResource,
      store,
      core,
      io,
      capture,
      world,
      providers,
      library,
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
  if (record) {if(!io.busy)saveStatus('Сохранено локально')}
  else {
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
