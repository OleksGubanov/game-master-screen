import { journal, roleOf, single, config } from './functions.mjs'
import { uid, walk, tidy } from './spatial.mjs'
import { byKey, field, view, ensure } from './model.mjs'

// Legacy dates stay byte-for-byte identical, but no longer require a calendar.
function eventRecord(b) {
  const { id, createdAt, updatedAt, fields, label, views, ...metadata } = b
  const date = byKey(b, 'date'),
    story = byKey(b, 'story')
  if (date) {
    date.type = 'text'
    if (date.label === 'Игровая дата') date.label = 'Игровое время'
  } else fields.unshift(field('Игровое время', 'text', '', 'date'))
  if (!story) fields.push(field('Что произошло', 'rich', [''], 'story'))
  else if (story.type === 'text') {
    story.type = 'rich'
    story.value = [story.value]
  }
  return { id, createdAt, updatedAt, fields, legacy: { label, views, metadata } }
}
function upgradeBlock(b) {
  if (b.kind === 'health' && !b.resource) b.resource = config({ initial: byKey(b, 'hp').value })
  if (b.kind === 'custom' && byKey(b, 'class')?.domain === 'profession') b.role = 'profile'
  if (!b.role) b.role = roleOf(b) === 'custom' ? uid() : roleOf(b)
  return b
}
export function upgradeNode(n) {
  const events = n.blocks.filter((x) => x.kind === 'event')
  const seen = new Set()
  for (const b of n.blocks) {
    upgradeBlock(b)
    if (
      single(b) &&
      seen.has(b.role) &&
      b.kind !== 'identification' &&
      ['health', 'ability', 'custom'].includes(b.kind)
    ) {
      // Old kits allowed multiple independent health/ability blocks. Keep every value.
      b.legacyRole = b.role
      b.role = 'legacy_' + uid()
      b.single = true
      ;(n.migrationNotes ??= []).push(
        'Сохранён дополнительный блок «' + b.label + '» с отдельной ролью',
      )
    }
    seen.add(b.role)
  }
  if (!events.length) return n
  const j = journal()
  j.records = events.map(eventRecord)
  const ids = new Set(events.map((e) => e.id))
  n.blocks = n.blocks.flatMap((b) => (b === events[0] ? [j] : ids.has(b.id) ? [] : [b]))
  for (const v of n.views) {
    let placed = false
    for (const g of walk(v.root))
      if (g.children)
        g.children = g.children.filter((s) => {
          if (!ids.has(s.target)) return true
          if (placed) return false
          placed = true
          s.target = j.id
          s.renderer = 'auto'
          delete s.view
          return true
        })
    tidy(v.root)
  }
  return n
}
export function upgrade(s) {
  if (s.foundation === 26) return s
  ensure(s.version === 2 && s.foundation === undefined, 'Неподдерживаемая версия Nexus')
  for (const n of Object.values(s.nodes)) upgradeNode(n)
  for (const t of Object.values(s.templates)) {
    if (t.kind === 'node') upgradeNode(t.schema)
    else if (t.kind === 'block') {
      const b = t.schema
      if (b.kind === 'event') {
        const j = journal()
        j.id = b.id
        j.fields = eventRecord(b).fields.filter((f) => f.key !== 'link' || f.value)
        j.views = [view(j.label, j.fields)]
        t.schema = j
      } else upgradeBlock(b)
    }
  }
  s.foundation = 26
  return s
}
