import {
  block,
  field,
  fork,
  add,
  nameOf,
  isResource,
  definition,
  definitionUsers,
  reviseDefinition,
  copyDefinition,
  walk,
  applySheet,
  recommended,
} from '../core.mjs'
import { div, btn, input, el, form, ask, menu, popup, select, notice } from './ui.mjs'
import { pickItem } from './picker.mjs'
import { choices, tagItems } from './tag-editor.mjs'
import { guardInline } from './interaction.mjs'
export function blockLibrary(d, a, insert) {
  const s = d.store
  const list = s
    .values('definitions')
    .filter((x) => !['identification', 'tags'].includes(x.schema.kind))
  pickItem(
    s,
    a,
    'definitions',
    list.map((x) => ({
      ...x,
      detail: 'Версия ' + x.version + ' · ' + x.schema.fields.map((f) => f.label).join(', '),
    })),
    {
      title: 'Библиотека блоков',
      create: (q) => editDefinition(d, a, null, q, insert),
      pick: (id) => {
        const def = s.get('definitions', id)
        if (insert) return insert(fork(def.schema))
        menu(a, [
          [def.name],
          ['Изменить общее определение…', () => editDefinition(d, a, id)],
          [
            'Создать независимую копию…',
            () =>
              ask(a, 'Название копии', def.name + ' · копия', (name) => {
                const copy = copyDefinition(def, name)
                s.transact('definition.copy', (tx) => tx.put('definitions', copy))
                editDefinition(d, a, copy.id)
              }),
          ],
          ['Потребители…', () => showUsers(a, definitionUsers(s, id))],
          d.editing && ['Добавить объекту', () => d.edit(() => add(d.model, fork(def.schema)))],
        ])
      },
    },
  )
}
export function editDefinition(d, a, id, initial = '', insert) {
  const s = d.store,
    def = id ? s.get('definitions', id) : definition(block(initial)),
    users = id ? definitionUsers(s, id) : []
  form(
    a,
    id ? 'Общее определение' : 'Создать определение',
    (p) => {
      div(p, 'prose', 'Определение задаёт поля блока. Значения у каждого объекта свои.')
      if (id) div(p, 'muted', 'Изменятся все потребители · ' + users.length)
      if (id && !['tags', 'identification'].includes(def.schema.kind))
        btn(
          p,
          'Создать независимую копию…',
          (_, anchor) =>
            ask(anchor, 'Имя копии', def.name + ' · копия', (name) => {
              const copy = copyDefinition(def, name)
              s.transact('definition.copy', (tx) => tx.put('definitions', copy))
              notice('Создана копия сохранённого определения')
            }),
          'small',
        )
      div(p, 'tag-list', users.join(' · '))
      const label = input(p, def.name, 'Название блока')
      let health
      if (isResource(def.schema)) {
        const row = el(p, 'label', 'line', 'Назначить механику урона и лечения')
        health = el(row, 'input')
        health.type = 'checkbox'
        health.checked = !!def.health
      }
      div(p, 'eyebrow', 'Поля · ревизия ' + def.version)
      const fields = def.schema.fields.map((f) => {
        const row = div(p, 'schema-field')
        const label = input(row, f.label, 'Поле · ' + f.label)
        const info = el(row, 'details', 'options')
        el(info, 'summary', '', s.registry.types.get(f.type)?.label ?? f.type)
        div(info, 'muted', 'Ключ · ' + f.key + ' · Для смены типа нужна миграция')
        return label
      })
      const rows = div(p),
        lines = []
      function append() {
        const row = div(rows, 'line')
        const name = input(row, '', 'Новое поле')
        const type = select(
          row,
          [...s.registry.types]
            .filter(([id]) => !['term', 'multi'].includes(id))
            .map(([id, x]) => [id, x.label]),
          'text',
          () => {},
          'Тип поля',
        )
        lines.push([name, type])
      }
      btn(p, '＋ Поле', append, 'small schema-add')
      if (!id) append()
      return () => {
        const b = structuredClone(def.schema)
        b.label = label.value.trim()
        if (!b.label) throw Error('Укажите название блока')
        if (!id) b.views[0].name = b.label
        b.fields.forEach((f, j) => (f.label = fields[j].value.trim()))
        for (const [name, type] of lines)
          if (name.value.trim())
            add(
              b,
              field(
                name.value.trim(),
                type.value,
                structuredClone(s.registry.types.get(type.value).initial),
              ),
            )
        if (
          users.length &&
          !confirm(
            'Обновить определение у всех потребителей (' + users.length + ')? Значения сохранятся.',
          )
        )
          return false
        if (id) reviseDefinition(s, def, b, health?.checked)
        else {
          if (!b.fields.length) throw Error('Назовите хотя бы одно поле')
          const created = definition(b, s.registry)
          s.transact('definition.create', (tx) => tx.put('definitions', created))
          if (insert)
            queueMicrotask(() =>
              menu(a, [
                [created.name],
                ['Добавить объекту', () => insert(fork(created.schema))],
                ['Закрыть', () => {}],
              ]),
            )
        }
      }
    },
    (run) => run(),
    id ? 'Обновить у всех' : 'Сохранить определение',
  )
}
export function showUsers(a, users) {
  const { panel } = popup(a, 'usage')
  el(panel, 'h3', '', 'Потребители · ' + users.length)
  const search = input(panel, '', 'Поиск потребителей')
  const results = div(panel, 'usage-list')
  function draw() {
    results.replaceChildren()
    for (const item of users) {
      const name = typeof item === 'string' ? item : item.name
      if (!name.toLocaleLowerCase().includes(search.value.toLocaleLowerCase())) continue
      if (item.open) btn(results, name, item.open, 'prose', 'Показать на объекте · ' + name)
      else div(results, 'prose', name)
    }
    if (!results.childElementCount)
      div(results, 'muted', users.length ? 'Нет совпадений' : 'Пока нет подключений')
  }
  search.oninput = draw
  search.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      results.querySelector('button')?.click()
    }
  }
  draw()
}
export function consumers(d, id, preview) {
  const s = d.store,
    out = []
  for (const n of s.values('nodes'))
    if ([n, ...n.blocks].some((o) => o.views.some((v) => v.shared === id))) {
      if (!s.resolve(n.id, d.allowed)) out.push('Недоступный объект')
      else out.push(preview ? { name: nameOf(n), open: () => preview(n.id) } : nameOf(n))
    }
  for (const t of s.values('templates')) {
    if (
      t.kind === 'visualization'
        ? [...walk(t.layout.root)].some((i) => i.nested === id || i.blockView === id)
        : [t.schema, ...(t.schema.blocks ?? [])].some((b) => b.views.some((v) => v.shared === id))
    )
      out.push('Шаблон · ' + t.name)
  }
  for (const dock of d.app.docks ?? []) if (dock.shared === id) out.push(dock.caption ?? 'Карточки')
  return out
}
export function userButton(d, p, id) {
  const users = consumers(d, id)
  btn(p, 'Общий · ' + users.length, (_, a) => showUsers(a, users), 'small', 'Потребители вида')
}
export function viewLibrary(d, a, owner, assign, all = false) {
  const s = d.store
  const items = s
    .values('templates')
    .filter(
      (t) =>
        t.kind === 'visualization' &&
        (owner.blocks ? t.level === 'node' : t.level === 'block' && t.role === owner.defId),
    )
  const match = (t) => recommended(t, d.model, s)
  const options = items
    .filter((t) => all || match(t))
    .map((t) => ({
      ...t,
      detail: (match(t) ? 'По тегам · ' : '') + 'Потребители · ' + consumers(d, t.id).length,
    }))
  pickItem(s, a, 'views', options, {
    title: all ? 'Все виды' : 'Рекомендованные виды',
    empty: 'Нет рекомендаций. Откройте все виды.',
    pick: (id) => assign(s.get('templates', id)),
    alternate: [all ? 'По тегам' : 'Все виды', () => viewLibrary(d, a, owner, assign, !all)],
  })
}
export function assignView(d, owner, t) {
  if (!guardInline(d)) return
  if (!d.design) {
    d.viewOrigin = undefined
    d.shared = t.id
    d.view = owner.views.find((v) => v.shared === t.id)?.id
    d.render()
    return
  }
  if (owner.blocks && !d.draft.dirty) {
    d.shared = t.id
    d.view = owner.views.find((v) => v.shared === t.id)?.id
    d.viewOrigin = undefined
    d.preview = false
    d.render()
    return
  }
  d.layout(() => {
    const v = owner.views.find((v) => v.shared === t.id) ?? applySheet(t, owner)
    d.chooseView(owner, v.id)
    d.design = true
    d.preview = false
  })
}
export function viewTags(d, a, t) {
  form(
    a,
    'Рекомендовать по тегам',
    (p) => choices(p, 'Теги', tagItems(d.store), t.tags ?? []),
    (read) => {
      d.store.transact(
        'view.tags',
        (tx) => {
          const v = tx.edit('templates', t.id)
          v.tags = read()
          v.version++
        },
        { lane: 'layout' },
      )
    },
  )
}
