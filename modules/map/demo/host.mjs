import { DockCore, single } from '../../../.deps/dock/dist/core/index.js'
import { DockRenderer } from '../../../.deps/dock/dist/renderer/index.js'
import { contentRegistry } from '../../../.deps/cards/core.mjs'
import { spatialContents } from '../../../.deps/cards/src/workspace.mjs'
import {
  MapDock,
  typeId,
  MapSource,
  consumer,
  pack,
  unpack,
  database,
  load,
  save,
  decode,
  rootId,
  nodes,
  project,
  ui,
} from '../src/index.mjs'
import { example } from './atlas.mjs'
const { button, action, el, row, icon, file, toast, attempt } = ui
const title = 'GMS Map 26.2.0'
const header = document.querySelector('#bar'),
  main = document.querySelector('#desktop'),
  viewer = document.querySelector('#output')
const status = el(null, 'span', 'status', 'Открытие…')
const cardId = 'gms.cards.workspace'
const renderFrame = consumer(viewer.querySelector('canvas'))
let db,
  revision = 0,
  busy = false,
  dirty = false,
  timer,
  replacing = false
async function decodeFiles(files) {
  const media = new Map()
  for (const [key, url] of Object.entries(files)) media.set(key, await decode(url))
  return media
}
function download(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
const exportFile = (data) =>
  download(new Blob([JSON.stringify(data)], { type: 'application/json' }), 'GMS-Map-26.2.0.json')
function layout(saved) {
  if (saved) return new DockCore(JSON.parse(saved))
  const start = single(1200, 750, 'atlas')
  start.areas[0].content = typeId
  start.areas[0].rules = { minWidth: 265, minHeight: 220 }
  return new DockCore(start)
}
async function mainHost({ store, files, workspace }) {
  const core = layout(workspace.layout),
    maps = new Map(),
    cards = new Map(),
    media = await decodeFiles(files)
  const source = new MapSource(store, media, (frame) => {
    renderFrame(frame)
    viewer.hidden = !frame.pixels
    document.body.classList.toggle('live', !!frame.pixels)
  })
  const cardHost = {
    workspace: 'maps',
    docks: [],
    tools: contentRegistry(),
    allowed: (n) => n.id !== rootId,
  }
  const first = () => nodes(store)[0]?.id
  let nextTarget, active
  const defaultView = (target) => store.get('nodes', target)?.views[0]?.id
  const bridge = spatialContents({
    store,
    host: cardHost,
    initial: ({ areaId }) => {
      const target = nextTarget || workspace.cards[areaId]?.target || first()
      return { target, view: defaultView(target) }
    },
  })
  function capture() {
    workspace.layout = core.serialize()
    for (const [key, api] of cards) workspace.cards[key] = api.captureState()
    return pack(store, files, workspace)
  }
  function message(text, fail = false) {
    status.textContent = text
    status.classList.toggle('fail', fail)
  }
  async function flush() {
    clearTimeout(timer)
    if (busy || !dirty || replacing) return
    busy = true
    dirty = false
    message('Запись…')
    try {
      revision = await save(db, capture(), revision)
      message('Сохранено')
    } catch (e) {
      message('Не записано', true)
      toast(e)
      dirty = true
      return false
    } finally {
      busy = false
    }
    if (dirty) return flush()
    return true
  }
  function changed() {
    if (replacing) return
    dirty = true
    message('Изменено')
    clearTimeout(timer)
    timer = setTimeout(flush, 320)
  }
  const exec = (cmd) => {
    const result = core.execute(cmd)
    if (!result.ok) throw Error(result.reason)
  }
  const current = () => maps.get(active) || [...maps.values()].find((d) => d.root.isConnected)
  function split(type) {
    const areas = core.layout.areas
    const a = areas.find((a) => a.id === current()?.id) || areas[0]
    const width = a.rect.right - a.rect.left
    const side = width > 550 ? 'right' : 'bottom'
    const at =
      side === 'right' && type === cardId
        ? a.rect.right - Math.min(Math.round(width * 0.4), 368)
        : undefined
    const newId = crypto.randomUUID()
    exec({ type: 'split', id: a.id, newId, side, content: type, at })
    exec({ type: 'configure', id: newId, rules: { minWidth: 255, minHeight: 215 } })
  }
  function card(target) {
    if (!target) throw Error('Сначала создайте объект')
    const shown = core.layout.areas.find((a) => a.content === cardId && !a.collapsed)
    if (shown && cards.has(shown.id)) {
      const api = cards.get(shown.id)
      const { projectId, workspace, dock, kind } = api.captureState()
      if (!api.updateContext({ projectId, workspace, dock, kind, target, view: defaultView(target) }))
        throw Error('Карточка закреплена или есть черновик')
      changed()
      return
    }
    nextTarget = target
    try {
      split(cardId)
    } finally {
      nextTarget = null
    }
  }
  const host = { store, media, files, source, changed, card }
  const content = {
    id: typeId,
    name: 'Карта',
    category: 'Мир',
    create({ areaId }) {
      const d = new MapDock(host, areaId, workspace.contexts[areaId])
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
  const entry = bridge.contents.find((c) => c.id === cardId)
  const native = {
    ...entry,
    name: 'Карточка',
    create(ctx) {
      const key = ctx.areaId
      const node = entry.create({ ...ctx, instanceId: 'map-card-' + key })
      const api = bridge.handle(node)
      cards.set(key, api)
      const ctxSaved = workspace.cards[key]
      if (ctxSaved && !nextTarget) api.restoreState(ctxSaved)
      if (nextTarget && api.captureState().target !== nextTarget)
        api.updateContext({ ...api.captureState(), target: nextTarget, view: defaultView(nextTarget) })
      node.addEventListener('change', changed)
      node.addEventListener('click', changed)
      return node
    },
    dispose(node) {
      for (const [key, api] of cards)
        if (api === bridge.handle(node)) {
          workspace.cards[key] = api.captureState()
          cards.delete(key)
        }
      entry.dispose(node)
    },
  }
  const renderer = new DockRenderer(main, core, {
    contents: [content, native],
    theme: 'dark',
    showCollapse: true,
    onActive: (id) => (active = id),
    onError: toast,
    onSplit: (a) => a.content || typeId,
    canCommand: (op) => op !== 'newWindow',
    beforeRemove: (areas) => areas.every((a) => cards.get(a.id)?.canClose() !== false),
  })
  const canClose = () => [...cards.values()].every((api) => api.canClose())
  async function replace(data) {
    const incoming = unpack(data)
    layout(incoming.workspace.layout)
    await decodeFiles(incoming.files)
    if (!canClose()) throw Error('Сохраните черновик карточки')
    if (!confirm('Заменить проект? Предыдущая версия останется в резервной копии.')) return
    if (busy) throw Error('Дождитесь завершения записи')
    if (dirty && !(await flush())) return
    replacing = true
    try {
      revision = await save(db, pack(incoming.store, incoming.files, incoming.workspace), revision, true)
      source.clear()
      location.reload()
    } catch (e) {
      replacing = false
      throw e
    }
  }
  const brand = row(header, 'mw-brand')
  icon(brand, 'Compass', 25)
  el(brand, 'strong', '', 'GMS')
  el(brand, 'span', '', 'Карта')
  const back = button(header, 'Отменить действие', 'Undo2', () => store.undo())
  const forward = button(header, 'Повторить действие', 'Redo2', () => store.redo())
  const update = () => {
    back.disabled = !store.can('data')
    forward.disabled = !store.can('data', true)
  }
  update()
  el(header, 'i', 'mw-divide')
  button(header, 'Второй док карты', 'LayoutPanelLeft', () => split(typeId), 'Ещё карта')
  button(
    header,
    'Открыть карточку',
    'BookOpen',
    () => card(current()?.v.selection[0] || first()),
    'Карточка',
  )
  button(header, 'Вернуть раскладку', 'RotateCcw', () => exec({ type: 'undo' }))
  header.append(status)
  button(header, 'Записать проект', 'Save', () => {
    changed()
    return flush()
  })
  button(
    header,
    'Проект и файлы',
    'FileJson',
    () => document.querySelector('#files').showModal(),
    'Проект',
  )
  button(header, 'Скрыть кадр · Alt+H', 'EyeOff', () => source.clear(), 'Скрыть', 'mw-hide')
  const dialog = document.querySelector('#files')
  const bar = row(dialog, 'mw-panel-head')
  el(bar, 'h2', '', title)
  button(bar, 'Закрыть', 'X', () => dialog.close())
  action(dialog, 'Новый чистый проект', 'FilePlus2', () => replace(pack(project('Новая карта'))))
  action(dialog, 'Открыть учебный пример', 'Compass', () => {
    const { store, files } = example()
    return replace(pack(store, files))
  })
  action(dialog, 'Скачать проект JSON', 'Download', () => exportFile(capture()))
  file(dialog, 'Открыть проект JSON', async (f) => replace(JSON.parse(await f.text())), '.json')
  action(dialog, 'Скачать резервную копию', 'RotateCcw', async () => {
    const b = await load(db, 'backup')
    if (!b) throw Error('Резервная копия появится при замене проекта')
    exportFile(b.data)
  })
  action(dialog, 'Импорт изображения карты', 'Image', () => {
    dialog.close()
    current()?.section('maps')
  })
  el(
    dialog,
    'p',
    'mw-hint',
    'Проект хранится в этом профиле. Перед переносом скачайте JSON. Эфир и техническая история отмены не восстанавливаются.',
  )
  el(
    dialog,
    'p',
    'mw-hint',
    'Колесо меняет масштаб. Shift добавляет к выделению. Правая кнопка открывает свойства токена. Esc завершает инструмент. Alt + H скрывает кадр.',
  )
  const hide = viewer.querySelector('button')
  hide.onclick = () => source.clear()
  core.subscribe(changed)
  store.subscribe(null, () => {
    update()
    changed()
  })
  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.code === 'KeyH') {
      e.preventDefault()
      source.clear()
      return
    }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS' && !e.target.closest('.dock')) {
      e.preventDefault()
      document.activeElement?.blur()
      changed()
      flush()
      return
    }
    if (e.target.closest('input,textarea,select,[contenteditable],.dock,dialog')) return
    if (e.code === 'Escape') current()?.cancel()
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
      e.preventDefault()
      attempt(() => (e.shiftKey ? store.redo() : store.undo()))
    }
  })
  window.addEventListener('beforeunload', (e) => {
    if (!replacing && (!canClose() || dirty || busy)) {
      e.preventDefault()
      e.returnValue = true
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush()
  })
  window.addEventListener('pagehide', (e) => {
    source.clear()
    if (!e.persisted) renderer.destroy()
  })
  changed()
  if (typeof GMS_TEST !== 'undefined' && GMS_TEST)
    Object.assign(window, {
      probe: { core, store, source, maps, media, flush, capture, changed, db, save, load },
    })
}
async function run() {
  db = await database()
  const active = await load(db)
  revision = active?.revision ?? 0
  await mainHost(active ? unpack(active.data) : example())
}
run().catch(async (error) => {
  console.error(error)
  main.replaceChildren()
  const box = el(main, 'div', 'mw-recover')
  el(box, 'h2', '', 'Проект не открыт')
  el(box, 'p', '', 'Локальная запись сохранена. Проверьте доступ к хранилищу и формат проекта.')
  if (!db) return
  const old = await load(db),
    backup = await load(db, 'backup')
  if (old) action(box, 'Скачать исходную запись', 'Download', () => exportFile(old.data))
  if (backup)
    action(box, 'Восстановить резервную копию', 'RotateCcw', async () => {
      unpack(backup.data)
      if (confirm('Восстановить предыдущую запись?')) {
        await save(db, backup.data, revision, true)
        location.reload()
      }
    })
})
