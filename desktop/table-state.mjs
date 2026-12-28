// Only GM state lives here. Cards, coordinates, health, party membership,
// scenarios and assets keep their original owners and stable identifiers.
import { z } from 'zod'
import { resource, add } from '../modules/object-cards/core.mjs'
import {
  state,
  change,
  newNode,
  placeNode,
  object,
  identity,
  byKey,
  isResource,
  address,
  uid,
  ensure,
  validId,
} from '../modules/map/src/world.mjs'

export const tableId = 'gms.table'
export const kinds = {
  hero: 'Герой',
  reserve: 'Резерв',
  npc: 'NPC',
  clue: 'Улика',
  item: 'Предмет',
  place: 'Точка интереса',
  other: 'Объект',
}
export const tabs = { place: 'Локация', cast: 'Герои', combat: 'Бой', log: 'Журнал', sound: 'Звук' }
export const eventStates = {
  waiting: 'В плане',
  done: 'Выполнено',
  cancel: 'Отменено',
  changed: 'Изменено',
}
const key = z.string().refine(validId),
  optionalKey = z.union([key, z.literal('')]).optional()
const short = z.string().max(500),
  text = z.string().max(12000)
const minute = z.number().int().min(0).max(1439)
const number = z.number().min(-1e8).max(1e8)
const list = z.array(key).max(1000)
const material = z.strictObject({
  scene: optionalKey,
  day: optionalKey,
  evening: optionalKey,
  background: optionalKey,
  note: text.optional(),
  files: list.optional(),
  effects: list.optional(),
})
const detail = z.strictObject({
  kind: z.enum(Object.keys(kinds)).optional(),
  player: short.optional(),
  stats: text.optional(),
  ability: text.optional(),
  goal: text.optional(),
  secret: text.optional(),
  note: text.optional(),
  checks: text.optional(),
  source: short.optional(),
  witnesses: short.optional(),
  condition: short.optional(),
  found: z.boolean().optional(),
  portrait: optionalKey,
  alternate: optionalKey,
  token: optionalKey,
  second: z.boolean().optional(),
  handout: optionalKey,
  home: optionalKey,
  files: list.optional(),
})
const note = z.strictObject({
  id: key,
  body: text,
  map: optionalKey,
  node: optionalKey,
  at: minute,
  party: optionalKey,
  status: z.enum(Object.keys(eventStates)).optional(),
})
const counter = z.strictObject({ id: key, name: short, value: number })
const combat = z.strictObject({
  round: z.number().int().min(1).max(1e6),
  active: optionalKey,
  order: z.array(z.strictObject({ id: key, initiative: number, out: z.boolean() })).max(1000),
})
const schema = z.strictObject({
  version: z.literal(1),
  title: short,
  description: text,
  locations: z.record(key, material),
  details: z.record(key, detail),
  counters: z.array(counter).max(1000),
  journal: z.array(note).max(30000),
  clocks: z.record(key, minute),
  combat,
  favourites: list,
  effects: list,
})
export const viewSchema = z
  .strictObject({
    tab: z.enum(Object.keys(tabs)).default('place'),
    map: optionalKey,
    party: optionalKey,
    draft: text.default(''),
    noteMap: optionalKey,
    noteNode: optionalKey,
  })
  .default(() => ({ tab: 'place', draft: '' }))
export const emptyFight = () => ({ round: 1, active: '', order: [] })
export function emptyTable(title = 'Моё приключение') {
  return {
    version: 1,
    title,
    description: '',
    locations: {},
    details: {},
    counters: [],
    journal: [],
    clocks: {},
    combat: emptyFight(),
    favourites: [],
    effects: [],
  }
}
export const table = (s) => state(s).table ?? emptyTable()
export const portraitOf = (d) => (d?.second && d.alternate ? d.alternate : d?.portrait)
export function usedFiles(t) {
  const files = new Set([...t.favourites, ...t.effects])
  for (const v of Object.values(t.locations)) {
    for (const key of [v.day, v.evening, v.background, ...(v.files || []), ...(v.effects || [])])
      if (key) files.add(key)
  }
  for (const d of Object.values(t.details)) {
    for (const key of [d.portrait, d.alternate, d.token, d.handout, ...(d.files || [])])
      if (key) files.add(key)
  }
  return files
}
export function validateTable(t) {
  if (t === undefined) return
  schema.parse(t)
  for (const items of [t.counters, t.journal, t.combat.order])
    ensure(items.length === new Set(items.map((v) => v.id)).size, 'Повтор записи за столом')
  ensure(
    !t.combat.active || t.combat.order.some((v) => v.id === t.combat.active && !v.out),
    'Участник вне боя',
  )
}
export function tableEdit(s, action, fn) {
  return change(s, 'table.' + action, (w, tx) => {
    const t = (w.table ??= emptyTable())
    fn(t, w, tx)
    validateTable(t)
  })
}
export const timeOf = (s, party) => table(s).clocks[party] ?? Math.round(state(s).hour * 60) % 1440
export function timeLabel(n) {
  return [Math.floor(n / 60), n % 60].map((x) => String(x).padStart(2, '0')).join(':')
}
export const minuteOf = (value) => {
  ensure(/^([01]\d|2[0-3]):[0-5]\d$/.test(value), 'Укажите время от 00:00 до 23:59')
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
}
export function setTime(s, party, minutes) {
  ensure(Number.isSafeInteger(minutes), 'Укажите время')
  const n = ((minutes % 1440) + 1440) % 1440
  tableEdit(s, 'time', (t, w) => {
    if (party) {
      ensure(w.parties[party], 'Группа недоступна')
      t.clocks[party] = n
    } else w.hour = n / 60
  })
}
export function setParty(s, id, group, title) {
  object(s, id)
  const dest = title ? uid() : group
  tableEdit(s, 'party', (t, w) => {
    if (title) w.parties[dest] = { id: dest, title, ids: [] }
    ensure(!dest || w.parties[dest], 'Группа недоступна')
    for (const p of Object.values(w.parties)) {
      if (p.id === dest) {
        if (!p.ids.includes(id)) p.ids.push(id)
        t.clocks[p.id] ??= timeOf(s, '')
      } else if (p.ids.includes(id)) {
        p.ids = p.ids.filter((key) => key !== id)
        if (!p.ids.length) {
          delete t.clocks[p.id]
          delete w.parties[p.id]
        }
      }
    }
  })
  return dest
}
export function setDetail(s, id, detail) {
  object(s, id)
  return tableEdit(s, 'detail', (t) => {
    t.details[id] = { ...t.details[id], ...detail }
  })
}
export function createEntry(s, { name, summary = '', max, detail = {}, map, point }) {
  ensure(name.trim(), 'Нужно название')
  if (max !== undefined)
    ensure(Number.isFinite(max) && max > 0 && max <= 1e6, 'Проверьте запас здоровья')
  const meter = max ? resource('Здоровье', uid(), { initial: max }, max) : undefined
  const n = newNode(name, meter)
  n.secret = true
  byKey(identity(n), 'summary').value = summary
  tableEdit(s, 'create', (t, w, tx) => {
    t.details[n.id] = detail
    if (map && point) {
      const m = w.maps[map]
      placeNode(tx, m, n, point)
      const style = m.tokens[n.id].override
      if (detail.token) style.image = detail.token
      if (meter) style.fields = [meter.id + '/hp']
    } else tx.put('nodes', n)
  })
  return n.id
}
export const health = (n) =>
  n.blocks.find((b) => isResource(b) && /^(здоровье|хиты|hp)$/i.test(b.label)) ||
  n.blocks.find(isResource)
export function updateEntry(s, id, { name, summary, detail, max }) {
  const original = object(s, id)
  ensure(name.trim(), 'Нужно название')
  tableEdit(s, 'edit', (t, w, tx) => {
    const n = tx.edit('nodes', id)
    byKey(identity(n), 'name').value = name.trim()
    byKey(identity(n), 'summary').value = summary
    if (max !== undefined) {
      ensure(Number.isFinite(max) && max > 0 && max <= 1e6, 'Проверьте предел здоровья')
      const b = health(n)
      if (!b) add(n, resource('Здоровье', uid(), { initial: max }, max))
      else if (byKey(b, 'max').value !== max) {
        byKey(b, 'max').value = max
        byKey(b, 'hp').value = Math.min(max, byKey(b, 'hp').value)
        if (b.resource) b.resource.initial = Math.min(max, b.resource.initial)
      }
    }
    if (t.details[id]?.token !== detail.token) {
      for (const m of Object.values(w.maps)) {
        const token = m.tokens[id]
        if (!token) continue
        token.portrait = false
        token.override.image = detail.token || null
      }
    }
    if (byKey(identity(original), 'name').value !== name.trim()) {
      for (const m of Object.values(w.maps))
        if (m.tokens[id])
          m.tokens[id].fields = m.tokens[id].fields.filter((k) => k !== 'identification/name')
    }
    t.details[id] = detail
  })
}
export function mapOf(s, id) {
  const p = address(object(s, id))
  const maps = Object.values(state(s).maps)
  return (
    maps.find((m) => m.zone === p?.zone && m.tokens[id]) || maps.find((m) => m.zone === p?.zone)
  )
}
// A single undo restores the original party formation and all access flags.
export function relocate(s, ids, mapId) {
  const target = state(s).maps[mapId]
  ensure(target && ids.length, 'Выберите карту и участников')
  const at = { x: target.x + target.width * 0.5, y: target.y + target.width * target.ratio * 0.58 }
  const step = Math.min(
    target.grid.size * 1.2,
    target.width / (ids.length + 1),
    (target.width * target.ratio) / 4,
  )
  tableEdit(s, 'move', (t, w, tx) => {
    const map = w.maps[mapId]
    ids.forEach((id, i) => {
      const n = object(s, id),
        p = address(n)
      if (p?.zone === map.zone && map.tokens[id]) return
      const dest =
        p?.zone === map.zone ? p : { x: at.x + (i - (ids.length - 1) / 2) * step, y: at.y }
      const other = Object.values(w.maps).find((m) => m.tokens[id] && p?.zone === m.zone)
      if (other) ensure(!other.tokens[id].locked, 'Снимите фиксацию перед переносом')
      placeNode(tx, map, tx.edit('nodes', id), dest)
      if (other && other !== map) {
        map.tokens[id].style = other.tokens[id].style
        map.tokens[id].override = structuredClone(other.tokens[id].override)
      } else if (t.details[id]?.token) map.tokens[id].override.image = t.details[id].token
      for (const m of Object.values(w.maps))
        if (m.zone === map.zone && m.tokens[id]) m.tokens[id].public = false
      for (const z of Object.values(w.zones))
        for (const l of z.light.lamps)
          if (l.owner === id) {
            if (z.id === map.zone) Object.assign(l, { x: dest.x, y: dest.y })
            else l.enabled = false
          }
    })
  })
}
export function saveNote(s, values) {
  const id = values.id || uid()
  ensure(values.body?.trim(), 'Введите текст заметки')
  tableEdit(s, 'journal', (t) => {
    const old = t.journal.find((e) => e.id === id)
    if (values.id) ensure(old, 'Запись удалена')
    const item = { id, at: timeOf(s, values.party), ...values, body: values.body.trim() }
    if (old) Object.assign(old, item)
    else t.journal.push(item)
  })
  return id
}
export function fight(s, action, id, value) {
  if (action === 'add') object(s, id)
  tableEdit(s, 'combat', (t) => {
    if (action === 'end') {
      t.combat = emptyFight()
      return
    }
    const c = t.combat,
      order = c.order
    const i = order.findIndex((e) => e.id === id)
    if (action === 'add') {
      ensure(i < 0, 'Участник уже в списке')
      order.push({ id, initiative: value ?? 0, out: false })
      if (!c.active) c.active = id
    } else if (action === 'next') {
      ensure(
        order.some((e) => !e.out),
        'Нет активных участников',
      )
      const current = order.findIndex((e) => e.id === c.active)
      let next = current
      do {
        next++
        if (next === order.length) {
          c.round++
          next = 0
        }
      } while (order[next].out)
      c.active = order[next].id
    } else if (action === 'sort') {
      order.sort((a, b) => b.initiative - a.initiative)
      c.active = order.find((e) => !e.out)?.id || ''
    } else if (action === 'round') c.round = value
    else {
      ensure(i >= 0, 'Участник недоступен')
      if (action === 'initiative') order[i].initiative = value
      if (action === 'active' && !order[i].out) c.active = id
      if (action === 'reorder' && order[i + value])
        order.splice(i + value, 0, order.splice(i, 1)[0])
      if (action === 'out') order[i].out = !order[i].out
      if (action === 'remove') order.splice(i, 1)
      if (!order.some((e) => !e.out && e.id === c.active)) {
        c.active = [...order.slice(i), ...order.slice(0, i)].find((e) => !e.out)?.id || ''
      }
    }
  })
}
