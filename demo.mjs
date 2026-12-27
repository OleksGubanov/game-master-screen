import { version, about, installEntry, enableOffline } from './src/deployment.mjs'
import { Store, seed, contentRegistry, check, migrate, upgrade } from './core.mjs'
import { database } from './src/storage.mjs'
import { Dock } from './src/dock.mjs'
import { guardInline } from './src/interaction.mjs'
import { $, el, div, btn, select, menu, notice, theme, themes, attempt } from './src/ui.mjs'
const app = { historyButtons, tools: contentRegistry(), docks: [], lane: 'data', pending: 0 }
function historyButtons() {
  const store = app.store
  app.undo.disabled = !store.can(app.lane)
  app.redo.disabled = !store.can(app.lane, true)
  app.history.value = app.lane
}
function saveFile() {
  const a = el(null, 'a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(app.store.snapshot(), null, 2)], { type: 'application/json' }),
  )
  a.download = 'nexus-' + version + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
async function replaceProject(data) {
  document.body.inert = true
  try {
    await app.db.write(data, [])
    for (const d of app.docks) sessionStorage.removeItem(d.key)
    app.importing = true
    location.reload()
  } catch (error) {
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
    return replaceProject(check(seed()))
  }
}
function importFile() {
  const input = el(null, 'input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = () =>
    attempt(async () => {
      const parsed = JSON.parse(await input.files[0].text())
      const data = check(Array.isArray(parsed?.nodes) ? migrate(parsed) : upgrade(parsed))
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
  el(top, 'strong', 'brand', 'Nexus')
  div(top, 'muted version', version)
  const mobile = div(top, 'segment mobile')
  for (const [id, label] of [
    ['left', 'A'],
    ['right', 'B'],
  ])
    btn(mobile, label, () => {
      $('main').dataset.show = id
      app.active = app.docks.find((d) => d.id === id)
    })
  app.status = div(top, 'muted grow storage', 'Локальный проект')
  const history = div(top, 'line history')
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
        ['Справка и сборка', () => about(a)],
        installEntry(),
        ['Экспорт JSON', saveFile],
        ['Импорт JSON', importFile],
        [
          'Журнал в доке B',
          () => {
            const dock = app.docks[1]
            if (!guardInline(dock)) return
            dock.content = 'journal'
            dock.render()
            $('main').dataset.show = 'right'
          },
        ],
        ['Сбросить демоданные', () => attempt(resetDemo), 'danger'],
      ]),
    'project',
  )
  historyButtons()
}
async function start() {
  theme(document.documentElement, localStorage.getItem('nexus-theme') || 'dark')
  const db = (app.db = await database())
  const { data, journal, fresh } = await db.load()
  const store = (app.store = new Store(data, { journal }))
  if (fresh || data.foundation !== 26) await db.write(store.snapshot(), store.journal)
  topBar()
  enableOffline()
  const list = store.values('nodes')
  for (const [i, id] of ['left', 'right'].entries()) {
    const target = store.get('nodes', data.start?.[i]) ?? list[i] ?? list[0]
    const d = new Dock(id, store, target?.id, i ? 'viewer' : 'editor', app)
    app.docks.push(d)
  }
  app.active = app.docks[0]
  store.subscribe(null, (e) => {
    app.lane = e.lane
    historyButtons()
    for (const d of app.docks) if (d.content === 'journal') d.render()
    app.pending++
    app.status.textContent = 'Запись…'
    db.write({ projectId: store.projectId, start: data.start }, store.journal, e.changes)
      .catch(() => {
        app.failed = true
        notice('Ошибка записи. Экспортируйте JSON')
      })
      .finally(() => {
        app.pending--
        app.status.textContent = app.failed
          ? 'Ошибка записи'
          : app.pending
            ? 'Запись…'
            : 'Локальный проект'
      })
  })
  app.docks.forEach((d) => d.render())
  document.addEventListener('keydown', (e) => {
    const d = app.active
    if ((e.ctrlKey || e.metaKey) && !$('.popup')) {
      if (e.code === 'KeyS' && d.editing) {
        e.preventDefault()
        attempt(() => d.save())
      }
      if (e.code === 'KeyZ' && !e.target.closest('input,textarea,[contenteditable],.inline-form')) {
        e.preventDefault()
        attempt(() => {
          if (d.editing && (d.draft?.dirty || d.draft?.future.length)) d.travel(e.shiftKey)
          else if (e.shiftKey) store.redo(app.lane)
          else store.undo(app.lane)
        })
      }
    }
  })
  window.onbeforeunload = (e) => {
    if (
      !app.importing &&
      (app.pending || app.failed || app.docks.some((d) => d.draft?.dirty || d.inline?.draft.dirty))
    ) {
      e.preventDefault()
      e.returnValue = true
    }
  }
}
start().catch((e) => {
  console.error(e)
  div($('main'), 'empty', 'Не удалось открыть проект. ' + e.message)
})
