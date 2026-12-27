import { version, about, installEntry, enableOffline } from './src/deployment.mjs'
import {
  Store,
  seed,
  contextAdapter,
  contentRegistry,
  ensure,
  restore,
  node,
  nameOf,
  instantiate,
  check,
  migrate,
  byKey,
  identity,
  fork,
  references,
} from './core.mjs'
import { Draft } from './src/draft.mjs'
import { database } from './src/storage.mjs'
import { pickNode, pickItem } from './src/picker.mjs'
import { compose, chooseTemplate } from './src/composer.mjs'
import { $, el, div, input, btn, select, form, menu, notice, theme, themes, attempt } from './src/ui.mjs'
const app = { tools: contentRegistry(), docks: [], lane: 'data', pending: 0 }
const labels = {
  health: 'Здоровье',
  undo: 'Отмена',
  redo: 'Повтор',
  'node.save': 'Изменение узла',
  'view.save': 'Композиция',
  'category.create': 'Новая категория',
  'node.create': 'Новый узел',
  'template.create': 'Шаблон',
  'term.create': 'Словарь',
}
export class Dock {
  selection = new Set()
  allowed = () => true
  design = false
  preview = false
  scroll = new Map()
  unsub = []
  constructor(id, store, target, content) {
    this.id = id
    this.store = store
    this.key = 'nexus-' + store.projectId + '-' + id
    this.app = app
    this.target = target
    this.content = content
    this.adapter = contextAdapter(this)
    try {
      const saved = restore(store, id, JSON.parse(localStorage.getItem(this.key)), this.allowed)
      if (saved) Object.assign(this, saved)
      const recovered = JSON.parse(sessionStorage.getItem(this.key))
      if (recovered?.base?.id === this.target) this.draft = new Draft(null, recovered)
    } catch {}
    this.root = el($('main'), 'section', 'dock')
    this.root.id = id
    this.root.onpointerdown = () => (app.active = this)
    this.root.addEventListener('focusin', () => (app.active = this))
    this.header = div(this.root, 'dockhead')
    this.body = div(this.root, 'body')
    this.footer = div(this.root, 'actions line')
  }
  get other() {
    return app.docks.find((x) => x !== this)
  }
  get editing() {
    return this.content === 'editor'
  }
  get model() {
    return app.tools.get(this.content)?.read(this)
  }
  domains() {
    return [
      ...this.store.values('domains'),
      ...(this.draft?.state.extra ?? []).filter(([t]) => t === 'domains').map(([, x]) => x),
    ]
  }
  open(id, view, content = this.content) {
    ensure(this.store.resolve(id, this.allowed), 'Узел недоступен')
    if (id !== this.target) {
      if (this.draft?.dirty && !confirm('Перейти к другому узлу и отбросить несохранённый черновик?'))
        return
      this.draft = null
      this.blockId = null
      this.scroll.clear()
      this.preview = false
      this.selection.clear()
      this.target = id
      this.view = null
    }
    if (view) this.view = view
    this.content = content
    this.render()
    $('main').dataset.show = this.id
  }
  configure(b, view) {
    this.blockId = b.id
    this.blockView = view ?? b.views[0].id
    this.design = true
    this.preview = false
    this.selection.clear()
    this.render()
  }
  chooseView(obj, id) {
    if (obj.blocks) this.view = id
    else this.blockView = id
    this.selection.clear()
  }
  toggle(id) {
    if (this.selection.has(id)) this.selection.delete(id)
    else this.selection.add(id)
    for (const x of this.root.querySelectorAll('[data-slot]'))
      x.classList.toggle('chosen', this.selection.has(x.dataset.slot))
  }
  edit(fn, lane = 'data', key) {
    ensure(this.editing && this.draft, 'Откройте редактор')
    try {
      this.draft.change(lane, fn, key)
    } catch (e) {
      this.render()
      throw e
    }
    if (key) {
      // Update mirrors without replacing the active input or its native selection.
      if (key.dataset.field) {
        for (const mirror of this.body.querySelectorAll('[data-field]')) {
          if (mirror === key || mirror.dataset.field !== key.dataset.field) continue
          if (key.type === 'checkbox') mirror.checked = key.checked
          else mirror.value = key.value
        }
        for (const row of this.body.querySelectorAll('[data-health]')) {
          const block = this.model.blocks.find((b) => b.id === row.dataset.health)
          if (!block.fields.some((f) => f.id === key.dataset.field)) continue
          const [hp, max, temp] = ['hp', 'max', 'temp'].map((k) => byKey(block, k).value)
          row.querySelector('strong').textContent = hp + ' / ' + max + (temp ? ' + ' + temp : '')
          const meter = row.querySelector('progress')
          if (meter && Number.isFinite(hp) && max > 0) {
            meter.max = max
            meter.value = hp
          }
        }
      }
      this.status()
    } else this.render()
  }
  layout(fn) {
    this.edit(fn, 'layout')
  }
  status() {
    const draft = this.draft,
      dirty = draft?.dirty
    if (dirty) {
      try {
        sessionStorage.setItem(this.key, JSON.stringify(draft.serialize()))
      } catch {
        notice('Черновик сохраняется только в памяти')
      }
    } else sessionStorage.removeItem(this.key)
    if (!this.editing || !this.saveButton) return
    this.saveButton.disabled = this.cancelButton.disabled = !dirty
    this.localUndo.disabled = !draft.past.length
    this.localRedo.disabled = !draft.future.length
    this.dirty.textContent = dirty
      ? this.store.get('nodes', this.target)?.updatedAt !== draft.base.updatedAt
        ? 'Есть внешние правки'
        : 'Есть изменения'
      : 'Сохранено'
    this.dirty.classList.toggle('accent', !!dirty)
  }
  save() {
    if (!this.editing || !this.draft?.dirty) return
    const event = this.draft.save(this.store)
    if (event) app.lane = event.lane
    this.draft = null
    this.render()
    historyButtons()
  }
  travel(redo) {
    this.draft.travel(redo)
    this.selection.clear()
    this.render()
  }
  create(a, name = '', category = '') {
    const start = (template) =>
      form(
        a,
        template?.name ?? 'Новый узел',
        (p) => {
          const title = input(p, name, 'Имя или название')
          const cat = btn(p, '', () => {
            const all = this.store.values('categories')
            pickItem(this.store, a, 'category', all, {
              title: 'Категория',
              pick: (id) => {
                category = id
                name = title.value
                start(template)
              },
            })
          })
          const chosen = category || template?.schema.category || this.store.values('categories')[0].id
          cat.textContent = 'Категория · ' + this.store.get('categories', chosen).name
          return { title, chosen }
        },
        ({ title, chosen }) => {
          ensure(title.value.trim(), 'Укажите имя')
          if (this.draft?.dirty && !confirm('Создать узел и отбросить текущий черновик?')) return false
          const n = template
            ? instantiate(template, title.value.trim(), chosen)
            : node(title.value.trim(), chosen)
          this.store.transact('node.create', (tx) => tx.put('nodes', n))
          this.draft = null
          this.open(n.id, null, 'editor')
        },
        'Создать',
      )
    menu(a, [
      ['Пустой узел', () => start()],
      ['Из шаблона…', () => chooseTemplate(this, a, 'node', start)],
    ])
  }
  pick(a) {
    pickNode(this.store, a, {
      allowed: this.allowed,
      selected: this.target,
      pick: (id) => this.open(id),
      create: (q, c) => this.create(a, q, c),
    })
  }
  render() {
    for (const off of this.unsub) off()
    this.unsub = []
    if (this.scrollKey) this.scroll.set(this.scrollKey, this.body.scrollTop)
    const committed = this.store.get('nodes', this.target)
    if (committed && !this.draft?.dirty && !this.draft?.future.length) this.draft = new Draft(committed)
    if (this.editing && this.draft?.state.node.id !== this.target) this.draft = null
    const n = this.model
    this.header.replaceChildren()
    this.body.replaceChildren()
    this.footer.replaceChildren()
    this.saveButton = null
    this.footer.hidden = !this.editing || !n
    const row = div(this.header, 'line')
    el(row, 'span', 'badge', this.id === 'left' ? 'A' : 'B')
    select(
      row,
      [...Array.from(app.tools, ([id, x]) => [id, x.label]), ['journal', 'Журнал']],
      this.content,
      (key) => {
        this.content = key
        this.selection.clear()
        this.render()
      },
      'Инструмент',
    )
    if (this.content !== 'journal') {
      const trigger = btn(row, '', (_, a) => this.pick(a), 'target grow', 'Выбрать узел')
      el(trigger, 'span', '', committed ? nameOf(committed) : 'Выбрать узел')
      el(trigger, 'span', 'searchicon')
      btn(row, '＋', (_, a) => this.create(a), 'square', 'Создать узел')
      if (n && this.editing)
        btn(
          row,
          '•••',
          (_, a) =>
            menu(a, [
              [
                'Сменить категорию',
                () =>
                  pickItem(this.store, a, 'category', this.store.values('categories'), {
                    title: 'Категория',
                    selected: n.category,
                    pick: (id) => this.edit(() => (n.category = id)),
                  }),
              ],
              [
                n.secret ? 'Снять пометку мастера' : 'Только для мастера',
                () => this.edit(() => (n.secret = !n.secret)),
              ],
              [
                'Сохранить независимую копию',
                () => {
                  const copy = fork(n)
                  byKey(identity(copy), 'name').value += ' · копия'
                  this.store.transact('node.create', (tx) => {
                    for (const [t, x] of this.draft.state.extra) tx.put(t, x)
                    tx.put('nodes', copy)
                  })
                  this.draft = null
                  this.open(copy.id)
                },
              ],
              [
                'Удалить узел',
                () => {
                  if (confirm('Удалить узел, включая черновик? Ссылки сохранятся.')) {
                    this.store.transact('node.delete', (tx) => tx.remove('nodes', n.id))
                    this.draft = null
                    this.render()
                  }
                },
                'danger',
              ],
            ]),
          'dots',
          'Меню узла',
        )
    }
    if (this.content === 'journal') {
      const line = div(this.body, 'line')
      el(line, 'h2', 'grow', 'Журнал проекта')
      div(line, 'muted', 'Последние 200')
      for (const event of [...this.store.journal].reverse()) {
        const cell = div(this.body, 'card')
        const names = event.targetIds
          .map((id) => this.store.get('nodes', id))
          .filter(Boolean)
          .map(nameOf)
        el(cell, 'strong', '', labels[event.commandType] ?? event.commandType)
        div(cell, 'prose', names.join(' · '))
        div(
          cell,
          'muted',
          new Date(event.timestamp).toLocaleString('ru') +
            ' · ' +
            (event.lane === 'layout' ? 'Виды' : 'Данные'),
        )
      }
      if (!this.store.journal.length) div(this.body, 'empty', 'Изменения появятся после первой команды')
    } else if (n) {
      const owner = (this.editing && n.blocks.find((b) => b.id === this.blockId)) || n
      const v =
        owner.views.find((x) => x.id === (owner === n ? this.view : this.blockView)) ?? owner.views[0]
      if (owner === n) this.view = v.id
      if (n.secret) div(this.body, 'eyebrow', 'Только для мастера')
      if (!committed) div(this.body, 'wound', 'Исходный узел удалён. Сохраните независимую копию.')
      compose(this, this.body, owner, v)
      if (this.editing) {
        this.localUndo = btn(
          this.footer,
          '↶',
          () => this.travel(false),
          'square',
          'Отменить в черновике',
        )
        this.localRedo = btn(
          this.footer,
          '↷',
          () => this.travel(true),
          'square',
          'Повторить в черновике',
        )
        this.dirty = div(this.footer, 'muted grow')
        this.cancelButton = btn(this.footer, 'Отменить', () => {
          this.draft = null
          this.blockId = null
          this.render()
        })
        this.saveButton = btn(this.footer, 'Сохранить', () => this.save(), 'primary')
      }
    } else div(this.body, 'empty', 'Узел недоступен. Выберите другой в библиотеке.')
    if (this.content !== 'journal') {
      const ids = new Set([this.target, ...(n ? Array.from(references(n), (r) => r.target) : [])])
      if (n) for (const b of n.blocks) for (const f of b.fields) if (f.domain) ids.add(f.domain)
      for (const id of ids)
        this.unsub.push(
          this.store.subscribe(id, () => {
            if (this.editing && this.draft?.dirty) {
              this.status()
              return
            }
            this.draft = null
            this.render()
          }),
        )
    }
    this.scrollKey = this.content + (this.editing ? (this.blockId ?? '') : '')
    this.body.scrollTop = this.scroll.get(this.scrollKey) ?? 0
    localStorage.setItem(this.key, JSON.stringify(this.adapter.capture()))
    this.status()
  }
}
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
      const data = check(Array.isArray(parsed?.nodes) ? migrate(parsed) : parsed)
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
  if (fresh) await db.write(data, [])
  topBar()
  enableOffline()
  const list = store.values('nodes')
  for (const [i, id] of ['left', 'right'].entries()) {
    const target = store.get('nodes', data.start?.[i]) ?? list[i] ?? list[0]
    const d = new Dock(id, store, target?.id, i ? 'viewer' : 'editor')
    app.docks.push(d)
  }
  app.active = app.docks[0]
  store.subscribe(null, (e) => {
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
      if (e.code === 'KeyZ' && !e.target.closest('input,textarea,[contenteditable]')) {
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
    if (!app.importing && (app.pending || app.failed || app.docks.some((d) => d.draft?.dirty))) {
      e.preventDefault()
      e.returnValue = true
    }
  }
}
start().catch((e) => {
  console.error(e)
  div($('main'), 'empty', 'Не удалось открыть проект. ' + e.message)
})
