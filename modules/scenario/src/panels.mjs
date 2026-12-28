import { TextSelection } from '@tiptap/pm/state'
import { ensure } from '../../object-cards/core.mjs'
import { el, button, select, input, label, glyph, icon } from '../shared/dom.mjs'
import {
  insertReference,
  mention,
  kinds,
  rearrange,
  position,
  types,
  pieceAt,
  matches,
} from './document.mjs'
import { linkRange } from './editor.mjs'

export class Panels {
  close(focus = true) {
    this.panel?.remove()
    this.panel = null
    if (focus && this.editor && !this.editor.isDestroyed) this.editor.view.focus()
  }
  popup(title, anchor, content, focus) {
    this.close(false)
    const box = el(
      'div',
      'sc-popup',
      el(
        'header',
        '',
        el('strong', '', title),
        button('Закрыть', 'X', () => this.close()),
      ),
      content,
    )
    box.setAttribute('role', 'dialog')
    box.setAttribute('aria-label', title)
    box.onkeydown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        this.close()
      }
    }
    this.root.append(box)
    this.panel = box
    const bounds = this.root.getBoundingClientRect()
    const at =
      anchor?.getBoundingClientRect?.() ||
      anchor ||
      this.editor?.view.coordsAtPos(this.editor.state.selection.from)
    let x = at ? at.left - bounds.left : (bounds.width - box.offsetWidth) / 2
    let y = at ? at.bottom - bounds.top + 7 : 32
    box.style.left = Math.max(6, Math.min(x, bounds.width - box.offsetWidth - 8)) + 'px'
    box.style.top = Math.max(6, Math.min(y, bounds.height - box.offsetHeight - 8)) + 'px'
    focus?.focus({ preventScroll: true })
    return box
  }
  remember(key, field) {
    const page = this.page
    page.form ??= {}
    if (Object.hasOwn(page.form, key)) field.value = page.form[key]
    field.oninput = () => {
      page.form[key] = field.value
      this.changed()
    }
    return field
  }
  form(action, caption, ...children) {
    const submit = button(caption, 'Check', null, caption, 'sc-primary')
    submit.type = 'submit'
    const form = el('form', 'sc-stack', ...children, submit)
    form.onsubmit = (e) => {
      e.preventDefault()
      this.try(action)
    }
    return form
  }
  namePanel(anchor, create) {
    const key = create ? 'newTitle' : 'title'
    const current = create ? '' : this.world.title(this.context.target)
    const field = this.remember(key, input('Название полотна', current, 'Название полотна'))
    const form = this.form(
      () => {
        const id = this.context.target
        if (create) {
          const next = this.world.create(field.value)
          delete this.page.form[key]
          this.switchTo(next, 'write')
          this.editor.view.focus()
        } else {
          this.world.update(id, { name: field.value }, { name: current })
          delete this.page.form[key]
          this.close()
        }
        this.changed()
      },
      create ? 'Создать полотно' : 'Переименовать',
      field,
    )
    this.popup(create ? 'Новое полотно' : 'Название полотна', anchor, form, field)
    field.select()
  }
  linkPanel(anchor, createOnly = false) {
    const { editor, world } = this
    if (!editor) return
    if (createOnly && linkRange(editor).ref) {
      const end = linkRange(editor).selection.to
      editor.commands.setTextSelection(end)
    }
    const { ref, text, selection } = linkRange(editor)
    const doc = editor.state.doc
    const range = () => {
      ensure(
        editor === this.editor && doc.eq(editor.state.doc),
        'Текст изменился. Повторите выделение',
      )
      ensure(this.writable, 'Перейдите в режим правки')
      editor.view.dispatch(editor.state.tr.setSelection(selection))
    }
    if (
      !ref &&
      (!selection.$from.sameParent(selection.$to) || !selection.$from.parent.inlineContent)
    )
      return this.notify('Выберите текст внутри одного абзаца', true)
    const body = el('div', 'sc-stack')
    if (!this.writable && !ref) return this.notify('Перейдите в режим правки', true)
    if (!ref) {
      const key = 'create-' + selection.from
      const field = this.remember(key, input('Имя нового узла', text, 'Имя нового узла'))
      const create = button(
        'Создать узел и ссылку',
        'UserRoundPlus',
        () =>
          this.try(() => {
            range()
            const created = this.session.newNode(field.value)
            const tr = insertReference(editor.state, mention('node', created.id))
            if (this.dispatch(tr, { created, command: 'scenario.createLinked' })) {
              delete this.page.form[key]
              this.close()
              this.notify('Узел и ссылка созданы')
            }
          }),
        'Создать узел и ссылку',
        'sc-primary',
      )
      field.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          create.click()
        }
      }
      if (createOnly) {
        body.append(field, create)
        return this.popup('Новый узел', anchor, body, field)
      }
      body.append(field, create, el('div', 'sc-subtitle', 'Выбрать существующий объект'))
      const search = input('Поиск цели', '', 'Найти в библиотеке')
      const items = el('div', 'sc-options')
      const filter = () => {
        items.replaceChildren()
        for (const item of world
          .list()
          .filter(
            (i) =>
              i.id !== this.context.target &&
              i.name.toLowerCase().includes(search.value.toLowerCase()),
          )) {
          const buttonItem = button(
            'Вставить · ' + item.name,
            glyph(item),
            () =>
              this.try(() => {
                range()
                const m = mention(item.kind, item.id, text && text !== item.name ? text : '')
                if (this.dispatch(insertReference(editor.state, m), { command: 'scenario.link' }))
                  this.close()
              }),
            item.name,
          )
          buttonItem.append(el('small', '', types[item.kind]))
          items.append(buttonItem)
        }
        if (!items.childElementCount) items.append(el('p', 'sc-help', 'Нет совпадений'))
      }
      search.oninput = filter
      filter()
      body.append(search, items)
      if (!text)
        body.append(
          button(
            'Параметры фрагмента',
            'Rows3',
            () => this.properties(anchor, pieceAt(editor.state)),
            'Параметры фрагмента',
          ),
        )
      this.popup('Вставить ссылку', anchor, body, text ? field : search)
      return
    }

    const item = world.resolve(ref)
    if (item) {
      body.append(
        button('Открыть цель', 'ArrowUpRight', () => this.open(ref), item.name, 'sc-target'),
      )
      if (item.summary) body.append(el('div', 'sc-help', item.summary))
      if (this.materials?.quick) {
        const run = (label, action, symbol = 'Eye') =>
          body.append(
            button(
              label,
              symbol,
              () => {
                this.close(false)
                this.materials.run(item, action).catch((e) => this.notify(e.message, true))
              },
              label,
            ),
          )
        if (item.type === 'audio') {
          run('Включить фон', 'play', 'RefreshCw')
          run('Воспроизвести эффект', 'effect', 'Plus')
        } else run('Показать игрокам', 'show')
        if (item.kind === 'node') run('Разместить на карте', 'place', 'Map')
      }
      if (item.kind === 'node') {
        const edges = button(
          'Открыть отношения',
          'Network',
          () => this.open(ref, 'relations'),
          'Отношения',
        )
        body.append(edges)
        if (this.writable)
          body.append(
            button(
              'Свойства узла',
              'Pencil',
              () => {
                const name = input('Имя узла', item.name)
                const summary = input('Описание узла', item.summary)
                const form = this.form(
                  () => {
                    const changes = {}
                    if (name.value !== item.name) changes.name = name.value
                    if (summary.value !== item.summary) changes.summary = summary.value
                    if (Object.keys(changes).length) world.update(item.id, changes, item)
                    this.close()
                  },
                  'Применить свойства',
                  label('Имя', name),
                  label('Описание', summary),
                )
                this.popup('Свойства узла', anchor, form, name)
              },
              'Свойства узла',
            ),
          )
      }
    } else body.append(el('div', 'sc-help', 'Цель недоступна. Выберите другую или уберите ссылку.'))
    if (!this.writable) {
      this.popup('Просмотр ссылки', anchor, body)
      return
    }
    const choices = world.list().filter((i) => i.id !== this.context.target)
    const values = Object.fromEntries(
      choices.map((i) => [i.kind + ':' + i.id, types[i.kind] + ' · ' + i.name]),
    )
    const target = select('Цель', values, item ? ref.kind + ':' + ref.target : '')
    if (!item) target.add(new Option('Выберите цель', '', '', true), 0)
    const key = 'alias-' + ref.id
    if (!item && this.page.form) delete this.page.form[key]
    const alias = this.remember(
      key,
      input('Подпись', item ? ref.label : '', 'Автоматически по имени'),
    )
    const view = select('Вид', { compact: 'Компактный', wide: 'Расширенный' }, ref.view)
    const auto = button(
      'Автоматическая подпись',
      'RotateCcw',
      () => {
        alias.value = ''
        alias.oninput()
      },
      '',
    )
    const form = this.form(
      () => {
        range()
        const [kind, id] = target.value.split(':')
        ensure(world.resolve({ kind, target: id }), 'Выберите доступную цель')
        const attrs = { ...ref, kind, target: id, label: alias.value.trim(), view: view.value }
        if (
          this.dispatch(editor.state.tr.setNodeMarkup(selection.from, undefined, attrs), {
            command: 'scenario.link.update',
          })
        ) {
          delete this.page.form[key]
          this.close()
        }
      },
      'Применить',
      label('Цель', target),
      label('Подпись', el('div', 'sc-row', alias, auto)),
      label('Вид', view),
    )
    const unlink = button(
      'Убрать ссылку',
      'Unlink',
      () =>
        this.try(() => {
          range()
          const title = item ? ref.label || item.name : ''
          const tr = editor.state.tr
          if (title) tr.insertText(title, selection.from, selection.to)
          else tr.delete(selection.from, selection.to)
          if (this.dispatch(tr, { command: 'scenario.unlink' })) {
            delete this.page.form[key]
            this.close()
          }
        }),
      'Убрать ссылку',
      'sc-remove',
    )
    body.append(
      form,
      el(
        'p',
        'sc-help',
        item
          ? 'Останется обычный текст. Узел и отношения сохранятся.'
          : 'Удалится только это упоминание.',
      ),
      unlink,
    )
    this.popup('Параметры ссылки', anchor, body, alias)
  }
  properties(anchor, id) {
    if (!this.writable) return this.notify('Включите правку для изменения фрагмента')
    const { state } = this.editor
    const row = state.doc.nodeAt(position(state.doc, id))
    const panel = el('div', 'sc-stack')
    const kind = select('Тип фрагмента', kinds, row.attrs.kind)
    const key = 'group-' + id
    const group = this.remember(key, input('Группа', row.attrs.group, 'Например, «У причала»'))
    const access = select(
      'Доступ к тексту',
      { gm: 'Только мастер', players: 'Разрешить текст для показа' },
      row.attrs.shared ? 'players' : 'gm',
    )
    const run = (action, option) =>
      this.try(() => {
        ensure(this.editor.state.doc.eq(state.doc), 'Фрагмент изменился. Откройте меню заново')
        const tr = rearrange(this.editor.state, id, action, option)
        if (this.dispatch(tr, { command: 'scenario.arrange' })) {
          delete this.page.form[key]
          this.close()
        }
      })
    const moves = el('div', 'sc-row')
    for (const [name, title, mark] of [
      ['up', 'Выше', 'MoveUp'],
      ['down', 'Ниже', 'MoveDown'],
    ])
      moves.append(button('Фрагмент ' + title.toLowerCase(), mark, () => run(name), title))
    panel.append(moves)
    if (row.attrs.group)
      panel.append(
        el(
          'div',
          'sc-row',
          button('Группу выше', 'ChevronUp', () => run('groupUp'), 'Группу выше'),
          button('Группу ниже', 'ChevronDown', () => run('groupDown'), 'Группу ниже'),
        ),
      )
    panel.append(
      this.form(
        () =>
          run('properties', {
            kind: kind.value,
            group: group.value.trim(),
            shared: access.value === 'players',
          }),
        'Применить',
        label('Тип фрагмента', kind),
        label('Группа', group),
        label('Доступ к тексту', access),
        el('p', 'sc-help', 'Публикация выполняется отдельно в Presentation.'),
      ),
    )
    if (state.doc.childCount > 1)
      panel.append(
        button(
          'Удалить фрагмент',
          'Trash2',
          () => {
            if (confirm('Удалить фрагмент с текстом и ссылками? Узлы останутся в мире.'))
              run('delete')
          },
          'Удалить фрагмент',
          'sc-remove',
        ),
      )
    this.popup('Фрагмент', anchor, panel)
  }
  insertPanel(anchor) {
    const items = el('div', 'sc-stack')
    for (const [kind, title] of Object.entries(kinds))
      items.append(
        button(
          'Добавить · ' + title,
          kind === 'note' ? 'StickyNote' : 'FilePlus2',
          () =>
            this.try(() => {
              const state = this.editor.state
              this.dispatch(rearrange(state, pieceAt(state), 'insert', kind), {
                command: 'scenario.insert',
              })
              this.close()
            }),
          title,
        ),
      )
    this.popup('После текущего фрагмента', anchor, items)
  }
  find() {
    const query = input('Найти на полотне', this.page.query, 'Текст или ссылка')
    const info = el('div', 'sc-help')
    const seek = (delta = 0) => {
      this.page.query = query.value
      this.changed()
      const { state, view } = this.editor
      const hits = matches(state.doc, query.value, this.world.resolve)
      if (!hits.length) {
        info.textContent = query.value ? 'Ничего не найдено' : 'Введите запрос'
        return
      }
      const at = state.selection.from
      const hit =
        delta === -1
          ? hits.findLast((h) => h.from < at) || hits.at(-1)
          : hits.find((h) => (delta ? h.from > at : h.from >= at)) || hits[0]
      view.dispatch(
        state.tr.setSelection(TextSelection.create(state.doc, hit.from, hit.to)).scrollIntoView(),
      )
      info.textContent = 'Совпадение ' + (hits.indexOf(hit) + 1) + ' из ' + hits.length
    }
    query.oninput = () => seek()
    query.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        seek(e.shiftKey ? -1 : 1)
      }
    }
    const box = el(
      'div',
      'sc-stack',
      el(
        'div',
        'sc-row',
        query,
        button('Предыдущее', 'ChevronUp', () => seek(-1)),
        button('Следующее', 'ChevronDown', () => seek(1)),
      ),
      info,
    )
    this.popup('Найти на полотне', this.searchButton, box, query)
    query.select()
    seek()
  }
}
