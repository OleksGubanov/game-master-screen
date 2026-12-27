import { uid, walk, slot } from './spatial.mjs'
import { ensure, validId, template, fork, nameOf, identity } from './model.mjs'
import { tagsBlock, refs, tagNode } from './classification.mjs'
import { roleOf, validImage } from './functions.mjs'

export const shape = (b) =>
  JSON.stringify([b.kind, b.fields.map((f) => [f.key, f.type, f.domain]).sort()])
export function definition(b, registry) {
  const schema = template(b.label, b, registry).schema
  delete schema.resourceSlot
  for (const v of schema.views) delete v.shared
  return {
    id: b.defId,
    name: b.label,
    version: 1,
    schema,
    ...(b.defId === 'health' && b.kind === 'health' && { health: true }),
  }
}
export function copyDefinition(def, name) {
  const b = fork(def.schema)
  b.defId = uid()
  b.label = name
  b.role = uid()
  return { id: b.defId, name, version: 1, schema: b }
}
export function checkComponent(b, s) {
  const def = s.definitions[b.defId]
  ensure(
    validId(b.defId) && def && shape(b) === shape(def.schema),
    'Структура блока «' + b.label + '» изменилась. Используйте библиотеку блоков',
  )
  if (b.kind === 'tags') {
    ensure(b.defId === 'tags' && !b.fields.length)
    refs(b.tags, s.tags)
  }
  if (b.kind === 'images') {
    ensure(Array.isArray(b.images) && new Set(b.images.map((i) => i.id)).size === b.images.length)
    ensure(b.singleImage === def.schema.singleImage && (!b.singleImage || b.images.length <= 1))
    for (const i of b.images) {
      ensure(
        validId(i.id) &&
          validImage(i.image) &&
          [i.x, i.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 100) &&
          (!i.zoom || (Number.isFinite(i.zoom) && i.zoom >= 100 && i.zoom <= 300)) &&
          typeof i.name === 'string' &&
          typeof i.description === 'string',
        'Некорректное изображение',
      )
      refs(i.tags, s.tags)
    }
    ensure(!b.active || b.images.some((i) => i.id === b.active))
  }
}
export function definitionUsers(store, id) {
  const uses = (x) => x.blocks?.some((b) => b.defId === id) || x.defId === id
  return [
    ...store.values('nodes').filter(uses).map(nameOf),
    ...store.values('tags').filter(uses).map(nameOf),
    ...store
      .values('templates')
      .filter((t) =>
        t.kind === 'visualization'
          ? t.role === id || t.schema.some((d) => d.key === id)
          : uses(t.schema),
      )
      .map((t) => t.name),
  ]
}
// Only additive migrations are automatic. Existing values and field IDs survive.
export function revisionImpact(store, def, next) {
  const removed = def.schema.fields.filter(
    (old) =>
      !next.fields.some((f) => f.key === old.key && f.type === old.type && f.domain === old.domain),
  )
  return {
    consumers: definitionUsers(store, def.id),
    breaking: removed.map((f) => f.key),
    added: next.fields
      .filter((f) => !def.schema.fields.some((old) => old.key === f.key))
      .map((f) => f.key),
  }
}
export function reviseDefinition(store, def, next, health = def.health) {
  ensure(
    store.get('definitions', def.id) === def && next.defId === def.id,
    'Определение уже изменено',
  )
  const extra = next.fields.filter((f) => !def.schema.fields.some((old) => old.key === f.key))
  const impact = revisionImpact(store, def, next)
  ensure(
    !impact.breaking.length,
    'Нужна явная миграция полей · ' +
      impact.breaking.join(', ') +
      ' · потребителей ' +
      impact.consumers.length,
  )
  function update(b) {
    if (b.label === def.schema.label) b.label = next.label
    for (const f of b.fields) f.label = next.fields.find((x) => x.key === f.key).label
    for (const f of extra) {
      const field = fork(f)
      b.fields.push(field)
      for (const v of b.views) if (!v.shared) v.root.children.push(slot(field.id))
      for (const row of b.records ?? []) row.fields.push(fork(f))
    }
  }
  store.transact('definition.revise', (tx) => {
    tx.put('definitions', {
      ...def,
      ...(health !== undefined && { health }),
      name: next.label,
      schema: next,
      version: def.version + 1,
    })
    for (const table of ['nodes', 'templates', 'tags']) {
      const blocks = (x) =>
        table !== 'templates'
          ? x.blocks
          : x.kind === 'node'
            ? x.schema.blocks
            : x.kind === 'block'
              ? [x.schema]
              : x.level === 'node'
                ? x.schema.map((d) => d.definition)
                : []
      for (const x of store.values(table)) {
        if (!blocks(x).some((b) => b.defId === def.id)) continue
        const y = tx.edit(table, x.id)
        for (const b of blocks(y)) if (b.defId === def.id) update(b)
        if (table === 'templates') y.version++
      }
    }
  })
}
export function prepareDefinitions(tx, store, changes) {
  for (const { table, after: x } of [...changes.values()]) {
    if (!x) continue
    if (table === 'nodes') migrateCategory(x, (id) => store.get('categories', id))
    if (table === 'templates' && x.kind === 'node')
      migrateCategory(x.schema, (id) => store.get('categories', id))
    const blocks =
      table === 'nodes' || table === 'tags'
        ? x.blocks
        : table === 'templates'
          ? (x.schema.blocks ?? (x.kind === 'block' ? [x.schema] : []))
          : []
    for (const b of blocks)
      if (!store.get('definitions', b.defId) && !changes.has('definitions/' + b.defId))
        tx.put('definitions', definition(b, store.registry))
  }
}
function upgradeLegacy(s, r) {
  if (s.cards !== undefined) {
    ensure(s.cards === 1, 'Неизвестная версия карточек')
    return s
  }
  s.cards = 1
  for (const k of ['tags', 'packs', 'definitions']) s[k] = {}
  const tagIds = {}
  for (const c of Object.values(s.categories)) {
    if (c.placeholder === true) continue
    const tag = tagNode(c.name)
    s.tags[tag.id] = tag
    c.tagId = tagIds[c.id] = tag.id
  }
  const groups = []
  for (const c of Object.values(s.categories)) {
    if (c.placeholder === true) continue
    let g = groups.find((x) => x.name === (c.group || 'Каталог'))
    if (!g) groups.push((g = { id: uid(), name: c.group || 'Каталог', tags: [] }))
    g.tags.push(tagIds[c.id])
  }
  const pack = {
    id: uid(),
    name: 'Категории проекта',
    tags: Object.values(tagIds),
    version: 1,
    enabled: true,
    dependencies: [],
    groups,
  }
  if (pack.tags.length) s.packs[pack.id] = pack
  const known = new Map()
  function register(b, index = 0) {
    const role = roleOf(b)
    const key = role + '/' + index + '/' + shape(b)
    b.defId ??=
      b.kind === 'identification'
        ? 'identification'
        : b.kind === 'tags'
          ? 'tags'
          : (index === 0 && b.templateId) || known.get(key) || uid()
    if (s.definitions[b.defId] && shape(s.definitions[b.defId].schema) !== shape(b)) {
      b.defId = uid()
      ;(s.migrationNotes ??= []).push('Отдельное определение для варианта «' + b.label + '»')
    }
    known.set(key, b.defId)
    s.definitions[b.defId] ??= definition(b, r)
  }
  const list = Object.values(s.templates)
  for (const t of list)
    if (t.kind === 'block') {
      t.schema.defId ??= t.id
      register(t.schema)
    }
  for (const t of Object.values(s.tags)) register(identity(t))
  register(tagsBlock())
  const objects = [
    ...Object.values(s.nodes),
    ...list.filter((t) => t.kind === 'node').map((t) => t.schema),
  ]
  for (const n of objects) {
    if (!n.blocks.some((b) => b.kind === 'tags'))
      n.blocks.push(tagsBlock([tagIds[n.category]].filter(Boolean)))
    const seen = new Set(),
      counts = new Map()
    for (const b of n.blocks) {
      const k = roleOf(b),
        i = counts.get(k) ?? 0
      counts.set(k, i + 1)
      register(b, i)
      if (seen.has(b.defId) || i > 0) {
        if (seen.has(b.defId)) b.defId = uid()
        register(b, i)
        ;(n.migrationNotes ??= []).push('Сохранён повтор «' + b.label + '» как отдельный блок')
      }
      seen.add(b.defId)
    }
  }
  for (const t of list.filter((t) => t.kind === 'visualization' && !t.exact)) {
    if (t.level === 'block') {
      const owner =
        objects.flatMap((n) => n.blocks).find((b) => b.views.some((v) => v.shared === t.id)) ??
        Object.values(s.definitions).find((d) => roleOf(d.schema) === t.role)?.schema
      t.role = owner?.defId ?? t.role
    } else {
      const slots = [...walk(t.layout.root)]
      for (const d of t.schema) {
        register(d.definition, d.index)
        for (const i of slots)
          if (i.bind?.key === d.key && i.bind.index === d.index)
            i.bind = { key: d.definition.defId, index: 0 }
        d.key = d.definition.defId
        d.index = 0
      }
    }
    t.exact = true
  }
  return s
}

// Only a stored migration ID or an unambiguous member of the old generated
// pack can stand for a category. Never merge arbitrary tags by label.
function migrateCategory(n, lookup) {
  if (!n.category) return
  const old = lookup(n.category)
  // Map 26.1.0's compatibility sentinel carried no gameplay semantics.
  if (n.category === 'none' && old?.placeholder === true) {
    delete n.category
    return
  }
  const tag = old?.tagId
  ensure(tag, 'Неизвестная прежняя категория')
  const tags = n.blocks.find((b) => b.kind === 'tags').tags
  if (!tags.includes(tag)) tags.push(tag)
  delete n.category
}
export function upgradeCards(s, registry) {
  s.categories ??= {}
  if (s.cards === 2) return s
  const none = s.categories.none
  if (
    none &&
    none.name === 'Без категории' &&
    none.group === 'Мир' &&
    s.nodes['gms-map-project']?.workspace?.maps &&
    s.nodes['gms-map-project'].secret
  )
    none.placeholder = true
  upgradeLegacy(s, registry)
  s.relations = {}
  const packs = Object.values(s.packs).filter((p) => p.name === 'Категории проекта')
  let pack = packs.length === 1 ? packs[0] : null
  const used = new Set(
    Object.values(s.categories)
      .map((c) => c.tagId)
      .filter(Boolean),
  )
  for (const c of Object.values(s.categories)) {
    if (c.placeholder === true) continue
    if (c.tagId && s.tags[c.tagId]) continue
    const group = c.group || 'Каталог'
    const matches =
      pack?.groups
        .filter((g) => g.name === group)
        .flatMap((g) => g.tags)
        .filter((id) => !used.has(id) && s.tags[id] && nameOf(s.tags[id]) === c.name) ?? []
    if (matches.length === 1) c.tagId = matches[0]
    else {
      if (!pack) {
        pack = {
          id: uid(),
          name: 'Старый каталог',
          version: 1,
          enabled: true,
          tags: [],
          groups: [],
          dependencies: [],
        }
        s.packs[pack.id] = pack
      }
      const tag = tagNode(c.name)
      s.tags[tag.id] = tag
      c.tagId = tag.id
      pack.tags.push(tag.id)
      let g = pack.groups.find((x) => x.name === group)
      if (!g) pack.groups.push((g = { id: uid(), name: group, tags: [] }))
      g.tags.push(tag.id)
    }
    used.add(c.tagId)
  }
  for (const n of [
    ...Object.values(s.nodes),
    ...Object.values(s.templates)
      .filter((t) => t.kind === 'node')
      .map((t) => t.schema),
  ])
    migrateCategory(n, (id) => s.categories[id])
  for (const tag of Object.values(s.tags)) delete tag.category
  for (const d of Object.values(s.definitions)) if (d.schema.kind === 'health') d.health = true
  s.cards = 2
  return s
}
