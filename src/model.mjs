import {
  checkRoles,
  validateResource,
  isResource,
  variants,
  validImage,
  adjust,
  slotIndex,
} from './functions.mjs'
import { checkAddress, checkLocations, checkRelation } from './world.mjs'
import { checkComponent } from './definitions.mjs'
import { checkTag, checkPack, checkGraph, refs, tagsBlock } from './classification.mjs'
import { validateSheet } from './sheets.mjs'
import { uid, slot, group, walk } from './spatial.mjs'
export const now = () => new Date().toISOString()
export const tables = [
  'categories',
  'domains',
  'nodes',
  'templates',
  'definitions',
  'tags',
  'packs',
  'relations',
]
export const empty = () => ({
  version: 2,
  foundation: 26,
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
    fallback: byKey(identity(n), 'name').value,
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
    typeof r.icon === 'boolean' &&
    (!r.symbol || str(r.symbol))
  )
}
export class Registry {
  types = new Map()
  renderers = new Map()
  layouts = new Map()
  commands = new Map()
  register(kind, key, definition) {
    ensure(
      (kind === 'commands'
        ? typeof key === 'string' && key.split('.').every(validId)
        : validId(key)) &&
        this[kind] instanceof Map &&
        !this[kind].has(key),
      'Повторная регистрация',
    )
    this[kind].set(key, definition)
    return this
  }
}
export function defaults() {
  const r = new Registry()
  for (const [id, label, initial, validate] of [
    ['text', 'Текст', '', str],
    ['number', 'Число', 0, Number.isFinite],
    [
      'multi',
      'Несколько значений',
      [],
      (v, f, s) =>
        Array.isArray(v) &&
        new Set(v).size === v.length &&
        !!s.domains[f.domain] &&
        v.every((id) => s.domains[f.domain].values.some((x) => x.id === id)),
    ],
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
    [
      'asset',
      'Ресурс',
      null,
      (v) => v === null || (v?.kind === 'asset' && (validId(v.target) || validImage(v.image))),
    ],
    ['node', 'Ссылка на узел', null, (v) => v === null || validRef(v)],
    [
      'rich',
      'Текст со ссылками',
      [''],
      (v) =>
        Array.isArray(v) &&
        v.length > 0 &&
        v.every(
          (i) =>
            str(i) ||
            validRef(i) ||
            (i?.kind === 'text' &&
              str(i.text) &&
              Array.isArray(i.marks) &&
              i.marks.every((m) => ['bold', 'italic', 'strike', 'underline'].includes(m))),
        ),
    ],
    [
      'term',
      'Значение словаря',
      null,
      (v, f, s) =>
        !!s.domains[f.domain]?.values.some((x) => x.id === v) ||
        (v === null && !!s.domains[f.domain]),
    ],
  ])
    r.register('types', id, { label, initial, validate })
  for (const [id, label, level, accepts] of [
    ['auto', 'Основной', 'any'],
    ['compact', 'Компактный', 'any'],
    ['inline', 'В строку', 'any'],
    ['inspector', 'Инспектор', 'any'],
    ['interactive', 'Управление ресурсом', 'block', isResource],
    ...Object.entries(variants)
      .filter(([id]) => id !== 'compact')
      .map(([id, label]) => [id, label, 'block', isResource]),
    ['meter', 'Шкала', 'field', (f) => ['integer', 'number'].includes(f.type)],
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
    defId: ['identification', 'tags', 'health', 'ability'].includes(kind) ? kind : uid(),
    ...(kind === 'custom' ? { role: uid() } : {}),
    fields,
    createdAt: time,
    updatedAt: time,
    views: [view(label, fields, axis)],
  }
}
export function node(name = '', category, more = []) {
  const identification = block(
    'Идентификация',
    [
      field('Имя', 'text', name, 'name'),
      field('Другие имена', 'text', '', 'aliases'),
      field('Описание', 'text', '', 'summary'),
    ],
    'identification',
  )
  const blocks = [identification, ...more, tagsBlock()],
    time = now()
  return {
    id: uid(),
    ...(category && { category }),
    blocks,
    createdAt: time,
    updatedAt: time,
    views: [view('Карточка', blocks.slice(0, -1))],
    secret: false,
  }
}
export const byKey = (b, key) => b.fields.find((f) => f.key === key)
export const identity = (n) => n.blocks.find((b) => b.kind === 'identification')
export function designation(n, { audience = 'gm', label = '' } = {}) {
  if (audience === 'public') return label.trim() || 'Неизвестный объект'
  if (audience === 'local' && label.trim()) return label
  return byKey(identity(n), 'name').value.trim() || 'Объект · ' + n.id.slice(0, 8)
}
export const nameOf = (n) => designation(n)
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
  ensure(delta === 'reset' || Number.isSafeInteger(delta))
  if (delta === 0) return
  return adjust(
    b,
    delta === 'reset' ? 'reset' : delta < 0 ? 'decrease' : 'increase',
    Math.abs(delta),
  )
}
export function* allFields(n) {
  for (const b of n.blocks) {
    yield* b.fields
    for (const record of b.records ?? []) yield* record.fields
  }
}
// Plain text keeps its scalar value for existing consumers and block schemas.
// Spans use the same UTF-16 offsets as textarea selectionStart/selectionEnd.
export function textParts(f) {
  const parts = []
  let at = 0
  for (const { start, end, ref } of f.links ?? []) {
    parts.push(f.value.slice(at, start), ref)
    at = end
  }
  parts.push(f.value.slice(at))
  return parts
}
const spanLabel = (r) => r.label || r.fallback || '\uFFFC'
export function writeTextParts(f, parts) {
  ensure(f.type === 'text')
  const links = []
  let value = ''
  for (const part of parts) {
    if (typeof part === 'string') value += part
    else {
      ensure(validRef(part), 'Неверная ссылка в тексте')
      const start = value.length
      value += spanLabel(part)
      links.push({ start, end: value.length, ref: part })
    }
  }
  f.value = value
  if (links.length) f.links = links
  else delete f.links
}
export function* references(n) {
  for (const f of allFields(n)) {
    if (f.type === 'node' && f.value) yield f.value
    if (f.type === 'text' && f.links) for (const span of f.links) yield span.ref
    if (f.type === 'rich') for (const part of f.value) if (part.kind === 'node') yield part
  }
}
function validateField(f, s, r) {
  ensure(
    validId(f.key) && named(f.label) && r.types.get(f.type)?.validate(f.value, f, s),
    'Проверьте поле «' + f.label + '»',
  )
  if (f.links !== undefined) {
    ensure(f.type === 'text' && Array.isArray(f.links), 'Неверная разметка текста')
    let at = 0
    for (const { start, end, ref } of f.links) {
      ensure(
        validRef(ref) &&
          Number.isSafeInteger(start) &&
          Number.isSafeInteger(end) &&
          start >= at &&
          end > start &&
          end <= f.value.length &&
          f.value.slice(start, end) === spanLabel(ref),
        'Нарушены границы ссылки в тексте',
      )
      at = end
    }
  }
  if (f.unknown !== undefined) ensure(typeof f.unknown === 'boolean')
  if (['term', 'multi'].includes(f.type)) ensure(validId(f.domain))
}
function checkPolicy(x) {
  ensure(
    x.policy === undefined || ['read', 'inline', 'always', 'inherit'].includes(x.policy),
    'Неизвестная политика',
  )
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
    checkPolicy(v)
    if (v.shared) ensure(validId(v.shared))
    const slots = [...walk(v.root)]
    unique(slots)
    for (const c of slots) {
      checkPolicy(c)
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
      if (c.nested || c.dynamic || c.missing) {
        if (c.nested || c.dynamic) ensure(obj.blocks, 'Нужен вид объекта')
        if (c.missing) ensure(r.renderers.has(c.renderer), 'Нет визуализатора')
        ensure(!c.target && (c.dynamic === true || validId(c.nested) || validId(c.missing?.key)))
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
export function validate(table, x, s, r, sample = false) {
  ensure(validId(x.id))
  if (table === 'tags') {
    checkTag(x, s)
    return validate('nodes', x, s, r, true)
  }
  if (table === 'relations') return checkRelation(x, s)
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
  if (table === 'packs') return checkPack(x, s)
  if (table === 'definitions') {
    ensure(x.health === undefined || (isResource(x.schema) && typeof x.health === 'boolean'))
    ensure(x.schema.defId === x.id && Number.isSafeInteger(x.version) && x.version > 0)
    const fake = node('Пример')
    fake.blocks = fake.blocks.filter(
      (b) =>
        !['tags'].includes(b.kind) &&
        !(x.schema.kind === 'identification' && b.kind === 'identification'),
    )
    fake.blocks.push(x.schema)
    fake.views = [view('Пример', fake.blocks)]
    return validate('nodes', fake, s, r, true)
  }
  if (table === 'templates') {
    ensure(
      ['node', 'block', 'visualization'].includes(x.kind) &&
        Number.isSafeInteger(x.version) &&
        x.version > 0,
    )
    if (x.kind === 'visualization') {
      validateSheet(x, r)
      refs(x.tags ?? [], s.tags)
      checkInputs(x.layout, s)
      for (const d of x.schema) {
        if (x.level === 'block') validateField(d.definition, s, r)
        else {
          const fake = node('Пример')
          if (d.definition.kind === 'identification') {
            fake.blocks = [d.definition]
            fake.views = [view('Пример', fake.blocks)]
          } else {
            fake.blocks.pop()
            fake.blocks.push(d.definition)
          }
          validate('nodes', fake, s, r, true)
        }
      }
      return
    }
    ensure(x.kind === 'node' || x.schema.kind !== 'identification')
    return validate(
      'nodes',
      x.kind === 'node' ? x.schema : node('Пример', undefined, [x.schema]),
      s,
      r,
      x.kind === 'block',
    )
  }
  ensure(
    typeof x.secret === 'boolean' && time(x.createdAt) && time(x.updatedAt),
    'Нет служебных данных',
  )
  unique(x.blocks)
  if (s.cards === 2) ensure(!Object.hasOwn(x, 'category'), 'Используйте теги проекта')
  ensure(
    x.blocks.filter((b) => b.kind === 'identification').length === 1,
    'Нужен ровно один блок идентификации',
  )
  checkRoles(x)
  if (s.cards) {
    if (!sample)
      ensure(x.blocks.filter((b) => b.kind === 'tags').length === 1, 'Нужен один блок тегов')
    for (const b of x.blocks) if (!sample || b.defId !== 'identification') checkComponent(b, s)
    for (const owner of [x, ...x.blocks]) for (const v of owner.views) checkInputs(v, s)
  }
  const appearance = identity(x).appearance
  if (appearance)
    ensure(
      str(appearance.icon) && (!appearance.image || validImage(appearance.image)),
      'Неверное изображение',
    )
  const ids = [...x.blocks]
  for (const b of x.blocks) {
    ensure(named(b.label) && validId(b.kind) && time(b.createdAt) && time(b.updatedAt))
    unique(b.fields)
    ids.push(...b.fields)
    ensure(new Set(b.fields.map((f) => f.key)).size === b.fields.length, 'Ключи полей повторяются')
    for (const f of b.fields) validateField(f, s, r)
    if (b.kind === 'collection') {
      unique(b.records)
      for (const record of b.records) {
        unique(record.fields)
        ids.push(record, ...record.fields)
        ensure(
          time(record.createdAt) &&
            time(record.updatedAt) &&
            new Set(record.fields.map((f) => f.key)).size === record.fields.length,
        )
        for (const f of record.fields) validateField(f, s, r)
        for (const f of b.fields) {
          const value = byKey(record, f.key)
          ensure(
            value?.type === f.type && value.domain === f.domain,
            'Несовместимая запись коллекции',
          )
        }
      }
    } else ensure(!b.records)
    if (b.kind === 'identification') {
      ensure(
        ['name', 'summary', 'aliases'].every((k) => byKey(b, k)?.type === 'text') &&
          (byKey(b, 'name').value === '' || named(byKey(b, 'name').value)),
        'Проверьте блок идентификации',
      )
    }
    if (b.kind === 'identification' && b.location !== undefined) checkAddress(b.location, s)
    if (isResource(b)) validateResource(b)
    for (const owner of [b, x])
      for (const v of owner.views)
        if (v.shared) {
          const t = s.templates[v.shared]
          ensure(
            t?.kind === 'visualization' &&
              t.level === (owner === x ? 'node' : 'block') &&
              (owner === x || t.role === owner.defId),
            'Нет общего шаблона вида',
          )
        }
    validateViews(b, b.fields, r)
  }
  unique([...ids, ...references(x)])
  validateViews(x, x.blocks, r)
}
function checkInputs(v, s) {
  for (const i of walk(v.root)) {
    if (i.arrange) ensure(['linear', 'tabs', 'grid'].includes(i.arrange))
    if (i.ratio) ensure(['1 / 1', '3 / 4', '2 / 3', '16 / 9'].includes(i.ratio))
    if (i.fit) ensure(['contain', 'cover', 'crop'].includes(i.fit))
    if (i.absent) ensure(['hide', 'empty', 'space', 'offer'].includes(i.absent))
    if (i.nested) ensure(s.templates[i.nested]?.level === 'node', 'Нет вложенного вида')
    if (i.blockView) ensure(s.templates[i.blockView]?.level === 'block', 'Нет вида блока')
    if (i.when || i.imageTag) refs([...new Set([i.when, i.imageTag].filter(Boolean))], s.tags)
    if (i.weight !== undefined) ensure([1, 2, 3, 4].includes(i.weight))
    if (i.children) ensure(!i.nested && !i.dynamic && !i.missing)
  }
}
export function check(s, r = defaults()) {
  ensure(
    s?.version === 2 &&
      (s.foundation === 26 || s.foundation === undefined) &&
      validId(s.projectId) &&
      (!s.start || (Array.isArray(s.start) && s.start.every(validId))),
    'Ожидается проект Nexus в формате 2',
  )
  for (const t of s.cards ? tables : tables.slice(0, 4)) {
    ensure(s[t] && typeof s[t] === 'object' && !Array.isArray(s[t]))
    for (const [id, x] of Object.entries(s[t])) {
      ensure(id === x.id)
      validate(t, x, s, r)
    }
  }
  if (s.cards) {
    checkGraph(s)
    checkLocations(s)
  }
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
    if (obj.kind === 'identification') delete obj.location
    if (obj.createdAt) obj.createdAt = obj.updatedAt = now()
    for (const child of obj.blocks ?? obj.fields ?? []) visit(child)
    if (obj.records) for (const row of obj.records) visit(row)
    if (obj.type === 'text' && obj.links) for (const { ref } of obj.links) fresh(ref)
    if (obj.type === 'rich') for (const p of obj.value) if (p.kind === 'node') fresh(p)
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
    for (const o of [schema, ...(schema.blocks ?? [])]) {
      if (o.kind === 'identification') delete o.location
      if (o.records) o.records = []
      if (o.images) {
        o.images = []
        delete o.active
      }
      if (o.kind === 'tags' && !schema.blocks) o.tags = []
      if (o.kind === 'identification') delete o.appearance
    }
    for (const b of schema.blocks ?? [schema])
      for (const f of b.fields) {
        delete f.unknown
        delete f.links
        if (isResource(b) && ['hp', 'max', 'temp'].includes(f.key)) {
          f.value =
            f.key === 'temp'
              ? 0
              : f.key === 'max'
                ? f.value
                : (b.resource?.initial ?? Math.min(10, byKey(b, 'max').value))
          continue
        }
        f.value =
          b.kind === 'identification' && f.key === 'name'
            ? ''
            : structuredClone(r.types.get(f.type).initial)
      }
    if (schema.blocks) schema.secret = false
  }
  return { id: uid(), name, kind: obj.blocks ? 'node' : 'block', version: 1, schema, native }
}
export function instantiate(t, name = '', category) {
  const x = fork(t.schema)
  if (t.kind === 'node') {
    byKey(identity(x), 'name').value = name
    if (category) x.category = category
  }
  x.templateId = t.id
  x.templateVersion = t.version
  return x
}
export function add(owner, obj, visual = owner.views[0]) {
  if (owner.blocks) {
    checkRoles({ blocks: [...owner.blocks, obj] })
  }
  const matches = (i) =>
    i.missing?.key === (obj.defId ?? obj.key) && i.missing.index === slotIndex(obj)
  if (owner.records) for (const row of owner.records) row.fields.push(fork(obj))
  ;(owner.blocks ?? owner.fields).push(obj)
  if (!visual.shared && !Array.from(walk(visual.root)).some(matches))
    visual.root.children.push(slot(obj.id))
  for (const v of owner.views)
    for (const i of walk(v.root))
      if (matches(i)) {
        i.target = obj.id
        delete i.missing
        delete i.input
      }
}
export function remove(owner, obj) {
  ensure(obj.kind !== 'tags', 'Теги обязательны')
  ensure(obj.kind !== 'identification', 'Блок идентификации обязателен')
  const key = owner.blocks ? 'blocks' : 'fields'
  if (owner.records)
    for (const row of owner.records) row.fields = row.fields.filter((f) => f.key !== obj.key)
  owner[key] = owner[key].filter((c) => c.id !== obj.id)
  for (const v of owner.views)
    for (const c of walk(v.root))
      if (c.children)
        c.children = c.children.filter((i) => {
          if (i.target !== obj.id) return true
          if (!v.shared) return false
          i.missing = { key: obj.defId ?? obj.key, index: slotIndex(obj) }
          delete i.target
          delete i.view
          return true
        })
}
