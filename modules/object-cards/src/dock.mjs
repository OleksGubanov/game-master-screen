import { resourceLibrary } from './resources.mjs'
import { tagEditor } from './tag-editor.mjs'
import { header, zoom } from './chrome.mjs'
import { preferences } from './output.mjs'
import { exporter, quickCopy } from './export.mjs'
import { objectHistory } from './history.mjs'
import { context, dismiss } from './ui.mjs'
import { sheet, applySheet } from '../core.mjs'
import {
  contextAdapter,
  ensure,
  restore,
  node,
  directTags,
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
import { compose, chooseTemplate, saveTemplate } from './composer.mjs'
import { $, el, div, input, btn, select, form, menu, notice, attempt } from './ui.mjs'
import { identityForm } from './identity.mjs'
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
  'world.place': 'Перемещение',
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
    this.workspace = host.workspace ?? 'demo'
    this.key =
      'nexus-' +
      store.projectId +
      '-' +
      (this.workspace === 'demo' ? '' : encodeURIComponent(this.workspace) + '/') +
      id
    this.cache = host.preferences ?? localStorage
    this.drafts = host.preferences ?? sessionStorage
    this.draftStorageKey = this.key + (host.preferences ? '-draft' : '')
    this.app = host
    this.type = 'workspace'
    this.assets = host.assets
    this.player = host.player
    this.allowed = host.allowed ?? this.allowed
    this.target = target
    this.content = content === 'workspace' ? 'viewer' : (content ?? 'viewer')
    this.output = host.output ?? preferences(host.preferences ?? localStorage, store.projectId)
    this.adapter = contextAdapter(this)
    try {
      const saved = restore(
        store,
        id,
        JSON.parse(this.cache.getItem(this.key)),
        this.allowed,
        this.workspace,
      )
      if (saved) {
        Object.assign(this, saved)
        this.restored = true
      }
      const recovered = JSON.parse(this.drafts.getItem(this.draftStorageKey))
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
    if (this.player || store.readOnly) {
      this.content = 'viewer'
      this.design = false
      this.preview = false
    }
    this.frames = new Map(this.frameState)
    this.tabs = new Map(this.tabState)
    this.scales ??= {}
    this.scroll = new Map(this.positions)
    try {
      for (const [key, record] of JSON.parse(this.drafts.getItem(this.key + '-pending') ?? '[]'))
        if (!this.player && !store.readOnly && store.resolve(record.base.id, this.allowed))
          this.pendingDrafts.set(key, new Draft(null, record))
    } catch {}
    this.draftKey = this.target + '/' + (this.design ? 'design' : 'editor')
    this.root = el(host.container ?? $('main'), 'section', 'dock')
    this.root.id = id
    this.root.addEventListener('pointerdown', () => this.activate(), true)
    this.root.addEventListener('keydown', (e) => {
      if (
        e.defaultPrevented ||
        e.target.closest('.embedded') ||
        !this.editing ||
        !(e.ctrlKey || e.metaKey) ||
        e.code !== 'KeyS'
      )
        return
      e.preventDefault()
      if (!this.saveButton?.disabled) attempt(() => this.save())
    })
    this.root.addEventListener('focusin', () => this.activate())
    this.header = div(this.root, 'dockhead')
    this.header.cardsOwner = this
    this.body = div(this.root, 'body')
    this.footer = div(this.root, 'palette')
    this.root.style.setProperty('--ui-scale', Math.min(1.4, Math.max(0.85, host.uiScale ?? 1)))
    this.body.addEventListener(
      'scroll',
      () => {
        if (this.scrollKey) this.scroll.set(this.scrollKey, this.body.scrollTop)
        this.remember()
      },
      { passive: true },
    )
  }
  pendingDrafts = new Map()
  get mode() {
    return this.editing && this.design ? 'design' : this.content
  }
  get hasDraft() {
    return !!(
      this.pendingDrafts.size ||
      this.draft?.dirty ||
      this.inline?.draft.dirty ||
      this.root?.querySelector('[data-unsaved=true]')
    )
  }
  // Editor drafts are already serializable per dock. Inline edits and
  // secondary forms have no durable representation yet.
  preserveForClose() {
    ensure(
      !this.inline?.draft.dirty && !this.root.querySelector('[data-unsaved=true]'),
      'Примените или отмените правку в открытой форме перед закрытием дока',
    )
    if (!this.hasDraft) return
    this.status()
    ensure(!this.storageError, 'Не удалось сохранить черновик. Оставьте док открытым.')
    this.cache.setItem(this.key, JSON.stringify(this.adapter.capture()))
  }
  remember() {
    if (this.player || this.store.readOnly) return
    try {
      this.cache.setItem(this.key, JSON.stringify(this.adapter.capture()))
    } catch {
      notice('Не удалось запомнить состояние дока')
    }
  }
  dispose() {
    for (const off of this.unsub) off()
    this.unsub = []
    for (const el of this.root.querySelectorAll(':scope>.embedded')) dismiss(this.root)
    this.root.remove()
  }
  activate() {
    this.app.active = this
    this.app.activate?.(this)
  }
  get peers() {
    return (this.app.docks ?? []).filter(
      (x) => x !== this && x.type === 'workspace' && x.store === this.store && x.root.isConnected,
    )
  }
  followFrom(source) {
    if (!source) {
      this.follow = false
      this.followId = undefined
      this.render()
      return
    }
    ensure(!this.hasDraft && !this.inline, 'Сохраните изменения перед привязкой')
    const seen = new Set([this.id])
    for (let x = source; x; x = x.follow ? x.peers.find((y) => y.id === x.followId) : null) {
      ensure(!seen.has(x.id), 'Нельзя замкнуть цепочку следования')
      seen.add(x.id)
    }
    ensure(this.store.resolve(source.target, this.allowed), 'Источник недоступен')
    this.pinned = false
    this.follow = true
    this.followId = source.id
    this.open(source.target)
  }
  setMode(key) {
    if (this.player || this.store.readOnly) key = 'viewer'
    if (key === 'library') return resourceLibrary(this, 'views')
    if (key === 'classification') return tagEditor(this.store, this.header)
    if (key === 'nodes') return resourceLibrary(this, key)
    if (!guardInline(this)) {
      this.render()
      return
    }
    this.design = key === 'design'
    this.preview = false
    this.blockId = null
    this.content = this.design ? 'editor' : key
    this.selection.clear()
    this.render()
  }
  get other() {
    return (
      this.peers.find((x) => x.id === this.followId) ??
      (this.peers.length === 1 ? this.peers[0] : undefined)
    )
  }
  get editing() {
    return this.content === 'editor'
  }
  get model() {
    return this.editing
      ? this.app.tools.get('editor').read(this)
      : this.store.resolve(this.target, this.allowed)
  }
  domains() {
    return [
      ...this.store.values('domains'),
      ...(this.draft?.state.extra ?? []).filter(([t]) => t === 'domains').map(([, x]) => x),
    ]
  }
  openReference(id, view) {
    if (!guardInline(this)) return
    ensure(this.store.resolve(id, this.allowed), 'Узел недоступен')
    const trail = (this.referenceTrail ??= [])
    const { target, content, design, preview, blockId, viewOrigin, shared, view: oldView } = this
    if (target && (target !== id || view !== oldView || content !== 'viewer'))
      trail.push({
        target,
        content,
        design,
        preview,
        blockId,
        viewOrigin,
        shared,
        view: oldView,
      })
    if (trail.length > 32) trail.shift()
    this.open(id, view, 'viewer')
  }
  returnFromReference() {
    if (!guardInline(this)) return
    while (this.referenceTrail?.length) {
      const last = this.referenceTrail.pop()
      if (!this.store.resolve(last.target, this.allowed)) continue
      Object.assign(this, last)
      this.render()
      return
    }
    this.render()
  }
  open(id, view, content = this.content) {
    if (!guardInline(this)) return
    if (this.player || this.store.readOnly) content = 'viewer'
    ensure(this.store.resolve(id, this.allowed), 'Узел недоступен')
    if (id !== this.target) {
      this.blockId = null
      this.selection.clear()
      this.target = id
    }
    if (view) {
      this.viewOrigin = id
      this.view = view
      this.shared = this.store.get('nodes', id).views.find((v) => v.id === view)?.shared
    }
    for (const other of this.peers) {
      if (
        other.follow &&
        (other.followId === this.id || (!other.followId && this.peers.length === 1)) &&
        other.target !== id &&
        !other.pinned &&
        !other.hasDraft &&
        !other.inline &&
        !other.root.querySelector('.embedded') &&
        other.store.resolve(id, other.allowed)
      )
        other.open(id)
    }
    if (content !== 'editor') this.design = this.preview = false
    this.content = content
    this.render()
  }
  configure(b, view) {
    this.blockId = b.id
    this.blockView = view ?? b.views[0].id
    this.design = this.design && !!this.store.get('definitions', b.defId)
    this.preview = false
    this.selection.clear()
    this.render()
  }
  chooseView(obj, id) {
    if (obj.blocks) {
      this.viewOrigin = obj.id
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
    try {
      this.storageError = false
      if (this.pendingDrafts.size)
        this.drafts.setItem(
          this.key + '-pending',
          JSON.stringify([...this.pendingDrafts].map(([k, v]) => [k, v.serialize()])),
        )
      else this.drafts.removeItem(this.key + '-pending')
    } catch {
      this.storageError = true
      notice('Черновики сохраняются только в памяти')
    }
    if (dirty) {
      try {
        this.drafts.setItem(this.draftStorageKey, JSON.stringify(draft.serialize()))
      } catch {
        this.storageError = true
        notice('Черновик сохраняется только в памяти')
      }
    } else this.drafts.removeItem(this.draftStorageKey)
    const apply = this.header?.querySelector('[aria-label="Применить изменения карточки"]')
    if (apply) apply.disabled = !dirty
    if (!this.editing || !this.saveButton) return
    this.saveButton.disabled = !dirty
    this.saveButton.classList.toggle('dirty', dirty)
    this.saveButton.title = dirty
      ? this.design && this.shared
        ? 'Сохранить общий вид для всех потребителей'
        : 'Сохранить изменения'
      : 'Сохранено'
    this.saveButton.setAttribute('aria-description', this.saveButton.title)
    this.localUndo.disabled = !draft.past.length
    this.localRedo.disabled = !draft.future.length
    this.dirty.textContent = dirty
      ? this.store.get('nodes', this.target)?.updatedAt !== draft.base.updatedAt
        ? 'Есть внешние правки'
        : 'Есть изменения'
      : 'Сохранено'
    this.dirty.classList.toggle('accent', !!dirty)
    if (this.dirty.textContent === 'Есть внешние правки')
      this.saveButton.title = 'Есть внешние правки · проверить при сохранении'
  }
  save() {
    if (!this.editing || !this.draft?.dirty) return
    this.draft.save(this.store)

    this.draft = null
    this.render()
    this.app.historyButtons?.()
  }
  travel(redo) {
    this.draft.travel(redo)
    this.selection.clear()
    this.render()
  }
  create(a, name = '', tagId = '', preset) {
    if (this.player || this.store.readOnly || !guardInline(this)) return
    const start = (template) =>
      form(
        a,
        template?.name ?? 'Новый узел',
        (p) => {
          const title = input(p, name, 'Имя или название')
          div(p, 'muted', 'Имя можно указать позже')
          return title
        },
        (title) => {
          const n = template ? instantiate(template, title.value.trim()) : node(title.value.trim())
          if (this.app.materials) n.secret = true
          if (tagId && !directTags(n).includes(tagId)) directTags(n).push(tagId)
          this.store.dispatch('node.create', { node: n })
          this.design = false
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
    this.root.querySelector(':scope > .zoom')?.remove()
    if (this.scrollKey) this.scroll.set(this.scrollKey, this.body.scrollTop)
    const committed = this.store.resolve(this.target, this.allowed)
    const savedFocus = document.activeElement
    const focusField = this.body.contains(savedFocus) && savedFocus.dataset.field
    const selection =
      focusField && savedFocus.selectionStart != null
        ? [savedFocus.selectionStart, savedFocus.selectionEnd]
        : null
    const key = this.target + '/' + (this.design ? 'design' : 'editor')
    if (this.draftKey !== key) {
      if (this.draft?.dirty) this.pendingDrafts.set(this.draftKey, this.draft)
      this.draft = this.pendingDrafts.get(key)
      this.pendingDrafts.delete(key)
      this.draftKey = key
    }
    if (committed && !this.draft?.dirty && !this.draft?.future.length)
      this.draft = new Draft(committed)
    if (!committed && (!this.draft?.dirty || this.store.get('nodes', this.target)))
      this.draft = null
    const n = this.model
    this.header.replaceChildren()
    this.body.replaceChildren()
    this.footer.replaceChildren()
    this.saveButton = null
    this.root.dataset.mode = this.mode
    const owner = (this.editing && n?.blocks.find((b) => b.id === this.blockId)) || n
    let v
    if (n) {
      if (owner !== n) v = owner.views.find((v) => v.id === this.blockView) ?? owner.views[0]
      else {
        const t = this.store.get('templates', this.shared)
        v = this.shared
          ? n.views.find((x) => x.shared === this.shared)
          : n.views.find((x) => x.id === this.view)
        if (!v && t?.level === 'node') {
          if (this.design) {
            // Use a temporary projection. Materialise the assignment only on an explicit edit.
            if (!this.draft.dirty) {
              v = applySheet(t, n)

              this.draft.committed = this.draft.base
              this.draft.base = structuredClone(n)
            }
          } else v = project(t, n, { id: t.id })
        }
        if (!v && !this.shared && this.viewOrigin && this.viewOrigin !== n.id && !this.design) {
          const source = this.store.resolve(this.viewOrigin, this.allowed)
          const local = source?.views.find((x) => x.id === this.view)
          if (local) {
            v = project(sheet(local.name, source, local, this.store.registry), n, {
              id: local.id,
            })
            delete v.shared
          }
        }
        if (v && this.shared) this.view = v.id
      }
    }
    header(this, n, owner, v)
    if (this.app.materials && !this.player && !this.store.readOnly && !this.design) {
      const controls = div(this.header, 'object-tools')
      btn(controls, '+ Создать', () => this.app.materials.create('node'), '', 'Создать карточку')
      if (n) {
        const item = { id: n.id, name: nameOf(n), kind: 'node' }
        if (this.editing) {
          btn(controls, 'Применить', () => this.save(), 'primary', 'Применить изменения карточки')
          btn(controls, 'К виду', () => this.setMode('viewer'), '', 'Просмотр карточки')
        } else
          btn(controls, 'Изменить', () => this.setMode('editor'), 'primary', 'Изменить карточку')
        const command = (label, action) =>
          btn(
            controls,
            label,
            () => this.app.materials.run(item, action),
            '',
            label + ' · ' + item.name,
          )
        command('На карту', 'place')
        command('К показу', 'prepare')
        command('Копия', 'copy')
        command('Удалить', 'delete')
      }
    }
    if (this.mode === 'editor') {
      if (n && this.editing)
        btn(
          this.actions,
          '☰',
          (_, a) =>
            menu(a, [
              ['Создать узел', () => this.create(a)],
              ['Сохранить как шаблон…', () => saveTemplate(this, a, n)],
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
                  if (this.app.materials)
                    return this.app.materials.run(
                      { kind: 'node', id: n.id, name: nameOf(n) },
                      'delete',
                    )
                  if (confirm('Удалить узел, включая черновик? Ссылки сохранятся.')) {
                    this.store.transact('node.delete', (tx) => tx.remove('nodes', n.id))
                    this.draft = null
                    this.render()
                  }
                },
                'danger',
              ],
            ]),
          'bare',
          'Меню узла',
        )
    }
    if (!n) {
      div(this.body, 'empty', 'Источник не выбран или недоступен.')
      btn(this.body, 'Выбрать объект', (_, a) => this.pick(a))
      if (!this.player && !this.store.readOnly)
        btn(this.body, 'Создать объект', (_, a) =>
          this.app.materials ? this.app.materials.create('node') : this.create(a),
        )
    } else if (this.content === 'journal') {
      const events = objectHistory(this.store.journal, n.id)
      const search = input(this.body, this.journalQuery, 'Поиск изменений')
      const results = div(this.body, 'timeline')
      const show = () => {
        results.replaceChildren()
        for (const e of events) {
          const detail = e.labels?.join(' · ') ?? labels[e.commandType] ?? e.commandType
          if (!detail.toLowerCase().includes(search.value.toLowerCase())) continue
          const row = div(results, 'card')
          const action = {
            damage: 'Урон',
            heal: 'Лечение',
            correction: 'Исправление',
            reset: 'Сброс',
            decrease: 'Расход',
            increase: 'Пополнение',
          }[e.intent]
          div(
            row,
            'muted',
            [new Date(e.timestamp).toLocaleString('ru'), action].filter(Boolean).join(' · '),
          )
          el(row, 'strong', '', detail)
        }
        if (!results.childElementCount)
          div(
            results,
            'empty',
            search.value
              ? 'По фильтру ничего не найдено'
              : 'Нет изменений в последних 200 командах проекта',
          )
      }
      search.oninput = () => {
        this.journalQuery = search.value
        this.remember()
        show()
      }
      show()
    } else if (!v && this.mode !== 'editor') {
      div(
        this.body,
        'empty',
        this.shared || this.view
          ? 'Вид недоступен. Выберите другой вид или сохраните черновик конструктора.'
          : 'Выберите вид вверху или откройте библиотеку карточек.',
      )
      btn(this.body, 'Библиотека карточек', () => this.setMode('library'))
      const origin = this.store.resolve(this.viewOrigin, this.allowed)
      const local = origin?.views.find((x) => x.id === this.view)
      if (this.design && local && origin.id !== n.id)
        btn(this.body, 'Создать локальную копию для этого объекта', () =>
          this.layout(() => {
            const next = project(sheet(local.name, origin, local, this.store.registry), n)
            delete next.shared
            n.views.push(next)
            this.chooseView(n, next.id)
          }),
        )
    } else {
      if (n.migrationNotes?.length) div(this.body, 'muted', n.migrationNotes.join(' · '))
      if (!committed) div(this.body, 'wound', 'Исходный узел удалён. Сохраните независимую копию.')
      if (n.secret) div(this.body, 'eyebrow', 'Только для мастера')
      if (this.mode === 'exporter') exporter(this, n, v)
      else {
        if (this.mode === 'viewer') {
          btn(
            this.actions,
            '',
            () => {
              this.unplaced = !this.unplaced
              this.render()
            },
            'blocks-icon ' + (this.unplaced ? 'active' : ''),
            'Неразмещённые блоки',
          ).setAttribute('aria-pressed', !!this.unplaced)
          if (!this.player && !this.store.readOnly) {
            btn(
              this.footer,
              this.readOnlyCard ? 'Интерактивно' : 'Просмотр',
              () => {
                if (guardInline(this)) {
                  this.readOnlyCard = !this.readOnlyCard
                  this.render()
                }
              },
              'small',
              'Переключить просмотр',
            )
            btn(this.footer, '', () => quickCopy(this, n, v), 'copy-icon', 'Копировать PNG')
          }
        }
        compose(this, this.body, owner, v ?? owner.views[0])
      }
    }
    if (this.editing && n) {
      const bar = div(this.actions, 'actions')
      this.localUndo = btn(bar, '↶', () => this.travel(false), 'bare', 'Отменить в черновике')
      this.localRedo = btn(bar, '↷', () => this.travel(true), 'bare', 'Повторить в черновике')
      this.dirty = div(bar, 'sr')
      this.dirty.role = 'status'
      this.saveButton = btn(bar, '', () => this.save(), 'save-icon', 'Сохранить')
      const discard = () => {
        this.draft = null
        this.blockId = null
        if (!committed?.views.some((x) => x.id === this.view)) {
          this.view = undefined
          this.shared = undefined
        } else this.shared = committed.views.find((x) => x.id === this.view).shared
        this.render()
      }
      const commands = () =>
        menu(this.saveButton, [
          ['Отменить изменения черновика', discard],
          this.draft.past.length && ['Отменить в черновике', () => this.travel(false)],
          this.draft.future.length && ['Повторить в черновике', () => this.travel(true)],
        ])
      context(bar, commands)
      btn(bar, '⌄', commands, 'bare', 'Команды черновика')
    }
    this.footer.hidden = !this.footer.childElementCount
    const ids = new Set([this.target, ...(n ? Array.from(references(n), (r) => r.target) : [])])
    if (this.shared) ids.add(this.shared)
    if (this.viewOrigin) ids.add(this.viewOrigin)
    if (n) for (const f of allFields(n)) if (f.domain) ids.add(f.domain)
    for (const id of ids)
      this.unsub.push(
        this.store.subscribe(id, () => {
          if (this.editing && this.draft?.dirty && this.store.resolve(this.target, this.allowed))
            return this.status()
          if (!this.draft?.dirty) this.draft = null
          this.render()
        }),
      )
    this.scrollKey = [
      this.mode,
      this.target,
      this.blockId ?? '',
      this.mode === 'editor' ? '' : (this.shared ?? this.view),
    ].join('/')
    const scaleKey = this.mode + (this.preview ? '-preview' : '')
    const surface = this.body.querySelector('.content,.timeline') ?? this.body
    if (n && surface !== this.body)
      zoom(
        this.root,
        surface,
        this.scales[scaleKey] ?? this.scale ?? 1,
        (value) => {
          this.scales[scaleKey] = value
          this.remember()
        },
        { modifier: this.app.zoomModifier, fit: () => 1 },
      )
    this.body.scrollTop = this.scroll.get(this.scrollKey) ?? 0
    if (focusField) {
      const restored = [...this.body.querySelectorAll('[data-field]')].find(
        (x) => x.dataset.field === focusField,
      )
      restored?.focus({ preventScroll: true })
      if (selection) restored?.setSelectionRange(...selection)
    }
    this.remember()
    this.status()
  }
}
