import { uid, slot, walk } from './spatial.mjs'
import { block, field, byKey, ensure, validId, now, add, fork } from './model.mjs'

export const roles = {
  identification: 'Идентификация',
  physical: 'Физическое здоровье',
  mental: 'Ментальное здоровье',
  profile: 'Профиль',
  attributes: 'Характеристики',
  journal: 'Журнал событий',
  mana: 'Мана',
  stamina: 'Выносливость',
}
export const isResource = (b) => b?.kind === 'resource' || b?.kind === 'health'
export function roleOf(b) {
  if (b.kind === 'identification') return 'identification'
  return (
    b.role ??
    ({ health: 'physical', ability: 'attributes', profile: 'profile' }[b.kind] ||
      b.templateId ||
      b.kind)
  )
}
export function resolveRole(n, key) {
  return n.blocks.filter((b) => roleOf(b) === key)
}
export const single = (b) => Object.hasOwn(roles, roleOf(b)) || b.single === true
// Zero is the original input. Positive slots are explicit, stable across
// reordering and forks. Bare duplicates remain invalid, including old files.
export const slotIndex = (b) => b.resourceSlot ?? 0
export function resourceInstance(source, index, label) {
  ensure(
    isResource(source) && Number.isSafeInteger(index) && index > 0 && label?.trim(),
    'Укажите номер и название экземпляра',
  )
  return { ...fork(source), resourceSlot: index, label: label.trim() }
}
export function checkRoles(n) {
  const seen = new Map(),
    inputs = new Set()
  for (const b of n.blocks) {
    if (b.resourceSlot !== undefined)
      ensure(
        isResource(b) && Number.isSafeInteger(b.resourceSlot) && b.resourceSlot > 0,
        'Недопустимый номер ресурса',
      )
    const role = roleOf(b)
    ensure(
      validId(role) &&
        (b.role === undefined || b.role === role) &&
        (role !== 'identification' || b.kind === 'identification') &&
        (!('single' in b) || typeof b.single === 'boolean'),
      'Недопустимая роль',
    )
    if (role === 'journal')
      ensure(
        b.kind === 'collection' &&
          byKey(b, 'date')?.type === 'text' &&
          byKey(b, 'story')?.type === 'rich',
        'Нужен журнал с временем и описанием',
      )
    if (['physical', 'mental', 'mana', 'stamina'].includes(role))
      ensure(isResource(b), 'Эта роль требует счётчик ресурса')
    const previous = seen.get(role)
    if (previous && (previous.single || single(b))) {
      ensure(
        isResource(b) && previous.defId === b.defId && !previous.indices.has(slotIndex(b)),
        'Роль «' + (roles[role] || b.label) + '» уже занята',
      )
    }
    const address = b.defId + '/' + slotIndex(b)
    if (b.defId) ensure(!inputs.has(address), 'Этот блок уже добавлен')
    inputs.add(address)
    if (previous) {
      previous.indices.add(slotIndex(b))
      if (previous.defId !== b.defId) previous.defId = null
      previous.single ||= single(b)
    } else seen.set(role, { defId: b.defId, indices: new Set([slotIndex(b)]), single: single(b) })
  }
}
export const variants = {
  numeric: 'Число',
  bar: 'Полоса',
  ring: 'Кольцо',
  segments: 'Сегменты',
  icons: 'Значки',
  compact: 'Компактно',
}
export function config(overrides = {}) {
  return {
    amount: 1,
    step: 1,
    min: 0,
    initial: 10,
    reset: 'max',
    bound: 'clamp',
    color: '#35b694',
    icon: '♥',
    variant: 'bar',
    actions: [
      { id: 'decrease', label: 'Урон', icon: '−', visible: true },
      { id: 'increase', label: 'Лечение', icon: '＋', visible: true },
      { id: 'set', label: 'Задать', icon: '=', visible: true },
      { id: 'reset', label: 'Сброс', icon: '', visible: true },
    ],
    ...overrides,
  }
}
export function resource(
  label = 'Ресурс',
  role = 'physical',
  settings = {},
  max = 10,
  temporary = false,
) {
  const options = config(settings)
  const fields = [
    field('Текущие', 'number', options.initial, 'hp'),
    field('Предел', 'number', max, 'max'),
  ]
  if (temporary) fields.push(field('Временные', 'number', 0, 'temp'))
  return { ...block(label, fields, 'resource', 'row'), role, single: true, resource: options }
}
export const getConfig = (b) =>
  b.resource ?? config({ initial: Math.min(10, byKey(b, 'max')?.value ?? 10) })
export const validImage = (v) =>
  typeof v === 'string' &&
  v.length <= 750000 &&
  /^data:image\/(png|jpeg|webp|gif);base64,[a-zA-Z0-9+/]+=*$/.test(v)
export function validateResource(b) {
  const c = getConfig(b),
    hp = byKey(b, 'hp'),
    max = byKey(b, 'max'),
    temp = byKey(b, 'temp')
  ensure(
    [hp, max, ...(temp ? [temp] : [])].every(
      (f) => ['integer', 'number'].includes(f?.type) && Number.isFinite(f.value),
    ),
    'Нужны числовые поля ресурса',
  )
  ensure(
    Number.isFinite(c.min) &&
      max.value > c.min &&
      hp.value >= c.min &&
      hp.value <= max.value &&
      (!temp || temp.value >= 0),
    'Проверьте предел и текущее значение',
  )
  ensure(
    hp.type !== 'integer' || [c.step, c.amount, c.min, c.initial].every(Number.isSafeInteger),
    'Укажите целочисленные настройки ресурса',
  )
  ensure(
    [c.step, c.amount].every((v) => Number.isFinite(v) && v > 0) &&
      Number.isFinite(c.initial) &&
      c.initial >= c.min &&
      c.initial <= max.value,
    'Проверьте начальное значение, шаг и величину',
  )
  ensure(
    ['min', 'max', 'initial'].includes(c.reset) &&
      ['clamp', 'reject'].includes(c.bound) &&
      Object.hasOwn(variants, c.variant),
    'Неверная настройка счётчика',
  )
  ensure(
    typeof c.icon === 'string' &&
      typeof c.color === 'string' &&
      /^#[a-f0-9]{6}$/i.test(c.color) &&
      (!c.image || validImage(c.image)),
  )
  ensure(
    Array.isArray(c.actions) &&
      c.actions.length === 4 &&
      ['decrease', 'increase', 'set', 'reset'].every((id) =>
        c.actions.some(
          (a) =>
            a.id === id &&
            typeof a.visible === 'boolean' &&
            typeof a.label === 'string' &&
            a.label.trim() &&
            typeof a.icon === 'string' &&
            (!a.image || validImage(a.image)),
        ),
      ),
    'Проверьте действия ресурса',
  )
}
export function adjust(b, action, amount) {
  ensure(isResource(b), 'Нет ресурса')
  validateResource(b)
  const c = getConfig(b),
    hp = byKey(b, 'hp'),
    max = byKey(b, 'max').value,
    temp = byKey(b, 'temp')
  ensure(
    c.actions.some((a) => a.id === action),
    'Неизвестное действие',
  )
  ensure(
    action === 'reset' || (Number.isFinite(amount) && (action === 'set' || amount > 0)),
    'Величина изменения должна быть положительной',
  )
  const absorbed = action === 'decrease' ? Math.min(temp?.value ?? 0, amount) : 0
  let next =
    action === 'reset'
      ? { min: c.min, max, initial: c.initial }[c.reset]
      : action === 'set'
        ? amount
        : action === 'increase'
          ? hp.value + amount
          : hp.value - (amount - absorbed)
  if (c.bound === 'reject') ensure(next >= c.min && next <= max, 'Выход за границы ресурса')
  next = Math.min(max, Math.max(c.min, next))
  ensure(hp.type !== 'integer' || Number.isSafeInteger(next), 'Нужно целое число')
  hp.value = next
  if (temp) temp.value = action === 'reset' ? 0 : temp.value - absorbed
}
export function collection(label, fields, role = uid(), single = false) {
  const b = block(label, fields, 'collection')
  return { ...b, defId: role === 'journal' ? 'journal' : b.defId, records: [], role, single }
}
export const journal = () =>
  collection(
    'Журнал событий',
    [field('Игровое время', 'text', '', 'date'), field('Что произошло', 'rich', [''], 'story')],
    'journal',
    true,
  )
export function makeRecord(b) {
  ensure(b.kind === 'collection')
  const time = now()
  return { id: uid(), createdAt: time, updatedAt: time, fields: b.fields.map(fork) }
}
export function recordAction(b, action, { record, index } = {}) {
  ensure(b?.kind === 'collection')
  const list = b.records
  if (action === 'add') {
    list.push(record ? structuredClone(record) : makeRecord(b))
    return list.at(-1)
  }
  const i = list.findIndex((x) => x.id === record)
  ensure(i >= 0, 'Запись не найдена')
  if (action === 'remove') list.splice(i, 1)
  else {
    ensure(
      action === 'move' && Number.isInteger(index) && index >= 0 && index < list.length,
      'Недопустимая позиция',
    )
    list.splice(index, 0, list.splice(i, 1)[0])
  }
}
export function appendEvent(n, v = n.views[0]) {
  let j = resolveRole(n, 'journal')[0]
  if (!j) {
    j = journal()
    add(n, j, v)
  } else if (!v.shared && ![...walk(v.root)].some((x) => x.target === j.id))
    v.root.children.push(slot(j.id))
  return recordAction(j, 'add')
}
export function installCommands(registry) {
  const target = (tx, args) => tx.edit('nodes', args.id).blocks.find((x) => x.id === args.block)
  for (const [key, fn] of [
    ['resource', (tx, a) => adjust(target(tx, a), a.action, a.amount)],
    ['record', (tx, a) => recordAction(target(tx, a), a.action, a)],
    [
      'field',
      (tx, a) => {
        const b = target(tx, a)
        const owner = a.record ? b.records.find((r) => r.id === a.record) : b
        const f = owner.fields.find((x) => x.id === a.field)
        ensure(f && !registry.types.get(f.type).readonly, 'Поле недоступно')
        if (Object.hasOwn(a, 'before'))
          ensure(
            JSON.stringify(a.before) === JSON.stringify(f.value),
            'Поле изменено в другом доке',
          )
        if (a.unknown === true) {
          ensure(
            ['number', 'integer'].includes(f.type) && !isResource(b),
            'Нужен самостоятельный числовой показатель',
          )
          f.unknown = true
          return
        }
        if (f.type === 'text' && (f.links || a.links)) {
          ensure(
            Object.hasOwn(a, 'beforeLinks') &&
              JSON.stringify(a.beforeLinks ?? []) === JSON.stringify(f.links ?? []),
            'Проверьте ссылки перед заменой текста',
          )
          ensure(Array.isArray(a.links), 'Передайте ссылки вместе с текстом')
          if (a.links.length) f.links = structuredClone(a.links)
          else delete f.links
        }
        f.value = structuredClone(a.value)
        delete f.unknown
      },
    ],
  ])
    if (!registry.commands.has(key)) registry.register('commands', key, fn)
}
