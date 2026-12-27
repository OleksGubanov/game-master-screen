import {
  contextAdapter,
  ensure,
  restore,
  node,
  nameOf,
  instantiate,
  byKey,
  identity,
  fork,
  references,
  allFields,
  upgradeNode,
  walk,
  project,
  uid,
} from '../core.mjs'
import { Draft } from './draft.mjs'
import { pickNode, pickItem } from './picker.mjs'
import { compose, chooseTemplate } from './composer.mjs'
import { $, el, div, input, btn, select, form, menu, notice, attempt } from './ui.mjs'
import { avatar, appearance, identityForm } from './identity.mjs'
import { guardInline } from './interaction.mjs'
const labels = {
  record: 'Записи',
  resource: 'Ресурс',
  field: 'Значение',
  health: 'Здоровье',
  undo: 'Отмена',
  redo: 'Повтор',
  'node.save': 'Изменение узла',
  'view.save': 'Композиция',
  'category.create': 'Новая категория',
  'node.create': 'Новый узел',
  'template.create': 'Шаблон',
  'term.create': 'Словарь',
  'definition.revise': 'Обновление определения',
  'definition.copy': 'Копия определения',
  'definition.create': 'Новый блок',
  'tag.save': 'Изменение тега',
  'tag.remove': 'Удаление тега',
  'pack.edit': 'Изменение группы',
  'pack.save': 'Набор тегов',
  'tags.import': 'Импорт набора',
  'view.tags': 'Рекомендации видов',
  'picture.select': 'Выбор изображения',
}
export class Dock {
  selection = new Set()
  allowed = () => true
  design = false
  preview = false
  scroll = new Map()
  unsub = []
  constructor(id, store, target, content, host) {
    this.id = id
    this.store = store
    this.key = 'nexus-' + store.projectId + '-' + id
    this.app = host
    this.assets = host.assets
    this.player = host.player
    this.allowed = host.allowed ?? this.allowed
    this.target = target
    this.content = content
    this.adapter = contextAdapter(this)
    try {
      const saved = restore(store, id, JSON.parse(localStorage.getItem(this.key)), this.allowed)
      if (saved) Object.assign(this, saved)
      const recovered = JSON.parse(sessionStorage.getItem(this.key))
      if (
        !this.player &&
        !store.readOnly &&
        recovered?.base?.id === this.target &&
        store.resolve(this.target, this.allowed)
      ) {
        if (!recovered.foundation) {
          upgradeNode(recovered.base)
          upgradeNode(recovered.state.node)
          for (const old of recovered.base.blocks) {
            const key = (b) =>
              old.kind === 'collection' && old.role === 'journal'
                ? b.role === 'journal'
                : old.id === b.id
            const canonical = store.get('nodes', this.target)?.blocks.find(key)
            if (canonical)
              for (const obj of [recovered.base, recovered.state.node]) {
                const b = obj.blocks.find(key)
                if (!b) continue
                b.role = canonical.role
                if (b.role === 'journal') {
                  for (const v of obj.views)
                    for (const slot of walk(v.root))
                      if (slot.target === b.id) slot.target = canonical.id
                  b.id = canonical.id
                  b.views = structuredClone(canonical.views)
                  b.fields = structuredClone(canonical.fields)
                  b.createdAt = canonical.createdAt
                  b.updatedAt = canonical.updatedAt
                }
              }
          }
        }
        const current = store.get('nodes', this.target)
        for (const n of [recovered.base, recovered.state.node]) {
          if (!n.blocks.some((b) => b.kind === 'tags'))
            n.blocks.push(structuredClone(current.blocks.find((b) => b.kind === 'tags')))
          for (const b of n.blocks)
            b.defId ??= current.blocks.find((x) => x.id === b.id)?.defId ?? uid()
        }
        this.draft = new Draft(null, recovered)
      }
    } catch {}
    if (this.player || store.readOnly) this.content = 'viewer'
    this.root = el(host.container ?? $('main'), 'section', 'dock')
    this.root.id = id
    this.root.onpointerdown = () => (this.app.active = this)
    this.root.addEventListener('focusin', () => (this.app.active = this))
    this.header = div(this.root, 'dockhead')
    this.body = div(this.root, 'body')
    this.footer = div(this.root, 'actions line')
  }
  get other() {
    return this.app.docks.find((x) => x !== this)
  }
  get editing() {
    return this.content === 'editor'
  }
  get model() {
    return this.app.tools.get(this.content)?.read(this)
  }
  domains() {
    return [
      ...this.store.values('domains'),
      ...(this.draft?.state.extra ?? []).filter(([t]) => t === 'domains').map(([, x]) => x),
    ]
  }
  open(id, view, content = this.content) {
    if (!guardInline(this)) return
    if (this.player || this.store.readOnly) content = 'viewer'
    ensure(this.store.resolve(id, this.allowed), 'Узел недоступен')
    if (id !== this.target) {
      if (
        this.draft?.dirty &&
        !confirm('Перейти к другому узлу и отбросить несохранённый черновик?')
      )
        return
      this.draft = null
      this.blockId = null
      this.scroll.clear()
      this.preview = false
      this.sample = null
      this.selection.clear()
      this.target = id
      this.view = null
    }
    if (view) {
      this.view = view
      this.shared = this.store.get('nodes', id).views.find((v) => v.id === view)?.shared
    }
    if (
      this.target !== this.other?.target &&
      this.other?.follow &&
      !this.other.pinned &&
      this.other.content !== 'journal' &&
      !this.other.draft?.dirty &&
      !this.other.inline
    )
      this.other.open(id)
    if (this.shared && content === 'editor') {
      const t = this.store.get('templates', this.shared)
      if (t && this.draft?.state.node.id === id)
        this.view = this.draft.state.node.views.find((x) => x.shared === this.shared)?.id
    }
    this.content = content
    this.render()
    this.root.parentElement.dataset.show = this.id
  }
  configure(b, view) {
    this.blockId = b.id
    this.blockView = view ?? b.views[0].id
    this.design = !!this.store.get('definitions', b.defId)
    this.preview = false
    this.selection.clear()
    this.render()
  }
  chooseView(obj, id) {
    if (obj.blocks) {
      this.view = id
      this.shared = obj.views.find((x) => x.id === id)?.shared
    } else this.blockView = id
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
          const [hp, max, temp] = ['hp', 'max', 'temp'].map((k) => byKey(block, k)?.value ?? 0)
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
    if (this.player || this.store.readOnly) return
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
    if (event) this.app.lane = event.lane
    this.draft = null
    this.render()
    this.app.historyButtons?.()
  }
  travel(redo) {
    this.draft.travel(redo)
    this.selection.clear()
    this.render()
  }
  create(a, name = '', category = '', preset) {
    if (this.player || this.store.readOnly || !guardInline(this)) return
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
          const chosen =
            category || template?.schema.category || this.store.values('categories')[0].id
          cat.textContent = 'Категория · ' + this.store.get('categories', chosen).name
          return { title, chosen }
        },
        ({ title, chosen }) => {
          ensure(title.value.trim(), 'Укажите имя')
          if (this.draft?.dirty && !confirm('Создать узел и отбросить текущий черновик?'))
            return false
          const n = template
            ? instantiate(template, title.value.trim(), chosen)
            : node(title.value.trim(), chosen)
          this.store.transact('node.create', (tx) => tx.put('nodes', n))
          this.draft = null
          this.design = false
          this.shared = undefined
          this.open(n.id, null, 'editor')
        },
        'Создать',
      )
    if (preset) return start(preset)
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
      ...(this.player || this.store.readOnly ? { addCategory: null } : {}),
      create: !this.player && !this.store.readOnly && ((q, c) => this.create(a, q, c)),
    })
  }
  render() {
    for (const off of this.unsub) off()
    this.unsub = []
    if (this.scrollKey) this.scroll.set(this.scrollKey, this.body.scrollTop)
    const committed = this.store.resolve(this.target, this.allowed)
    if (committed && !this.draft?.dirty && !this.draft?.future.length)
      this.draft = new Draft(committed)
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
      [
        ...Array.from(this.app.tools, ([id, x]) => [id, x.label]).filter(
          ([id]) => !(this.player || this.store.readOnly) || id !== 'editor',
        ),
        ...(this.player ? [] : [['journal', 'Журнал']]),
      ],
      this.content,
      (key) => {
        if (!guardInline(this)) {
          this.render()
          return
        }
        if (key === 'editor' && this.content !== 'editor') {
          this.design = false
          this.preview = false
          this.blockId = null
        }
        this.content = key
        this.selection.clear()
        this.render()
      },
      'Инструмент',
    )
    if (this.content !== 'journal') {
      const trigger = btn(row, '', (_, a) => this.pick(a), 'target grow', 'Выбрать узел')
      if (committed) avatar(trigger, appearance(committed), true)
      el(trigger, 'span', 'grow', committed ? nameOf(committed) : 'Выбрать узел')
      el(trigger, 'span', 'searchicon')
      if (!this.player && !this.store.readOnly)
        btn(row, '＋', (_, a) => this.create(a), 'square', 'Создать узел')
      if (n && this.editing)
        btn(
          row,
          '•••',
          (_, a) =>
            menu(a, [
              ['Облик узла…', () => identityForm(this, a)],
              [
                'Копировать системный ID',
                () =>
                  attempt(async () => {
                    await navigator.clipboard.writeText(n.id)
                    notice('ID скопирован')
                  }),
              ],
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
      if (!this.store.journal.length)
        div(this.body, 'empty', 'Изменения появятся после первой команды')
    } else if (n) {
      const owner = (this.editing && n.blocks.find((b) => b.id === this.blockId)) || n
      let v =
        owner.views.find((x) => x.id === (owner === n ? this.view : this.blockView)) ??
        owner.views[0]
      if (owner === n) {
        const t = this.store.get('templates', this.shared)
        if (t && t.level === 'node' && !this.editing)
          v = owner.views.find((x) => x.shared === t.id) ?? project(t, owner, { id: t.id })
        else if (t && this.editing && !this.draft.dirty)
          v = owner.views.find((x) => x.shared === t.id) ?? v
        this.view = v.id
      }
      if (n.migrationNotes?.length) div(this.body, 'muted', n.migrationNotes.join(' · '))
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
          this.shared = committed?.views.find((v) => v.id === this.view)?.shared
          this.blockId = null
          this.render()
        })
        this.saveButton = btn(this.footer, 'Сохранить', () => this.save(), 'primary')
      }
    } else div(this.body, 'empty', 'Узел недоступен. Выберите другой в библиотеке.')
    if (this.content !== 'journal') {
      const ids = new Set([this.target, ...(n ? Array.from(references(n), (r) => r.target) : [])])
      if (this.shared) ids.add(this.shared)
      if (n) for (const f of allFields(n)) if (f.domain) ids.add(f.domain)
      for (const id of ids)
        this.unsub.push(
          this.store.subscribe(id, () => {
            if (this.draft?.dirty && !this.editing) {
              this.render()
              return
            }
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
