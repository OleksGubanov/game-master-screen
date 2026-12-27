import {
  block,
  field,
  fork,
  add,
  nameOf,
  definition,
  definitionUsers,
  reviseDefinition,
  copyDefinition,
  walk,
  applySheet,
  recommended,
} from '../core.mjs'
import { div, btn, input, el, form, ask, menu, popup, close, select } from './ui.mjs'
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
      create: (q) =>
        ask(a, 'Название блока', q, (name) => {
          const def = definition(block(name))
          s.transact('definition.create', (tx) => tx.put('definitions', def))
          editDefinition(d, a, def.id)
        }),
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
export function editDefinition(d, a, id) {
  const s = d.store,
    def = s.get('definitions', id),
    users = definitionUsers(s, id)
  form(
    a,
    'Общее определение',
    (p) => {
      div(p, 'muted', 'Изменятся все потребители · ' + users.length)
      div(p, 'tag-list', users.join(' · '))
      const label = input(p, def.name, 'Название блока')
      const fields = def.schema.fields.map((f) => input(p, f.label, 'Поле · ' + f.label))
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
      btn(p, '＋ Поле', append, 'small')
      return () => {
        const b = structuredClone(def.schema)
        b.label = label.value.trim()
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
        reviseDefinition(s, def, b)
      }
    },
    (run) => run(),
    'Обновить у всех',
  )
}
function showUsers(a, users) {
  const { panel: p } = popup(a, 'guide')
  el(p, 'h3', '', 'Потребители · ' + users.length)
  for (const name of users) div(p, 'prose', name)
  btn(p, 'Закрыть', () => close())
}
export function consumers(d, id) {
  const s = d.store,
    out = []
  for (const n of s.values('nodes'))
    if ([n, ...n.blocks].some((o) => o.views.some((v) => v.shared === id))) out.push(nameOf(n))
  for (const t of s.values('templates')) {
    if (
      t.kind === 'visualization'
        ? [...walk(t.layout.root)].some((i) => i.nested === id || i.blockView === id)
        : [t.schema, ...(t.schema.blocks ?? [])].some((b) => b.views.some((v) => v.shared === id))
    )
      out.push('Шаблон · ' + t.name)
  }
  for (const dock of d.app.docks)
    if (dock.shared === id) out.push('Панель ' + (dock.id === 'left' ? 'A' : 'B'))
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
  if (!d.editing) {
    d.shared = t.id
    d.view = owner.views.find((v) => v.shared === t.id)?.id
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
export function dockControls(d, p, n, v) {
  btn(
    p,
    'Виды',
    (_, a) => viewLibrary(d, a, n, (t) => assignView(d, n, t)),
    'small',
    'Библиотека видов',
  )
  if (v.shared) userButton(d, p, v.shared)
  const rerender = () => d.render()
  btn(
    p,
    Math.round((d.scale ?? 1) * 100) + '%',
    (_, a) =>
      menu(a, [
        ...[0.65, 0.8, 1, 1.25, 1.5, 2].map((scale) => [
          scale * 100 + '%',
          () => {
            d.scale = scale
            rerender()
          },
        ]),
        [
          d.pinned ? 'Открепить объект' : 'Закрепить объект',
          () => {
            d.pinned = !d.pinned
            d.follow = false
            rerender()
          },
        ],
        [
          d.follow ? 'Не следовать за выбором' : 'Следовать за другой панелью',
          () => {
            d.follow = !d.follow
            d.pinned = false
            if (d.follow && d.other?.target) d.open(d.other.target)
            else rerender()
          },
        ],
        [
          'Во весь экран',
          () =>
            document.fullscreenElement ? document.exitFullscreen() : d.root.requestFullscreen(),
        ],
      ]),
    'small',
    'Масштаб и источник',
  )
}
