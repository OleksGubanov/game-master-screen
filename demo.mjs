const isLab = () =>
  new URLSearchParams(location.search).has('lab') ||
  (location.protocol === 'file:' && !location.search)
import { labSeed } from './demo-data.mjs'
import { version, about, installEntry, enableOffline } from './src/deployment.mjs'
import { Store, contentRegistry, check, migrate, projectFile, workbench } from './core.mjs'
import { database } from './src/storage.mjs'
import { spatialHost } from './spatial-host.mjs'
import { demoHost } from './demo-host.mjs'
import { $, el, div, btn, select, menu, notice, theme, themes, attempt } from './src/ui.mjs'
const app = {
  fullscreen: (d) =>
    document.fullscreenElement ? document.exitFullscreen() : d.root.requestFullscreen(),
  historyButtons,
  tools: contentRegistry(),
  docks: [],
  lane: 'data',
  pending: 0,
}
function historyButtons() {
  const store = app.store
  app.undo.disabled = !store.can(app.lane)
  app.redo.disabled = !store.can(app.lane, true)
  app.history.value = app.lane
}
function saveFile(data = projectFile(app.store, app.preferences)) {
  const a = el(null, 'a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  a.download = 'nexus-' + version + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
async function replaceProject(data) {
  document.body.inert = true
  try {
    const next = new Store(data)
    const cache = workbench(next.projectId, data.cardsContext)
    await app.db.backup(projectFile(app.store, app.preferences), app.store.journal)
    app.importing = true
    await app.db.write(projectFile(next, cache), next.journal)
    location.reload()
  } catch (error) {
    app.importing = false
    document.body.inert = false
    throw error
  }
}
function resetDemo() {
  if (
    confirm(
      'Заменить текущий проект, журнал и черновики исходными героями D&D и «Верескового мёда»? Это действие нельзя отменить. Для резервной копии выберите «Экспорт JSON».',
    )
  ) {
    return replaceProject(check(labSeed()))
  }
}
function importFile() {
  const input = el(null, 'input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = () =>
    attempt(async () => {
      const parsed = JSON.parse(await input.files[0].text())
      const data = Array.isArray(parsed?.nodes) ? migrate(parsed) : parsed
      const store = new Store(data)
      if (confirm('Заменить проект и черновики? Узлов в файле — ' + store.values('nodes').length)) {
        await replaceProject(data)
      }
    })
  input.click()
}
function topBar() {
  const top = $('#top')
  div(top, 'logo', '◈')
  el(top, 'strong', 'brand', 'Карточки объектов')
  div(top, 'muted version', version)
  app.status = div(top, 'muted grow storage', 'Локальный проект')
  const params = new URLSearchParams(location.search)
  const spatial = params.has('dock') || (location.protocol === 'file:' && !location.search)
  if (spatial) spatialHost(app, top, $('main'))
  else demoHost(app, top, $('main'), app.start)
  btn(
    top,
    spatial ? 'Сценарии' : 'SpatialDock',
    () => {
      const next = new URLSearchParams(isLab() ? 'lab' : 'project')
      if (!spatial) next.set('dock', '1')
      location.search = next
    },
    'small',
  )
  const history = div(top, 'line history')
  el(history, 'small', '', 'Отмена')
  app.history = select(
    history,
    [
      ['data', 'Данные'],
      ['layout', 'Виды'],
    ],
    app.lane,
    (x) => {
      app.lane = x
      historyButtons()
    },
    'История',
  )
  app.undo = btn(history, '↶', () => app.store.undo(app.lane), 'square', 'Отменить команду')
  app.redo = btn(history, '↷', () => app.store.redo(app.lane), 'square', 'Повторить команду')
  let prior
  const themeButton = btn(
    top,
    '◐',
    (_, a) =>
      menu(
        a,
        themes.map(([id, label]) => [
          label,
          () => {
            localStorage.setItem('nexus-theme', id)
            theme(document.documentElement, id)
            if (prior?.isConnected) prior.focus({ preventScroll: true })
            prior = null
          },
        ]),
      ),
    'square',
    'Тема',
  )
  themeButton.addEventListener('pointerdown', () => {
    prior = document.activeElement
  })
  btn(
    top,
    'Проект ···',
    (_, a) =>
      menu(a, [
        [
          'Отчёт о переносе',
          () => {
            const warnings = [
              ...app.store.migrationNotes,
              ...app.store.values('nodes').flatMap((n) => n.migrationNotes ?? []),
            ]
            notice(warnings.join(' · ') || 'Проект открыт без конфликтов')
          },
        ],
        ['Справка и сборка', () => about(a)],
        installEntry(),
        ['Экспорт JSON', () => saveFile()],
        ['Импорт JSON', importFile],
        [
          'До миграции или замены…',
          () =>
            attempt(async () => {
              const backup = await app.db.previous()
              if (!backup) return notice('Нет предыдущей версии')
              saveFile({ ...backup.data, journal: backup.journal })
            }),
        ],
        [
          isLab() ? 'К моему проекту' : 'Демо в отдельном проекте',
          () => (location.search = isLab() ? '?project' : '?lab'),
        ],
        ['Сбросить демоданные', () => attempt(resetDemo), 'danger'],
      ]),
    'project',
  )
  historyButtons()
}
async function start() {
  theme(document.documentElement, localStorage.getItem('nexus-theme') || 'dark')
  const lab = isLab()
  const db = (app.db = await database(lab))
  const { data, journal, fresh } = await db.load(labSeed)
  if (!fresh && data.cards !== 2) await db.backup(data, journal)
  const store = (app.store = new Store(data, { journal }))
  const cache = (app.preferences = workbench(store.projectId, data.cardsContext, (context) => {
    if (!app.importing) track('context', () => db.writeContext(context))
  }))
  if (!data.cardsContext && !fresh) cache.migrate(localStorage, sessionStorage)
  if (fresh || data.cards !== 2 || !data.cardsContext)
    await db.write(projectFile(store, cache), store.journal)
  store.preferences = cache
  const failures = new Set()
  let writing = 0
  function track(kind, write) {
    if (kind === 'world') writing++
    app.pending++
    app.status.textContent = 'Запись…'
    let promise
    try {
      promise = write()
    } catch (error) {
      promise = Promise.reject(error)
    }
    promise
      .then(
        () => failures.delete(kind),
        () => {
          failures.add(kind)
          notice('Ошибка записи. Экспортируйте JSON')
        },
      )
      .finally(() => {
        if (kind === 'world') writing--
        app.failed = !!failures.size
        app.pending--
        app.status.textContent = app.failed
          ? 'Ошибка записи'
          : app.pending
            ? 'Запись…'
            : 'Локальный проект'
      })
  }
  app.start = data.start
  topBar()
  if (lab) document.querySelector('.brand').textContent = 'Карточки · Демо'
  enableOffline(
    () =>
      !app.pending &&
      !app.failed &&
      !app.importing &&
      !app.docks.some((d) => d.hasDraft || d.inline) &&
      !document.querySelector('.popup'),
  )
  store.subscribe(null, (e) => {
    historyButtons()
    for (const d of app.docks)
      if (
        d.type === 'workspace' &&
        e.changes.some((x) => ['templates', 'tags', 'packs'].includes(x.table)) &&
        !d.draft?.dirty &&
        !d.inline &&
        !d.root.contains(document.activeElement)
      )
        d.render()
    // A failed delta must be repaired by a complete confirmed snapshot.
    const retry = writing > 0 || failures.has('world')
    track('world', () =>
      retry
        ? db.write(projectFile(store, cache), store.journal)
        : db.write({ projectId: store.projectId, start: data.start }, store.journal, e.changes),
    )
  })

  document.addEventListener('keydown', (e) => {
    const d = app.active
    if (
      !e.defaultPrevented &&
      !e.target.closest('.embedded') &&
      (e.ctrlKey || e.metaKey) &&
      !$('.popup')
    ) {
      if (e.code === 'KeyS' && d?.editing) {
        e.preventDefault()
        attempt(() => d.save())
      }
      if (e.code === 'KeyZ' && !e.target.closest('input,textarea,[contenteditable],.inline-form')) {
        e.preventDefault()
        attempt(() => {
          if (d?.editing && (d.draft?.dirty || d.draft?.future.length)) d.travel(e.shiftKey)
          else if (e.shiftKey) store.redo(app.lane)
          else store.undo(app.lane)
        })
      }
    }
  })
  window.onbeforeunload = (e) => {
    if (!app.importing && (app.pending || app.failed || app.docks.some((d) => d.hasDraft))) {
      e.preventDefault()
      e.returnValue = true
    }
  }
}
start().catch((e) => {
  console.error(e)
  const error = div($('main'), 'empty', 'Не удалось открыть проект. ' + e.message)
  if (app.db)
    btn(error, 'Скачать исходные данные', () =>
      attempt(async () => saveFile((await app.db.load()).data)),
    )
})
