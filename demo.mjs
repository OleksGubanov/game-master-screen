import { labSeed } from './demo-data.mjs'
import { version, about, installEntry, enableOffline } from './src/deployment.mjs'
import { Store, contentRegistry, check, migrate } from './core.mjs'
import { database } from './src/storage.mjs'
import { tagEditor } from './src/tag-editor.mjs'
import { blockLibrary, viewLibrary, assignView } from './src/catalog.mjs'
import { chooseTemplate } from './src/composer.mjs'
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
function saveFile(data = app.store.snapshot()) {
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
    await app.db.backup(app.store.snapshot(), app.store.journal)
    await app.db.write(new Store(data).snapshot(), [])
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
        await replaceProject(store.snapshot())
      }
    })
  input.click()
}
function workspace(first, second, separate = false) {
  const ids = [first, second]
  const targets = ids.map((id) =>
    app.store.values('nodes').find((n) => n.views.some((v) => v.shared === id)),
  )
  if (!targets.every(Boolean))
    return notice(
      'Демопримеры доступны в новом проекте. Выберите «Среда» → «Демо в отдельном проекте».',
    )
  if (app.docks.some((d) => d.draft?.dirty || d.inline?.draft.dirty))
    return notice('Сначала сохраните черновики')
  for (const [i, d] of app.docks.entries()) {
    d.follow = false
    d.pinned = false
    d.shared = ids[i]
    d.scale = 1
    d.design = false
    d.preview = false
    d.open(targets[separate ? i : 0].id, null, 'viewer')
  }
  app.docks[1].follow = !separate
  app.docks[1].render()
  app.active = app.docks[0]
  $('main').dataset.show = 'left'
}
function topBar() {
  const top = $('#top')
  div(top, 'logo', '◈')
  el(top, 'strong', 'brand', 'Карточки объектов')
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
  btn(top, 'Среда', (_, a) =>
    menu(a, [
      ['Персонажи', () => workspace('battle', 'compact')],
      ['Предметы', () => workspace('goods', 'stats')],
      [
        location.search.includes('lab') ? 'К моему проекту' : 'Демо в отдельном проекте',
        () => (location.search = location.search.includes('lab') ? '' : '?lab'),
      ],
      ['Классификация', () => tagEditor(app.store, a, 'Дерево')],
      ['Экспорт карточек', () => workspace('file', 'goods', true)],
    ]),
  )
  btn(top, 'Библиотеки', (_, a) =>
    menu(a, [
      ['Объекты', () => app.active.pick(a)],
      ['Блоки', () => blockLibrary(app.active, a)],
      [
        'Виды карточек',
        () => {
          const d = app.active
          if (d.model) viewLibrary(d, a, d.model, (t) => assignView(d, d.model, t), true)
        },
      ],
      [
        'Шаблоны объектов',
        () => chooseTemplate(app.active, a, 'node', (t) => app.active.create(a, '', '', t)),
      ],
      ['Теги', () => tagEditor(app.store, a)],
      ['Наборы тегов', () => tagEditor(app.store, a, 'Наборы')],
    ]),
  )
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
              saveFile(backup.data)
            }),
        ],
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
  const lab = new URLSearchParams(location.search).has('lab')
  const db = (app.db = await database(lab))
  const { data, journal, fresh } = await db.load(labSeed)
  if (!fresh && !data.cards) await db.backup(data, journal)
  const store = (app.store = new Store(data, { journal }))
  if (fresh || !data.cards) await db.write(store.snapshot(), store.journal)
  topBar()
  if (lab) document.querySelector('.brand').textContent = 'Карточки · Демо'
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
    for (const d of app.docks)
      if (
        d.content === 'journal' ||
        (e.changes.some((x) => ['templates', 'tags', 'packs'].includes(x.table)) &&
          !d.draft?.dirty &&
          !d.inline)
      )
        d.render()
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
  const error = div($('main'), 'empty', 'Не удалось открыть проект. ' + e.message)
  if (app.db)
    btn(error, 'Скачать исходные данные', () =>
      attempt(async () => saveFile((await app.db.load()).data)),
    )
})
