import { Selection } from '@tiptap/pm/state'
import { el, button, input, select, icon, glyph } from '../shared/dom.mjs'
import { createEditor, synchronize } from './editor.mjs'
import { initialContext, currentPage } from './context.mjs'
import { transfer } from './views.mjs'
import { trackReading } from './reading.mjs'
import { Panels } from './panels.mjs'
import {
  restoreSelection,
  position,
  pieceAt,
  kinds,
  mention,
  insertReference,
  types,
  schema,
} from './document.mjs'

export class Workspace extends Panels {
  constructor(container, { world, materials, context, changed = () => {}, cover = false }) {
    super()
    this.context = context ?? initialContext(world.list().find((i) => i.kind === 'scene')?.id)
    this.world = world
    this.materials = materials
    this.changed = changed
    this.cover = cover
    this.sessions = new Map()
    this.root = el('div', 'sc-app')
    container.append(this.root)
    this.listener = (e) => {
      if (this.panel && !this.panel.contains(e.target)) this.close(false)
    }
    document.addEventListener('pointerdown', this.listener, true)
    this.off = world.subscribe((e) => this.receive(e))
    this.mount()
  }
  get writable() {
    return this.context.mode === 'write' && this.world.mayEdit(this.context.target)
  }
  try(fn) {
    try {
      return fn()
    } catch (e) {
      this.notify(e.message, true)
    }
  }
  notify(text, bad = false) {
    clearTimeout(this.timer)
    this.message?.remove()
    this.message = el(
      'div',
      'sc-message' + (bad ? ' error' : ''),
      icon(bad ? 'TriangleAlert' : 'Check'),
      text,
      button('Скрыть сообщение', 'X', () => this.message.remove()),
    )
    this.message.setAttribute('role', bad ? 'alert' : 'status')
    this.root.append(this.message)
    this.timer = setTimeout(() => this.message.remove(), bad ? 9500 : 3000)
  }
  dispatch(tr, extra) {
    if (!this.writable) {
      this.notify('Правка недоступна', true)
      return false
    }
    this.rejected = false
    this.editor.view.dispatch(tr.setMeta('scenario', extra))
    return !this.rejected
  }
  travel(redo) {
    if (!this.writable) return
    this.try(() => {
      const result = this.session.travel(redo)
      synchronize(this, null, result.selection)
      this.editor.view.focus()
      if (result.kept) this.notify('Ссылка отменена. Узел сохранён из-за других правок или ссылок.')
    })
  }
  receive(event) {
    if (!this.editor) return
    if (event.origin === this.session.origin) return
    if (event.ids.includes(this.context.target)) {
      const item = this.world.resolve({ target: this.context.target, kind: 'scene' })
      if (!item) {
        const next = this.world.list().find((entry) => entry.kind === 'scene')
        if (next) return this.switchTo(next.id)
        this.teardown()
        this.mount()
        return
      }
      this.title.textContent = item.name
      if (!this.editor.state.doc.eq(this.editor.schema.nodeFromJSON(this.world.read(item.id)))) {
        if (this.editor.view.composing) {
          this.page.recovery = this.editor.getJSON()
          this.changed()
        }
        synchronize(this, event.steps)
        this.close(false)
      }
    }
    this.refreshSide()
  }
  open(ref, action = ref.kind) {
    this.try(() => {
      if (action === 'scene') this.switchTo(ref.target)
      else {
        this.close(false)
        this.world.open(ref, action)
      }
    })
  }
  switchTo(id, mode = this.context.mode) {
    this.world.read(id)
    this.teardown()
    this.context.target = id
    this.context.mode = mode
    this.mount()
    this.changed()
  }
  teardown() {
    this.close(false)
    if (this.editor) {
      this.reading?.dispose()
      this.reading = null
      if (this.editor.view.composing) this.page.recovery = this.editor.getJSON()
      this.editor.destroy()
      this.editor = null
    }
    this.root.replaceChildren()
  }
  dispose() {
    this.off()
    this.teardown()
    clearTimeout(this.timer)
    document.removeEventListener('pointerdown', this.listener, true)
    this.root.remove()
  }
  mount() {
    const id = this.context.target
    this.page = currentPage(this.context)
    this.hideDrawer()
    if (!this.world.resolve({ target: id, kind: 'scene' })) {
      const box = el('div', 'sc-stack sc-empty', el('strong', '', 'Полотно недоступно'))
      for (const item of this.world.list().filter((i) => i.kind === 'scene'))
        box.append(
          button('Перейти · ' + item.name, 'BookOpen', () => this.switchTo(item.id), item.name),
        )
      box.append(
        button(
          'Новое полотно',
          'Plus',
          (e) => this.namePanel(e.currentTarget, true),
          'Новое полотно',
        ),
      )
      this.root.append(box)
      return
    }
    if (!this.sessions.has(id)) this.sessions.set(id, this.world.edit(id))
    this.session = this.sessions.get(id)
    this.session.sync()
    this.root.dataset.mode = this.context.mode
    this.root.dataset.writable = String(this.writable)
    this.root.dataset.canvas = id
    this.sidebar = el('aside', 'sc-side')
    this.sideTop = el('div', 'sc-side-top')
    this.tabs = el('div', 'sc-tabs')
    this.tools = el('div', 'sc-tools')
    this.sidebar.append(this.sideTop, this.tabs, this.tools)
    this.title = el('h1', 'sc-title', this.world.title(id))
    const number =
      this.world
        .list()
        .filter((i) => i.kind === 'scene')
        .findIndex((i) => i.id === id) + 1
    const marker = el(
      'div',
      'sc-marker',
      icon('BookMarked', 14),
      'Полотно ' + String(number).padStart(2, '0'),
    )
    const heading = el('div', 'sc-heading', this.title)
    if (!this.writable && this.materials?.quick && this.world.project(id).text.trim()) {
      heading.append(
        button('Показать открытый текст', 'Eye', () =>
          this.materials
            .run({ id, kind: 'scene' }, 'show')
            .catch((e) => this.notify(e.message, true)),
        ),
      )
    }
    if (this.writable)
      heading.append(
        button('Переименовать полотно', 'Pencil', (e) => this.namePanel(e.currentTarget, false)),
      )
    if (this.writable && this.materials) {
      const item = () => this.world.resolve({ kind: 'scene', target: id })
      for (const [label, symbol, action] of [
        ['Дублировать полотно', 'Copy', 'copy'],
        ['Подготовить показ полотна', 'Eye', 'prepare'],
        ['Удалить полотно', 'Trash2', 'delete'],
      ])
        heading.append(
          button(label, symbol, () =>
            this.materials.run(item(), action).catch((e) => this.notify(e.message, true)),
          ),
        )
    }
    const header = el(
      'div',
      'sc-banner' + (this.cover === true || this.cover === id ? ' sc-illustrated' : ''),
      el('div', 'sc-heading-wrap', marker, heading),
    )
    const mount = el('div', 'sc-writing')
    this.paper = el('div', 'sc-paper', header, mount)
    this.scroll = el('div', 'sc-scroll', this.paper)
    this.count = el('span', 'sc-count')
    this.percent = button('Масштаб 100%', null, () => this.zoom(100))
    this.status = el(
      'footer',
      'sc-status',
      this.count,
      el(
        'div',
        'sc-scale',
        button('Уменьшить', 'Minus', () => this.zoom(this.page.zoom - 10)),
        this.percent,
        button('Увеличить', 'Plus', () => this.zoom(this.page.zoom + 10)),
      ),
    )
    const main = el('main', 'sc-main', this.toolbar(), this.scroll, this.status)
    this.scroll.addEventListener('pointerdown', () => this.hideDrawer())
    this.root.append(this.sidebar, main)
    this.editor = createEditor(this, mount)
    if (this.page.selection)
      this.editor.view.dispatch(restoreSelection(this.editor.state.tr, this.page.selection))
    this.zoom(this.page.zoom, false)
    this.refresh()
    this.reading = trackReading(this.scroll, this.editor, this.page, this.changed)
  }
  zoom(value, persist = true) {
    this.page.zoom = Math.max(70, Math.min(180, value))
    this.percent.textContent = this.page.zoom + '%'
    this.paper.style.setProperty('--sc-scale', String(this.page.zoom / 100))
    if (persist) {
      this.reading?.restore()
      this.changed()
    }
  }
  toolbar() {
    const bar = el('div', 'sc-toolbar')
    const toggle = button('Панель навигации', 'PanelLeft', () => {
      if (this.root.clientWidth < 950) this.root.classList.toggle('sc-drawer')
      else {
        this.page.hidden = !this.page.hidden
        this.refreshSide()
        this.changed()
      }
    })
    this.undo = button('Отменить · Ctrl+Z', 'Undo2', () => this.travel(false))
    this.redo = button('Повторить · Ctrl+Y', 'Redo2', () => this.travel(true))
    this.style = select(
      'Стиль текста',
      { p: 'Абзац', h1: 'Заголовок 1', h2: 'Заголовок 2', h3: 'Заголовок 3' },
      'p',
    )
    this.style.onchange = () => {
      const chain = this.editor.chain().focus()
      if (this.style.value === 'p') chain.setParagraph().run()
      else chain.setHeading({ level: Number(this.style.value.slice(-1)) }).run()
    }
    this.formats = new Map()
    const format = (name, title, symbol, cmd) => {
      const btn = button(title, symbol, () => this.editor.chain().focus()[cmd]().run())
      this.formats.set(name, btn)
      return btn
    }
    const div = () => el('i', 'sc-divider')
    const link = button(
      'Ссылка · Ctrl+K',
      'Link2',
      (e) => this.linkPanel(e.currentTarget),
      'Ссылка',
      'sc-labeled',
    )
    const add = button(
      'Добавить фрагмент',
      'Plus',
      (e) => this.insertPanel(e.currentTarget),
      'Фрагмент',
      'sc-labeled',
    )
    const tools = el(
      'div',
      'sc-format',
      this.undo,
      this.redo,
      div(),
      this.style,
      div(),
      format('bold', 'Полужирный · Ctrl+B', 'Bold', 'toggleBold'),
      format('italic', 'Курсив · Ctrl+I', 'Italic', 'toggleItalic'),
      format('underline', 'Подчёркнутый · Ctrl+U', 'Underline', 'toggleUnderline'),
      format('strike', 'Зачёркнутый', 'Strikethrough', 'toggleStrike'),
      format('highlight', 'Маркер', 'Highlighter', 'toggleHighlight'),
      div(),
      format('bulletList', 'Маркированный список', 'List', 'toggleBulletList'),
      format('orderedList', 'Нумерованный список', 'ListOrdered', 'toggleOrderedList'),
      format('blockquote', 'Цитата', 'TextQuote', 'toggleBlockquote'),
      div(),
    )
    const create = button('Создать узел сценария', 'UserRoundPlus', (e) =>
      this.linkPanel(e.currentTarget, true),
    )
    const controls = el('div', 'sc-edit', tools, link, create, add)
    controls.hidden = !this.writable
    this.searchButton = button('Найти · Ctrl+F', 'Search', () => this.find())
    const read = this.context.mode === 'read'
    const mode = button(
      read ? 'Редактировать' : 'Читать',
      read ? 'Pencil' : 'BookOpen',
      () => this.switchTo(this.context.target, read ? 'write' : 'read'),
      read ? 'Правка' : 'Чтение',
      'sc-labeled sc-mode',
    )
    bar.append(toggle, div(), controls, this.searchButton, mode)
    bar.onmousedown = (e) => {
      if (e.target.closest('button') && e.detail) e.preventDefault()
    }
    return bar
  }
  syncToolbar() {
    const ed = this.editor
    this.undo.disabled = !this.session.canUndo
    this.redo.disabled = !this.session.canRedo
    this.style.value = ed.isActive('heading') ? 'h' + ed.getAttributes('heading').level : 'p'
    for (const [name, btn] of this.formats) btn.setAttribute('aria-pressed', ed.isActive(name))
    const id = pieceAt(ed.state)
    for (const b of this.tools.querySelectorAll('[data-anchor]'))
      b.classList.toggle('current', b.dataset.anchor === id)
  }
  refresh() {
    this.refreshSide()
    this.syncToolbar()
    const doc = this.editor.state.doc
    const text = doc.textBetween(0, doc.content.size, ' ', '•')
    const words = text.trim() ? text.trim().split(/\s+/).length : 0
    this.count.textContent =
      'Слов: ' + words.toLocaleString('ru') + '   ·   Фрагментов: ' + doc.childCount
  }
  showTool(tool) {
    this.page.tool = tool
    this.refreshSide()
    this.changed()
  }
  hideDrawer() {
    this.root.classList.remove('sc-drawer')
  }
  refreshSide() {
    const { world, page } = this
    this.root.classList.toggle('sc-no-side', !!page.hidden)
    const list = world.list()
    const add = button('Новое полотно', 'Plus', (e) => this.namePanel(e.currentTarget, true))
    const title = el(
      'div',
      'sc-side-head',
      'Полотна',
      add,
      button('Скрыть панель', 'X', () => this.hideDrawer(), '', 'sc-narrow'),
    )
    this.sideTop.replaceChildren(title)
    for (const item of list.filter((n) => n.kind === 'scene')) {
      const active = item.id === this.context.target
      const b = button(
        'Открыть полотно · ' + item.name,
        'FileText',
        () => {
          if (!active) this.switchTo(item.id)
          this.hideDrawer()
        },
        '',
        'sc-file',
      )
      b.append(el('span', '', item.name))
      b.setAttribute('aria-current', active ? 'page' : 'false')
      b.draggable = true
      b.ondragstart = (e) => transfer(e, { kind: item.kind, target: item.id }, item.name)
      this.sideTop.append(b)
    }
    this.tabs.replaceChildren()
    for (const [id, text, sym] of [
      ['outline', 'План', 'ListTree'],
      ['library', 'Мир', 'LibraryBig'],
      ['draft', 'Черновик', 'NotebookPen'],
    ]) {
      const b = button(text, sym, () => this.showTool(id), text)
      b.setAttribute('aria-pressed', page.tool === id)
      this.tabs.append(b)
    }
    if (
      this.tools.contains(document.activeElement) &&
      this.tools.dataset.tool === page.tool &&
      page.tool === 'draft' &&
      !page.recovery
    )
      return
    this.tools.dataset.tool = page.tool
    const top = this.tools.scrollTop
    this.tools.replaceChildren()
    if (page.tool === 'draft') this.draft()
    if (page.tool === 'library') this.library(list)
    if (page.tool === 'outline') {
      const head = el('div', 'sc-subtitle', 'На этом полотне')
      this.tools.append(head)
      this.editor.state.doc.forEach((n, pos, i) => {
        const text = n.textBetween(0, n.content.size, ' ', (child) => {
          const a = child.attrs
          const item = world.resolve(a)
          return item ? a.label || item.name : ''
        })
        const first = text.split(/[.!?]/)[0]
        const title =
          n.firstChild.type.name === 'heading'
            ? n.firstChild.textContent
            : n.attrs.kind === 'text'
              ? first.slice(0, 52)
              : kinds[n.attrs.kind]
        const id = n.attrs.id
        const go = button(
          'Перейти · ' + title,
          null,
          () => {
            const { state, view } = this.editor
            const at = position(state.doc, id)
            view.dispatch(state.tr.setSelection(Selection.near(state.doc.resolve(at + 1))))
            view.focus()
            this.hideDrawer()
            const dom = view.nodeDOM(at)
            this.scroll.scrollTop +=
              dom.getBoundingClientRect().top - this.scroll.getBoundingClientRect().top - 16
          },
          '',
          'sc-anchor',
        )
        go.append(
          el('small', '', String(i + 1).padStart(2, '0')),
          el(
            'span',
            '',
            (n.attrs.group ? n.attrs.group + ' · ' : '') + (title || 'Новый фрагмент'),
          ),
        )
        go.dataset.anchor = id
        go.classList.toggle('current', pieceAt(this.editor.state) === id)
        this.tools.append(go)
      })
      if (this.writable)
        this.tools.append(
          button(
            'Добавить фрагмент в план',
            'Plus',
            (e) => this.insertPanel(e.currentTarget),
            'Фрагмент',
            'sc-add-section',
          ),
        )
      this.tools.append(el('div', 'sc-recent', el('div', 'sc-subtitle', 'На полотне')))
      const selected = new Set()
      this.editor.state.doc.descendants((n) => {
        if (n.type.name !== 'mention') return
        const item = world.resolve(n.attrs)
        if (!item || selected.has(item.id)) return
        selected.add(item.id)
        const b = this.resource(item, false)
        this.tools.lastElementChild.append(b)
      })
      if (!selected.size) this.tools.lastElementChild.remove()
    }
    this.tools.scrollTop = top
  }
  resource(item, insert) {
    const ref = { kind: item.kind, target: item.id }
    const btn = button(
      (insert ? 'Вставить · ' : 'Открыть · ') + item.name,
      null,
      () =>
        this.try(() => {
          if (insert && this.writable) {
            if (
              this.dispatch(insertReference(this.editor.state, mention(ref.kind, ref.target)), {
                command: 'scenario.link',
              })
            )
              this.editor.view.focus()
          } else this.open(ref)
          this.hideDrawer()
        }),
      '',
      'sc-resource',
    )
    btn.dataset.kind = item.kind
    btn.append(
      el('i', 'sc-resource-icon', icon(glyph(item), 16)),
      el('span', '', item.name),
      icon(insert ? 'Plus' : 'ArrowUpRight', 14),
    )
    btn.draggable = true
    btn.ondragstart = (e) => transfer(e, ref, item.name)
    return btn
  }
  library(list) {
    const filter = input('Поиск в библиотеке', '', 'Найти объект')
    const rows = el('div')
    const update = () => {
      rows.replaceChildren()
      for (const kind of Object.keys(types)) {
        const group = list.filter(
          (i) =>
            i.kind === kind &&
            i.id !== this.context.target &&
            i.name.toLowerCase().includes(filter.value.toLowerCase()),
        )
        if (!group.length) continue
        rows.append(el('div', 'sc-subtitle', types[kind]))
        for (const item of group) rows.append(this.resource(item, this.writable))
      }
      if (!rows.childElementCount) rows.append(el('p', 'sc-help', 'Ничего не найдено'))
    }
    filter.oninput = update
    update()
    if (this.materials)
      this.tools.append(
        button('Создать материал в сценарии', 'Plus', this.materials.menu, 'Создать материал'),
      )
    this.tools.append(
      filter,
      el(
        'p',
        'sc-help',
        this.writable
          ? 'Нажмите для вставки или перетащите объект в текст.'
          : 'Нажмите, чтобы открыть объект.',
      ),
      rows,
    )
  }
  draft() {
    const page = this.page
    const field = el('textarea')
    field.setAttribute('aria-label', 'Черновик дока')
    field.placeholder = 'Мысли и наброски…'
    field.value = page.draft
    field.oninput = () => {
      page.draft = field.value
      this.changed()
    }
    this.tools.append(
      el('div', 'sc-subtitle', 'Черновик дока'),
      field,
      el('p', 'sc-help', 'Только в этом доке и режиме. Сохраняется в проекте.'),
    )
    if (page.recovery) {
      this.tools.append(
        el('p', 'sc-help', 'Остался незаписанный текст. Его можно открыть на отдельном полотне.'),
        button(
          'Открыть копию',
          'Copy',
          () =>
            this.try(() => {
              const id = this.world.create('Восстановленное полотно', page.recovery)
              delete page.recovery
              this.switchTo(id, 'write')
            }),
          'Открыть копию',
        ),
        el('pre', 'sc-recovery', schema.nodeFromJSON(page.recovery).textContent),
      )
    }
  }
}
