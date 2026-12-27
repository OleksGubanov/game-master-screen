import { resource, collection, config } from './functions.mjs'
import { upgrade } from './migration.mjs'
import { applySheet, sheet } from './sheets.mjs'
import {
  empty,
  fork,
  node,
  block,
  field,
  health,
  template,
  instantiate,
  reference,
  byKey,
  identity,
} from './model.mjs'
import { uid, slot, group } from './spatial.mjs'
export function classicSeed() {
  const s = empty()
  delete s.foundation
  for (const [id, name, group] of [
    ['person', 'Персонажи', 'Участники'],
    ['place', 'Локации', 'Мир'],
    ['item', 'Предметы', 'Мир'],
    ['event', 'События', 'Сюжет'],
    ['quest', 'Задачи', 'Сюжет'],
  ])
    s.categories[id] = { id, name, group }
  s.domains.profession = {
    id: 'profession',
    name: 'Класс',
    values: ['Следопыт', 'Паладин', 'Плут', 'Воин', 'Жрец'].map((label) => ({ id: uid(), label })),
  }
  const event = () =>
    block(
      'Событие',
      [
        field('Игровая дата', 'date', '', 'date'),
        field('Что произошло', 'rich', [''], 'story'),
        field('Связь', 'node', null, 'link'),
      ],
      'event',
    )
  const motivation = block('Мотивация', [field('Цель'), field('Препятствие')], 'motive')
  const motive = () => fork(motivation)
  const ability = () =>
    block(
      'Характеристики',
      ['Сила', 'Ловкость', 'Телосложение', 'Интеллект', 'Мудрость', 'Харизма'].map((label, i) =>
        field(label, 'integer', 10, 'ability' + i),
      ),
      'ability',
      'row',
    )
  const hero = () =>
    node('Герой', 'person', [
      health(),
      ability(),
      block('Профиль', [
        field('Класс', 'term', null, 'class', { domain: 'profession' }),
        field('Уровень', 'integer', 1),
        field('Биография', 'rich', ['']),
      ]),
    ])
  const heather = () => node('Участник', 'person', [health(), motive(), event()])
  function native(name, x) {
    const t = template(name, x, undefined, true)
    s.templates[t.id] = t
    return t
  }
  const dnd = native('D&D · Герой', hero()),
    ale = native('Вересковый мёд · Участник', heather())
  for (const b of [
    health(),
    ability(),
    event(),
    motive(),
    block('Заметка', [field('Запись', 'rich', [''])]),
    block('Связь', [field('Узел', 'node', null)]),
  ])
    native(b.label, b)
  const miron = instantiate(ale, 'Мирон'),
    father = instantiate(ale, 'Отец-пикт'),
    paladin = instantiate(dnd, 'Элиан')
  const cliff = node('Утёс', 'place')
  const describe = (n, aliases, summary) => {
    byKey(identity(n), 'aliases').value = aliases
    byKey(identity(n), 'summary').value = summary
  }
  describe(
    miron,
    'Следопыт',
    'Читает следы даже в заболоченной низине. Ночью стрелял по приказу командира.',
  )
  describe(father, 'Медовар', 'Последний хранитель секрета верескового мёда.')
  describe(cliff, 'Каменный круг', 'Под обрывом на песке осталась лодка.')
  describe(paladin, 'Паладин', 'Клянётся защищать путников.')
  paladin.blocks[3].fields[0].value = s.domains.profession.values[1].id
  miron.blocks[2].fields[0].value = 'Узнать, кто бежал через топи'
  miron.blocks[2].fields[1].value = 'Туман скрывает тропу'
  father.blocks[2].fields[0].value = 'Спасти сына'
  const e = miron.blocks[3]
  byKey(e, 'date').value = '0842-06-12'
  byKey(e, 'story').value = [
    'У костра остался ',
    reference(father),
    '. Следы ведут на ',
    reference(cliff),
    '.',
  ]
  byKey(e, 'link').value = reference(father)
  const hp = miron.blocks[1],
    v = miron.views[0]
  v.root.children[1].renderer = 'interactive'
  v.root.children.splice(2, 0, group([slot(hp.id, 'compact'), slot(hp.id, 'inline')], 'row', false))
  v.root.children.push(slot(hp.id, 'inspector'))
  for (const n of [miron, father, paladin, cliff]) s.nodes[n.id] = n
  s.start = [miron.id, father.id]
  return s
}
export function seed() {
  const s = upgrade(classicSeed())
  const [miron, father, hero] = Object.values(s.nodes)
  for (const [n, icon] of [
    [miron, '🏹'],
    [father, '🍯'],
    [hero, '🛡️'],
  ])
    identity(n).appearance = { icon }
  const mental = resource(
    'Самообладание',
    'mental',
    {
      icon: '☾',
      initial: 7,
      color: '#9785e8',
      variant: 'ring',
      actions: config().actions.map((a, i) => ({
        ...a,
        label: ['Стресс', 'Покой', 'Задать', 'Сброс'][i],
      })),
    },
    10,
  )
  const inventory = collection(
    'Инвентарь',
    [
      field('Предмет', 'node', null, 'item'),
      field('Количество', 'integer', 1, 'count'),
      field('С собой', 'boolean', true, 'equipped'),
    ],
    'inventory',
    true,
  )
  for (const b of [
    mental,
    inventory,
    resource('Мана', 'mana', { icon: '✦', initial: 5, variant: 'segments', color: '#599ee9' }, 8),
  ]) {
    const t = template(b.label, b, undefined, true)
    s.templates[t.id] = t
  }
  father.blocks.splice(2, 0, mental)
  father.views[0].root.children[1].renderer = 'interactive'
  father.views[0].root.children.splice(2, 0, slot(mental.id, 'interactive'))
  for (const n of [miron, father]) {
    const j = n.blocks.find((b) => b.kind === 'collection')
    for (const rec of j.records) {
      rec.fields = rec.fields.filter((f) => f.key !== 'link')
      delete rec.legacy
    }
  }
  const memory = father.blocks.find((b) => b.kind === 'collection').records[0]
  byKey(memory, 'date').value = 'После ночного побега'
  byKey(memory, 'story').value = ['Молчит, когда ', reference(miron), ' спрашивает о сыне.']
  const v = sheet('Общий лист отряда', miron, miron.views[0])
  v.layout.name = v.name
  s.templates[v.id] = v
  applySheet(v, miron)
  applySheet(v, father)
  return s
}
export function migrate(old) {
  const s = classicSeed()
  s.nodes = {}
  delete s.start
  for (const d of old.domains) s.domains[d.id] = d
  const convert = (t) =>
    block(
      t.name,
      t.fields.map((f) =>
        field(
          f.name,
          f.type,
          { integer: 0, boolean: false, text: '' }[f.type] ?? null,
          f.id,
          f.domainId ? { domain: f.domainId } : {},
        ),
      ),
    )
  for (const t of old.templates)
    s.templates[t.id] = { id: t.id, version: 1, name: t.name, kind: 'block', schema: convert(t) }
  for (const x of old.nodes) {
    const n = node(x.name, 'person')
    n.id = x.id
    for (const b of x.blocks) {
      const y = instantiate(s.templates[b.templateId])
      y.id = b.id
      y.createdAt = b.createdAt
      y.updatedAt = b.updatedAt
      y.group = b.group
      for (const f of y.fields) {
        const v = b.values[f.key]
        if (v !== undefined)
          f.value =
            f.type === 'node'
              ? {
                  id: uid(),
                  kind: 'node',
                  target: v,
                  fallback: old.nodes.find((x) => x.id === v)?.name ?? 'Узел',
                  label: '',
                  view: '',
                  icon: true,
                }
              : v
      }
      n.blocks.splice(-1, 0, y)
      n.views[0].root.children.push(slot(y.id))
    }
    s.nodes[n.id] = n
  }
  return upgrade(s)
}
