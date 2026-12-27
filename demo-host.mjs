import {
  registerObjectCards,
  createWorkspaceDock,
  localImages,
  preferences,
} from './src/workspace.mjs'
import { div, btn, el, menu, notice, select, ask, attempt } from './src/ui.mjs'
import { nameOf } from './core.mjs'

const scenarios = {
  prepare: ['Подготовка объектов', ['editor', 'viewer']],
  session: ['Игровая сессия', ['viewer:battle', 'viewer:compact', 'journal:battle']],
  design: ['Конструирование визуализаций', ['views', 'design:battle', 'viewer:battle']],
  export: ['Экспорт', ['viewer:file', 'exporter:file', 'presets']],
  tags: ['Классификация', ['Граф', 'Дерево', 'editor:battle']],
  images: ['Работа с изображениями', ['editor:token', 'viewer:token']],
  api: ['Контракты интеграции', ['viewer:battle', 'journal:battle', 'definitions']],
  free: ['Свободная песочница', ['viewer']],
  compact: ['Один встроенный док', ['viewer:battle']],
  heroes: ['Персонажи', ['viewer:battle', 'viewer:compact']],
  items: ['Предметы', ['viewer:goods', 'viewer:stats']],
}
const typeOf = (mode) =>
  ['views', 'templates', 'definitions', 'presets'].includes(mode)
    ? 'library'
    : ['Граф', 'Дерево', 'Список', 'Наборы'].includes(mode)
      ? 'classification'
      : 'workspace'
export function sampleAssets(store) {
  const images = new Map()
  for (const node of store.values('nodes'))
    for (const b of node.blocks)
      for (const pic of b.images ?? [])
        images.set(pic.id, {
          id: pic.id,
          name: nameOf(node) + ' · ' + pic.name,
          thumbnail: pic.image,
        })
  return {
    ...localImages,
    list: () => [...images.values()],
    select: (id) => images.get(id)?.thumbnail,
  }
}
// A single resizable row or column is enough for the demo. External window
// management, arbitrary splits and geometry stay with the production host.
export function demoHost(app, top, main, start) {
  const registry = new Map(),
    instances = new Map()
  const store = app.store
  const key = 'cards:demo-layout:' + store.projectId
  let saved = {}
  try {
    saved = JSON.parse(app.preferences.getItem(key)) ?? {}
  } catch {}
  saved.scenes ??= {}
  saved.layouts ??= []
  const getState = () => ({
    axis,
    side,
    active: app.active?.id,
    tracks: app.docks.map((d) => ({
      id: d.id,
      type: d.type,
      weight: d.weight,
      ctx: instances.get(d.id).api.captureState(),
    })),
  })
  let scene = Object.hasOwn(scenarios, saved.current) ? saved.current : 'prepare',
    axis,
    side,
    loading
  const persist = (app.persist = () => {
    if (loading || !app.docks.length) return
    saved.current = scene
    saved.scenes[scene] = getState()
    try {
      app.preferences.setItem(key, JSON.stringify(saved))
    } catch {
      notice('Не удалось сохранить раскладку')
    }
  })
  app.assets = sampleAssets(store)
  app.output = preferences(app.preferences, store.projectId)
  registerObjectCards(
    {
      registerDockType(type) {
        registry.set(type.typeId, type)
        return { dispose: () => registry.delete(type.typeId) }
      },
    },
    (tool, scope) => {
      const dock = createWorkspaceDock(tool, scope)
      scope.dock = dock
      return dock
    },
  )
  function add(
    { id = crypto.randomUUID(), mode = 'viewer', shared, type = typeOf(mode), weight = 1, ctx },
    i,
    restoreLayout = false,
  ) {
    const meta = registry.get('gms.cards.' + type)
    const target =
      (shared
        ? store.values('nodes').find((n) => n.views.some((v) => v.shared === shared))
        : store.get('nodes', start?.[i])) ?? store.values('nodes')[0]
    const ac = new AbortController()
    const scope = {
      id,
      container: main,
      store,
      host: app,
      surface: 'gm',
      signal: ac.signal,
      target: target?.id,
      mode,
      shared,
      view: !shared && scene === 'prepare' && i !== undefined ? target?.views[0]?.id : undefined,
    }
    const api = meta.factory(scope)
    const d = scope.dock
    d.weight = weight
    d.title = meta.title
    instances.set(id, { api, ac })
    app.docks.push(d)
    d.root.dataset.type = type
    if (ctx && (restoreLayout || !d.restored || type !== 'workspace') && !d.hasDraft)
      api.restoreState(ctx)
    if (
      !ctx &&
      !d.restored &&
      i > 0 &&
      ['session', 'items', 'heroes', 'api'].includes(scene) &&
      type === 'workspace'
    ) {
      d.follow = true
      d.followId = app.docks.find((x) => x.type === 'workspace').id
    }
    return d
  }
  function remove(d) {
    const { ac, api } = instances.get(d.id)
    api.dispose()
    ac.abort()
    instances.delete(d.id)
    app.docks.splice(app.docks.indexOf(d), 1)
  }
  function mountNew(meta) {
    loading = true
    const kind = meta.typeId.split('.').at(-1)
    const d = add({ type: kind, mode: meta.initialMode })
    instances.get(d.id).api.mount()
    app.active = d
    loading = false
    arrange()
  }
  function activate(d) {
    if (loading || !d || (app.active === d && d.root.dataset.active === 'true')) return
    app.active = d
    for (const x of app.docks) x.root.dataset.active = String(x === d)
    active.value = d.id
    persist()
  }
  app.activate = activate
  function resizeSeparator(left, right, split) {
    const bar = el(main, 'div', 'split-grip')
    bar.role = 'separator'
    bar.tabIndex = 0
    bar.ariaLabel = 'Изменить размер'
    bar.setAttribute('aria-orientation', axis === 'row' ? 'vertical' : 'horizontal')
    bar.title = 'Потяните границу или используйте стрелки'
    const horizontal = axis === 'row'
    const extent = (d) => (horizontal ? d.root.clientWidth : d.root.clientHeight)
    const position = (e) => (horizontal ? e.clientX : e.clientY)
    const min = horizontal ? 180 : 200
    function move(delta) {
      if (split) side = Math.max(180, Math.min(main.clientWidth - 24, side - delta))
      else {
        const total = extent(left) + extent(right)
        const sum = left.weight + right.weight
        left.weight = (sum * Math.min(total - min, Math.max(min, extent(left) + delta))) / total
        right.weight = sum - left.weight
      }
      geometry()
    }
    let last
    bar.onpointerdown = (e) => {
      bar.setPointerCapture(e.pointerId)
      last = position(e)
    }
    bar.onpointermove = (e) => {
      if (bar.hasPointerCapture(e.pointerId)) {
        move(position(e) - last)
        last = position(e)
      }
    }
    bar.onlostpointercapture = persist
    bar.onkeydown = (e) => {
      const keys = horizontal ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
      if (keys.includes(e.key)) {
        e.preventDefault()
        move(e.key === keys[0] ? -18 : 18)
        persist()
      }
    }
    return bar
  }
  function geometry() {
    const mobile = main.clientWidth < 600 && app.docks.length > 1
    main.classList.toggle('one-at-time', mobile)
    main.classList.add('cards-host')
    main.dataset.axis = axis
    const column = axis === 'column'
    const parts = app.docks
      .map((d) => 'minmax(' + (column ? 200 : 180) + 'px,' + d.weight + 'fr)')
      .join(' 9px ')
    const solo = scene === 'compact' && app.docks.length === 1 && axis === 'row'
    main.classList.toggle('solo', solo)
    main.style.gridTemplateColumns =
      mobile || column
        ? 'minmax(0,1fr)'
        : solo
          ? 'minmax(0,1fr) 9px min(' + side + 'px,calc(100% - 10px))'
          : parts
    main.style.gridTemplateRows = mobile || !column ? 'minmax(0,1fr)' : parts
  }
  function arrange() {
    main.querySelectorAll('.split-grip,.foreign').forEach((x) => x.remove())
    active.replaceChildren()
    if (scene === 'compact' && app.docks.length === 1 && axis === 'row') {
      const region = div(main, 'foreign')
      div(region, 'muted', 'Приложение хоста')
      main.prepend(region)
      region.after(resizeSeparator(null, null, true))
    }
    for (const [i, d] of app.docks.entries()) {
      d.caption = i + 1 + ' · ' + d.title
      el(active, 'option', '', d.caption).value = d.id
      if (i) d.root.before(resizeSeparator(app.docks[i - 1], d, false))
      d.root.dataset.active = String(d === app.active)
      if (d.type === 'library') d.refreshRecipients?.()
    }
    active.value = app.active.id
    geometry()
    persist()
  }
  function show(next, layout = saved.scenes[next], restoreLayout = false) {
    if (app.docks.some((d) => d.inline?.draft.dirty || d.root.querySelector('[data-unsaved=true]')))
      return notice('Завершите открытую форму или отмените её перед сменой сценария')
    if (
      restoreLayout &&
      app.docks.some((d) => d.hasDraft && !layout.tracks.some((t) => t.id === d.id)) &&
      next === scene
    )
      return notice('Сохраните черновики закрываемых доков')
    if (app.docks.some((d) => d.hasDraft && d.storageError))
      return notice('Сохраните черновик в проекте перед сменой раскладки')
    persist()
    loading = true
    for (const d of [...app.docks]) remove(d)
    main.replaceChildren()
    scene = next
    app.workspace = scene === 'prepare' ? 'demo' : 'demo/' + scene
    axis = layout?.axis ?? 'row'
    side = layout?.side ?? 310
    scenario.textContent = scenarios[scene][0] + ' ▾'
    scenario.title = 'Сценарий · ' + scenarios[scene][0]
    const tracks =
      layout?.tracks ??
      scenarios[scene][1].map((value, i) => {
        const [mode, shared] = value.split(':')
        return {
          id: ['left', 'right'][i] ?? 'panel-' + i,
          mode,
          shared,
          weight: typeOf(mode) === 'library' ? 0.66 : 1,
        }
      })
    for (const [i, track] of tracks.entries()) add(track, i, restoreLayout)
    for (const d of app.docks) instances.get(d.id).api.mount()
    app.active = app.docks.find((d) => d.id === layout?.active) ?? app.docks[0]
    loading = false
    arrange()
  }
  const scenario = btn(
    top,
    '',
    (_, a) =>
      menu(
        a,
        Object.entries(scenarios).map(([k, [title]]) => [title, () => show(k)]),
      ),
    'scenario',
    'Сценарий',
  )
  const active = select(
    top,
    [],
    '',
    (id) => {
      const d = app.docks.find((x) => x.id === id)
      activate(d)
      d.root.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    },
    'Активный док',
  )
  active.className = 'active-dock'
  btn(
    top,
    '＋ Док',
    (_, a) =>
      menu(
        a,
        [...registry.values()].map((meta) => [meta.title, () => mountNew(meta)]),
      ),
    'add-dock',
  )
  btn(top, 'Раскладка', (_, a) => {
    const current = app.active,
      api = instances.get(current.id).api
    menu(a, [
      [
        'Расположить рядом',
        () => {
          axis = 'row'
          arrange()
        },
      ],
      [
        'Расположить друг под другом',
        () => {
          axis = 'column'
          arrange()
        },
      ],
      [
        'Выровнять размеры',
        () => {
          for (const d of app.docks) d.weight = 1
          side = 310
          arrange()
        },
      ],
      [
        'Сохранить раскладку…',
        () =>
          ask(a, 'Название раскладки', '', (name) => {
            saved.layouts.push({ name, scene, state: getState() })
            persist()
          }),
      ],
      ...saved.layouts.map((x) => ['Восстановить · ' + x.name, () => show(x.scene, x.state, true)]),
      [
        'Состояние · ' + current.caption,
        () =>
          notice(
            'Тип ' +
              current.title +
              ' · ' +
              current.mode +
              ' · ' +
              (api.canClose() ? 'можно закрыть' : 'есть черновик'),
          ),
      ],
      ...(current.type === 'workspace'
        ? current.peers.map((x) => [
            'Передать объект → ' + x.caption,
            () => {
              const dest = instances.get(x.id).api
              if (
                !dest.updateContext({
                  kind: 'node',
                  workspace: x.workspace,
                  projectId: store.projectId,
                  dock: x.id,
                  target: current.target,
                })
              )
                notice('Приёмник закреплён, недоступен или есть черновик')
            },
          ])
        : []),
      app.docks.length > 1 && [
        'Закрыть · ' + current.caption,
        () => {
          if (!api.canClose()) return notice('Сохраните или отмените черновики перед закрытием')
          for (const d of app.docks) if (d.followId === current.id) d.followFrom(null)
          remove(current)
          app.active = app.docks[0]
          arrange()
        },
        'danger',
      ],
    ])
  })
  app.resetLayouts = () => {
    for (const layout of Object.values(saved.scenes))
      for (const t of layout.tracks) {
        if (!t.ctx) continue
        const prefix =
          'nexus-' +
          store.projectId +
          '-' +
          (t.ctx.workspace === 'demo' ? '' : encodeURIComponent(t.ctx.workspace) + '/') +
          t.id
        app.preferences.removeItem(prefix + '-draft')
        app.preferences.removeItem(prefix + '-pending')
        app.preferences.removeItem(prefix)
      }
    app.preferences.removeItem(key)
  }
  show(scene)
  new ResizeObserver(geometry).observe(main)
}
