import { template, node, add, ensure, fork, walk, nameOf, sheet, view, uid } from '../core.mjs'
import { btn, div, input, form, ask, notice } from './ui.mjs'
import { blockLibrary } from './catalog.mjs'
export function templateUsers(store, id) {
  return store
    .values('nodes')
    .filter((x) => x.templateId === id || x.blocks.some((b) => b.templateId === id))
    .map(nameOf)
}
export function editTemplate(d, a, source) {
  const store = d.store
  const work = source
    ? structuredClone(source.schema)
    : node('Без имени', store.values('categories')[0].id)
  form(
    a,
    'Структура шаблона',
    (p) => {
      const title = input(p, source?.name, 'Название шаблона')
      div(
        p,
        'muted',
        'Изменения применятся к новым объектам. Существующие экземпляры сохранят значения.',
      )
      const list = div(p, 'template-list')
      const draw = () => {
        list.replaceChildren()
        for (const b of work.blocks) {
          const row = div(list, 'line')
          div(row, 'grow', b.label + ' · ' + b.fields.length)
          if (!['identification', 'tags'].includes(b.kind))
            btn(
              row,
              '−',
              () => {
                ensure(
                  !work.views.some(
                    (v) => v.shared && [...walk(v.root)].some((i) => i.target === b.id),
                  ),
                  'Сначала создайте локальный вид без общей привязки',
                )
                work.blocks.splice(work.blocks.indexOf(b), 1)
                for (const v of work.views)
                  for (const group of walk(v.root))
                    if (group.children)
                      group.children = group.children.filter((i) => i.target !== b.id)
                draw()
                p.dispatchEvent(new Event('input', { bubbles: true }))
              },
              'small',
              'Убрать · ' + b.label,
            )
        }
      }
      draw()
      btn(p, '＋ Добавить блок', (_, anchor) =>
        blockLibrary(d, anchor, (b) => {
          add(work, b)
          draw()
          p.dispatchEvent(new Event('input', { bubbles: true }))
        }),
      )
      return title
    },
    (title) => {
      const name = title.value.trim()
      ensure(name, 'Укажите название')
      ensure(!source || store.get('templates', source.id) === source, 'Шаблон уже изменён')
      const t = source
        ? { ...source, name, schema: work, version: source.version + 1 }
        : template(name, work, store.registry)
      store.transact('template.save', (tx) => tx.put('templates', t))
    },
    'Сохранить шаблон',
  )
}
export function newView(d, a) {
  ask(a, 'Название вида', '', (name) => {
    const base = node('Пример', d.store.values('categories')[0].id)
    const t = sheet(name, base, view(name, []), d.store.registry)
    d.store.transact('template.create', (tx) => tx.put('templates', t), { lane: 'layout' })
    notice('Вид создан. Выберите его для настройки в конструкторе.')
  })
}
export function copyResource(d, a, x) {
  ask(a, 'Название копии', x.name + ' · копия', (name) => {
    const copy = { ...structuredClone(x), id: uid(), version: 1, name, native: false }
    if (x.kind === 'node') copy.schema = fork(x.schema)
    else {
      copy.layout.id = uid()
      copy.layout.name = name
    }
    d.store.transact('template.create', (tx) => tx.put('templates', copy), {
      lane: x.kind === 'node' ? 'data' : 'layout',
    })
  })
}
