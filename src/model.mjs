import { uid, slot, group, walk } from './spatial.mjs'
export const now = () => new Date().toISOString()
export const tables = ['categories', 'domains', 'nodes', 'templates']
export const empty = () => ({
  version: 2,
  projectId: uid(),
  categories: {},
  domains: {},
  nodes: {},
  templates: {},
})
export const ensure = (ok, msg = 'Некорректные данные') => {
  if (!ok) throw Error(msg)
}
export const validId = (id) =>
  typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id) && !(id in Object.prototype)
const str = (s) => typeof s === 'string'
const named = (s) => str(s) && s.trim().length > 0
const unique = (items) => {
  const set = new Set()
  ensure(Array.isArray(items))
  for (const i of items) {
    ensure(validId(i.id) && !set.has(i.id), 'Неверный или повторный ID')
    set.add(i.id)
  }
}
const themes = ['light', 'dark', 'inherit']
export function reference(n, settings = {}) {
  return {
    kind: 'node',
    id: uid(),
    label: '',
    view: '',
    icon: true,
    ...settings,
    target: n.id,
    fallback: nameOf(n),
  }
}
function validRef(r) {
  return (
    r?.kind === 'node' &&
    validId(r.id) &&
    validId(r.target) &&
    str(r.fallback) &&
    str(r.label) &&
    (!r.view || validId(r.view)) &&
    typeof r.icon === 'boolean'
  )
}
export class Registry {
  types = new Map()
  renderers = new Map()
  layouts = new Map()
  commands = new Map()
  register(kind, key, definition) {
    ensure(validId(key) && this[kind] instanceof Map && !this[kind].has(key), 'Повторная регистрация')
    this[kind].set(key, definition)
    return this
  }
}
export function defaults() {
  const r = new Registry()
  for (const [id, label, initial, validate] of [
    ['text', 'Текст', '', str],
    ['integer', 'Целое число', 0, Number.isSafeInteger],
    ['boolean', 'Флажок', false, (v) => typeof v === 'boolean'],
    [
      'date',
      'Игровая дата',
      '',
      (v) =>
        str(v) &&
        (!v ||
          (/^\d{4}-\d{2}-\d{2}$/.test(v) &&
            Number.isFinite(Date.parse(v)) &&
            new Date(v).toISOString().startsWith(v))),
    ],
    ['asset', 'Ресурс', null, (v) => v === null || (v?.kind === 'asset' && validId(v.target))],
    ['node', 'Ссылка на узел', null, (v) => v === null || validRef(v)],
    [
      'rich',
      'Текст со ссылками',
      [''],
      (v) => Array.isArray(v) && v.length > 0 && v.every((i) => str(i) || validRef(i)),
    ],
    [
      'term',
      'Значение словаря',
      null,
      (v, f, s) =>
        !!s.domains[f.domain]?.values.some((x) => x.id === v) || (v === null && !!s.domains[f.domain]),
    ],
  ])
    r.register('types', id, { label, initial, validate })
  for (const [id, label, level, accepts] of [
    ['auto', 'Основной', 'any'],
    ['compact', 'Компактный', 'any'],
    ['inline', 'В строку', 'any'],
    ['inspector', 'Инспектор', 'any'],
    ['interactive', 'Управление здоровьем', 'block', (b) => b.kind === 'health'],
    ['meter', 'Шкала', 'field', (f) => f.type === 'integer'],
  ])
    r.register('renderers', id, {
      label,
      level,
      accepts,
      ...(id === 'interactive'
        ? { minimum: 150, preferred: 245 }
        : id === 'compact'
          ? { minimum: 90, preferred: 154 }
          : {}),
    })
  for (const [id, label] of [
    ['spatial', 'Композиция'],
    ['list', 'Список'],
    ['grid', 'Сетка'],
    ['timeline', 'Хронология'],
  ])
    r.register('layouts', id, { label })
  return r
}
export const compatible = (def, obj) =>
  !!def &&
  (def.level === 'any' || def.level === (obj.fields ? 'block' : 'field')) &&
  (!def.accepts || def.accepts(obj))
export function field(label, type = 'text', value = '', key = uid(), extra = {}) {
  return { id: uid(), label, type, value, key, ...extra }
}
export const view = (name, items, axis = 'column') => ({
  id: uid(),
  name,
  theme: 'inherit',
  layout: 'spatial',
  root: group(
    items.map((i) => slot(i.id)),
    axis,
  ),
})
export function block(label, fields = [], kind = 'custom', axis = 'column') {
  const time = now()
  return {
    id: uid(),
    label,
    kind,
    fields,
    createdAt: time,
    updatedAt: time,
    views: [view(label, fields, axis)],
  }
}
export function node(name, category, more = []) {
  const identification = block(
    'Идентификация',
    [
      field('Имя', 'text', name, 'name'),
      field('Другие имена', 'text', '', 'aliases'),
      field('Описание', 'text', '', 'summary'),
    ],
    'identification',
  )
  const blocks = [identification, ...more],
    time = now()
  return {
    id: uid(),
    category,
    blocks,
    createdAt: time,
    updatedAt: time,
    views: [view('Карточка', blocks)],
    secret: false,
  }
}
export const byKey = (b, key) => b.fields.find((f) => f.key === key)
export const identity = (n) => n.blocks.find((b) => b.kind === 'identification')
export const nameOf = (n) => byKey(identity(n), 'name').value
export const health = () =>
  block(
    'Здоровье',
    [
      field('Текущие', 'integer', 18, 'hp'),
      field('Предел', 'integer', 24, 'max'),
      field('Временные', 'integer', 0, 'temp'),
    ],
    'health',
    'row',
  )
export function changeHP(b, delta) {
  ensure(b?.kind === 'health')
  const hp = byKey(b, 'hp'),
    max = byKey(b, 'max').value,
    temp = byKey(b, 'temp')
  if (delta === 'reset') {
    hp.value = max
    temp.value = 0
    return
  }
  ensure(Number.isSafeInteger(delta))
  const absorbed = Math.min(temp.value, Math.max(0, -delta))
  temp.value -= absorbed
  hp.value = Math.max(0, Math.min(max, hp.value + delta + absorbed))
}
export function* references(n) {
  for (const b of n.blocks)
    for (const f of b.fields) {
      if (f.type === 'node' && f.value) yield f.value
      if (f.type === 'rich') for (const part of f.value) if (!str(part)) yield part
    }
}
function validateViews(obj, items, r) {
  unique(obj.views)
  ensure(obj.views.length > 0)
  const targets = new Map(items.map((i) => [i.id, i]))
  for (const v of obj.views) {
    ensure(
      named(v.name) &&
        themes.includes(v.theme) &&
        r.layouts.has(v.layout) &&
        Array.isArray(v.root.children),
      'Неверное представление',
    )
    const slots = [...walk(v.root)]
    unique(slots)
    for (const c of slots) {
      if (c.children) {
        ensure(
          Array.isArray(c.children) &&
            ['row', 'column'].includes(c.axis) &&
            !c.target &&
            (!c.theme || themes.includes(c.theme)) &&
            (!c.label || str(c.label)),
        )
        continue
      }
      const target = targets.get(c.target)
      ensure(
        target && themes.includes(c.theme) && compatible(r.renderers.get(c.renderer), target),
        'Несовместимый визуализатор',
      )
      ensure(!c.view || target.views?.some((x) => x.id === c.view), 'Нет представления')
    }
  }
}
const time = (t) => str(t) && Number.isFinite(Date.parse(t))
export function validate(table, x, s, r) {
  ensure(validId(x.id))
  if (table !== 'nodes') ensure(named(x.name), 'Укажите название')
  if (table === 'categories') {
    ensure(str(x.group))
    return
  }
  if (table === 'domains') {
    unique(x.values)
    ensure(x.values.every((v) => named(v.label)))
    return
  }
  if (table === 'templates') {
    ensure(['node', 'block'].includes(x.kind) && Number.isSafeInteger(x.version) && x.version > 0)
    ensure(x.kind === 'node' || x.schema.kind !== 'identification')
    return validate(
      'nodes',
      x.kind === 'node' ? x.schema : node('Пример', Object.keys(s.categories)[0], [x.schema]),
      s,
      r,
    )
  }
  ensure(
    s.categories[x.category] &&
      validId(x.category) &&
      typeof x.secret === 'boolean' &&
      time(x.createdAt) &&
      time(x.updatedAt),
    'Нет категории или служебных данных',
  )
  unique(x.blocks)
  ensure(
    x.blocks.filter((b) => b.kind === 'identification').length === 1,
    'Нужен ровно один блок идентификации',
  )
  const ids = [...x.blocks]
  for (const b of x.blocks) {
    ensure(named(b.label) && validId(b.kind) && time(b.createdAt) && time(b.updatedAt))
    unique(b.fields)
    ids.push(...b.fields)
    ensure(new Set(b.fields.map((f) => f.key)).size === b.fields.length, 'Ключи полей повторяются')
    for (const f of b.fields) {
      ensure(
        validId(f.key) && named(f.label) && r.types.get(f.type)?.validate(f.value, f, s),
        'Проверьте поле «' + f.label + '»',
      )
      if (f.type === 'term') ensure(validId(f.domain))
    }
    if (b.kind === 'identification') {
      ensure(
        ['name', 'summary', 'aliases'].every((k) => byKey(b, k)?.type === 'text') && named(nameOf(x)),
        'Укажите имя узла',
      )
    }
    if (b.kind === 'health') {
      ensure(
        ['hp', 'temp', 'max'].every((k) => byKey(b, k)?.type === 'integer' && byKey(b, k).value >= 0) &&
          byKey(b, 'max').value > 0 &&
          byKey(b, 'hp').value <= byKey(b, 'max').value,
        'Проверьте предел и текущее здоровье',
      )
    }
    validateViews(b, b.fields, r)
  }
  unique([...ids, ...references(x)])
  validateViews(x, x.blocks, r)
}
export function check(s, r = defaults()) {
  ensure(
    s?.version === 2 &&
      validId(s.projectId) &&
      (!s.start || (Array.isArray(s.start) && s.start.every(validId))),
    'Ожидается проект Nexus 0.2',
  )
  for (const t of tables) {
    ensure(s[t] && typeof s[t] === 'object' && !Array.isArray(s[t]))
    for (const [id, x] of Object.entries(s[t])) {
      ensure(id === x.id)
      validate(t, x, s, r)
    }
  }
  ensure(Object.keys(s.categories).length > 0)
  return s
}
// Clone ownership and presentation IDs. External node, asset and dictionary targets stay linked.
export function fork(source) {
  const x = structuredClone(source),
    ids = new Map()
  const fresh = (obj) => {
    const old = obj.id
    obj.id = uid()
    ids.set(old, obj.id)
  }
  function visit(obj) {
    fresh(obj)
    if (obj.createdAt) obj.createdAt = obj.updatedAt = now()
    for (const child of obj.blocks ?? obj.fields ?? []) visit(child)
    if (obj.type === 'rich') for (const p of obj.value) if (!str(p)) fresh(p)
    if (obj.type === 'node' && obj.value) fresh(obj.value)
    for (const v of obj.views ?? []) {
      fresh(v)
      for (const item of walk(v.root)) {
        fresh(item)
        if (item.target) item.target = ids.get(item.target)
        if (item.view) item.view = ids.get(item.view)
      }
    }
  }
  visit(x)
  return x
}
export function template(name, obj, r = defaults(), native = false) {
  const schema = fork(obj)
  if (!native) {
    for (const b of schema.blocks ?? [schema])
      for (const f of b.fields) {
        if (b.kind === 'health' && ['hp', 'max', 'temp'].includes(f.key)) {
          f.value = f.key === 'temp' ? 0 : 10
          continue
        }
        f.value =
          b.kind === 'identification' && f.key === 'name'
            ? 'Без имени'
            : structuredClone(r.types.get(f.type).initial)
      }
    if (schema.blocks) schema.secret = false
  }
  return { id: uid(), name, kind: obj.blocks ? 'node' : 'block', version: 1, schema, native }
}
export function instantiate(t, name, category) {
  const x = fork(t.schema)
  if (t.kind === 'node') {
    byKey(identity(x), 'name').value = name
    x.category = category ?? x.category
  }
  x.templateId = t.id
  x.templateVersion = t.version
  return x
}
export function add(owner, obj, visual = owner.views[0]) {
  ;(owner.blocks ?? owner.fields).push(obj)
  visual.root.children.push(slot(obj.id))
}
export function remove(owner, obj) {
  ensure(obj.kind !== 'identification', 'Блок идентификации обязателен')
  const key = owner.blocks ? 'blocks' : 'fields'
  owner[key] = owner[key].filter((c) => c.id !== obj.id)
  for (const v of owner.views)
    for (const c of walk(v.root))
      if (c.children) c.children = c.children.filter((i) => i.target !== obj.id)
}
