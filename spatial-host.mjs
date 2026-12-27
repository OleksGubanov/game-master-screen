import { DockCore, DockRenderer, single, styles } from './spatial-sdk.mjs'
import { spatialContents } from './src/workspace.mjs'
import { btn, el, menu, notice, select } from './src/ui.mjs'
import { sampleAssets } from './demo-host.mjs'

const layouts = {
  pair: 'Две карточки',
  single: 'Один док',
  stack: 'Библиотека и теги',
  organize: 'Каталоги рядом',
  narrow: 'Узкая колонка',
}
const type = (name) => 'gms.cards.' + name

function initialLayout(mode) {
  const layout = single(1280, 800, 'first')
  layout.areas[0].content = type(mode === 'organize' ? 'library' : 'workspace')
  const core = new DockCore(layout)
  function split(id, newId, side, content, at) {
    const result = core.execute({ type: 'split', id, newId, side, at, content: type(content) })
    if (!result.ok) throw Error(result.reason)
  }
  if (mode === 'organize') split('first', 'tags', 'right', 'classification', 630)
  if (mode === 'pair') split('first', 'second', 'right', 'workspace')
  if (mode === 'narrow') split('first', 'second', 'right', 'workspace', 942)
  if (mode === 'stack') {
    split('first', 'library', 'right', 'library', 792)
    split('library', 'tags', 'bottom', 'classification')
  }
  return core.layout
}

// Only the SDK owns geometry and its undo stack. Area/type survives a load,
// whereas a renderer instanceId is unique only for the lifetime of one slot.
export function spatialHost(app, top, main) {
  el(document.head, 'style', '', styles)
  main.className = 'spatial-host'
  const { store } = app
  const vessel = store.get('nodes', 'demo-vessel')
  const requested = new URLSearchParams(location.search).get('layout')
  const choices = Object.entries(layouts)
  if (vessel) choices.splice(1, 0, ['vessel', 'Судно · три ресурса'])
  app.assets = sampleAssets(store)
  const key = 'cards:spatial:' + store.projectId
  const saved = JSON.parse(app.preferences.getItem(key) || 'null') ?? { layouts: {} }
  let core, renderer, unsubscribe
  const save = (app.persist = () => {
    if (!core) return
    saved.layouts[saved.mode] = core.serialize()
    try {
      app.preferences.setItem(key, JSON.stringify(saved))
    } catch {
      notice('Не удалось записать раскладку')
    }
  })
  if (choices.some(([key]) => key === requested)) saved.mode = requested
  const selector = select(top, choices, saved.mode ?? 'pair', show, 'Раскладка SpatialDock')
  selector.className = 'scenario'
  function run(command) {
    const result = renderer.run(command)
    if (!result.ok) notice(result.reason)
  }
  btn(
    top,
    '＋ Док',
    (_, a) =>
      menu(a, [
        ...[
          ['workspace', 'Карточки'],
          ['library', 'Библиотека карточек'],
          ['classification', 'Классификация'],
        ].map(([kind, name]) => [
          name,
          () =>
            run({
              type: 'split',
              id: activeArea(),
              newId: crypto.randomUUID(),
              side: 'right',
              content: type(kind),
            }),
        ]),
        ['Управление раскладкой'],
        [
          'Закрыть активный док',
          () => run({ type: 'close', id: activeArea(), replacement: crypto.randomUUID() }),
        ],
        ['Вернуть исходный вид', () => show(saved.mode, true)],
      ]),
    'add-dock',
  )
  btn(top, '↶', () => run({ type: 'undo' }), 'square', 'Отменить изменение раскладки')
  btn(top, '↷', () => run({ type: 'redo' }), 'square', 'Повторить изменение раскладки')
  const activeArea = () =>
    core.layout.areas.find((x) => x.id === app.active?.areaId)?.id ?? core.layout.areas[0].id
  app.activate = (d) => {
    app.active = d
  }
  app.resetLayouts = () => app.preferences.removeItem(key)
  function show(mode, reset = false) {
    if (
      app.docks.some(
        (d) =>
          d.storageError || d.inline?.draft.dirty || d.root.querySelector('[data-unsaved=true]'),
      )
    ) {
      selector.value = saved.mode
      return notice('Завершите ввод перед сменой раскладки')
    }
    if (renderer && requested && location.protocol !== 'file:') {
      const url = new URL(location.href)
      url.searchParams.delete('layout')
      history.replaceState(null, '', url)
    }
    if (renderer) {
      save()
      unsubscribe()
      renderer.destroy()
      app.active = undefined
    }
    saved.mode = mode
    app.workspace = 'spatial/' + mode
    core = new DockCore(initialLayout(mode === 'vessel' ? 'pair' : mode))
    if (!reset && saved.layouts[mode] && !core.load(saved.layouts[mode]).ok)
      notice('Не удалось восстановить геометрию. Загружена исходная раскладка')
    const { contents } = spatialContents({
      store,
      host: app,
      initial({ areaId, typeId }) {
        const target =
          mode === 'vessel'
            ? vessel
            : (store.get('nodes', app.start?.[0]) ?? store.values('nodes')[0])
        const example = target?.views.find(
          (v) => v.shared === (mode === 'vessel' ? 'ship-parts' : 'battle'),
        )
        return {
          ...(mode === 'organize' &&
            typeId === type('classification') && { graphScope: 'project' }),
          dockId: 'sd-' + areaId + '-' + typeId.split('.').at(-1),
          target: target?.id,
          view: example?.id ?? target?.views[0]?.id,
          ...(typeId === type('workspace') && {
            mode: areaId === 'first' ? 'editor' : 'viewer',
          }),
        }
      },
    })
    renderer = new DockRenderer(main, core, {
      contents,
      theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
      onError: (reason) => notice(String(reason)),
      beforeRemove(removed) {
        const blocked = app.docks.some(
          (d) => removed.some((area) => d.areaId === area.id) && d.hasDraft,
        )
        if (blocked) notice('Сохраните или отмените черновики перед закрытием')
        return !blocked
      },
    })
    app.active = app.docks[0]
    unsubscribe = core.subscribe(save)
    save()
  }
  show(choices.some(([key]) => key === saved.mode) ? saved.mode : 'pair')
  return {
    get core() {
      return core
    },
    get renderer() {
      return renderer
    },
  }
}
