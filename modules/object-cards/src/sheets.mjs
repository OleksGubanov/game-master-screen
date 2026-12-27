import { slotIndex, isResource } from './functions.mjs'
import { walk, uid } from './spatial.mjs'
import { ensure, fork, template, compatible, validId, defaults } from './model.mjs'

const items = (o) => o.blocks ?? o.fields
const key = (x) => (x.fields ? x.defId : x.key)
const owners = (n) => [n, ...n.blocks]
function binding(o, target) {
  const x = items(o).find((v) => v.id === target)
  ensure(x, 'Нет объекта для привязки')
  return {
    key: key(x),
    index: slotIndex(x),
  }
}
const matches = (a, b) => a.key === b.key && a.index === b.index
const resolve = (o, ref) => items(o).find((x) => key(x) === ref.key && slotIndex(x) === ref.index)
const localFields = (owner) => owner.views.forEach((v) => delete v.shared)
export function sheet(name, owner, visual, registry = defaults()) {
  const layout = structuredClone(visual)
  delete layout.shared
  const schema = []
  for (const i of walk(layout.root))
    if (i.missing) {
      i.bind = i.missing
      delete i.missing
      const previous = visual.inputs?.find((d) => matches(d, i.bind))
      if (!schema.some((d) => matches(d, i.bind))) {
        if (previous) schema.push(structuredClone(previous))
        else if (i.input) schema.push({ ...i.bind, optional: true, definition: i.input })
        else ensure(false, 'Укажите источник отсутствующего поля')
      }
      delete i.input
    }
  delete layout.inputs
  for (const s of walk(layout.root))
    if (s.target) {
      const ref = binding(owner, s.target),
        obj = resolve(owner, ref)
      if (!schema.some((x) => x.key === ref.key && x.index === ref.index)) {
        let definition
        if (obj.fields) {
          definition = template('Структура', obj, registry).schema
          localFields(definition)
        } else {
          definition = fork(obj)
          delete definition.unknown
          delete definition.links
          definition.value = structuredClone(registry.types.get(obj.type).initial)
        }
        schema.push({ ...ref, optional: s.optional ?? !!obj.optional, definition })
      }
      delete s.input
      if (s.view) {
        const child = obj.views.find((v) => v.id === s.view)
        if (child?.shared) s.blockView = child.shared
        else if (child) s.localView = child.id
        delete s.view
      }
      s.bind = ref
      delete s.target
    }
  return {
    kind: 'visualization',
    exact: true,
    name,
    level: owner.blocks ? 'node' : 'block',
    role: owner.fields ? owner.defId : undefined,
    id: uid(),
    version: 1,
    layout,
    schema,
  }
}
export function project(t, owner, { id = uid() } = {}) {
  ensure(
    t.kind === 'visualization' &&
      t.level === (owner.blocks ? 'node' : 'block') &&
      (!owner.fields || t.role === owner.defId),
    'Несовместимая схема',
  )
  const v = structuredClone(t.layout)
  v.id = id
  v.shared = t.id
  for (const i of walk(v.root)) {
    if (!i.bind) continue
    const obj = resolve(owner, i.bind)
    const input = t.schema.find((d) => matches(d, i.bind))
    if (
      !obj ||
      (!owner.blocks &&
        (input.definition.type !== obj.type || input.definition.domain !== obj.domain))
    ) {
      i.missing = i.bind
      i.input = structuredClone(input.definition)
    } else {
      i.target = obj.id
      if (i.localView && obj.views?.some((v) => v.id === i.localView)) i.view = i.localView
      if (i.variant !== undefined) i.view = obj.views?.[i.variant]?.id
    }
    delete i.bind
  }
  return v
}
export function applySheet(t, owner) {
  const previous = owner.views.find((v) => v.shared === t.id)
  const v = project(t, owner, { id: previous?.id })
  if (previous) owner.views[owner.views.indexOf(previous)] = v
  else owner.views.push(v)
  return v
}
export function share(t, v) {
  v.shared = t.id
}
export function detachSheet(v) {
  delete v.shared
}
// Run before commit validation, so propagation, permissions and history include every consumer.
export function publishChanges(tx, store, changes) {
  const publications = new Map()
  const changed = [...changes.values()]
  for (const { table, after, before } of changed) {
    if (!after || !before) continue
    if (table === 'templates' && after.kind === 'visualization') {
      if (JSON.stringify(after) !== JSON.stringify(before)) publications.set(after.id, after)
      continue
    }
    if (table !== 'nodes') continue
    for (const owner of owners(after)) {
      const old = owners(before).find((x) => x.id === owner.id)
      for (const v of owner.views) {
        if (!v.shared) continue
        const previous = old?.views.find((x) => x.id === v.id)
        if (JSON.stringify(v) === JSON.stringify(previous) || !store.get('templates', v.shared))
          continue
        const prior = store.get('templates', v.shared)
        ensure(prior?.kind === 'visualization', 'Шаблон вида удалён')
        const projected = project(prior, owner, { id: v.id })
        if (JSON.stringify(projected) === JSON.stringify(v)) continue
        if (
          previous?.shared === v.shared &&
          JSON.stringify(items(owner).map((x) => x.id)) !==
            JSON.stringify(items(old).map((x) => x.id))
        ) {
          // Structural changes can invalidate a target, but cannot edit the resource.
          const withoutData = structuredClone(previous)
          for (const slot of walk(withoutData.root))
            if (slot.target && !items(owner).some((x) => x.id === slot.target)) {
              const key = binding(old, slot.target)
              slot.missing = key
              delete slot.target
              delete slot.view
            }
          if (JSON.stringify(withoutData) === JSON.stringify(v)) {
            Object.assign(v, projected)
            continue
          }
        }
        ensure(!publications.has(v.shared), 'Два изменения общего вида в одной операции')
        const t = {
          ...prior,
          ...sheet(v.name, owner, { ...v, inputs: prior.schema }, store.registry),
          name: v.name,
          id: prior.id,
          version: prior.version + 1,
        }
        publications.set(t.id, t)
        tx.put('templates', t)
      }
    }
  }
  // Keep cached projections current when data becomes available again.
  for (const { table, after: n } of changed)
    if (table === 'nodes' && n) {
      for (const o of owners(n))
        for (const v of o.views) {
          if (!v.shared || publications.has(v.shared)) continue
          const t = changes.get('templates/' + v.shared)?.after ?? store.get('templates', v.shared)
          if (t && [...walk(v.root)].some((i) => i.missing && resolve(o, i.missing)))
            Object.assign(v, project(t, o, { id: v.id }))
        }
    }
  if (!publications.size) return
  const scopes = (table, obj) =>
    table === 'nodes'
      ? owners(obj)
      : obj.kind === 'node'
        ? owners(obj.schema)
        : obj.kind === 'block'
          ? [obj.schema]
          : []
  for (const table of ['nodes', 'templates']) {
    const ids = new Set([
      ...store.values(table).map((x) => x.id),
      ...changed.filter((c) => c.table === table).map((c) => c.id),
    ])
    for (const id of ids) {
      const pending = changes.get(table + '/' + id)
      const current = pending ? pending.after : store.get(table, id)
      if (
        !current ||
        !scopes(table, current).some((o) => o.views.some((v) => publications.has(v.shared)))
      )
        continue
      for (const o of scopes(table, tx.edit(table, id)))
        o.views = o.views.map((v) =>
          publications.has(v.shared) ? project(publications.get(v.shared), o, { id: v.id }) : v,
        )
    }
  }
}
export function validateSheet(t, r) {
  ensure(
    ['node', 'block'].includes(t.level) &&
      Array.isArray(t.schema) &&
      t.layout.root.children &&
      r.layouts.has(t.layout.layout) &&
      ['inherit', 'dark', 'light'].includes(t.layout.theme) &&
      typeof t.layout.name === 'string',
    'Неверный шаблон вида',
  )
  ensure(t.level === 'node' || validId(t.role))
  ensure(
    new Set(t.schema.map((d) => d.key + '/' + d.index)).size === t.schema.length,
    'Повтор привязки',
  )
  const ids = new Set()
  for (const s of walk(t.layout.root)) {
    ensure(
      validId(s.id) &&
        !ids.has(s.id) &&
        !s.target &&
        (!s.theme || ['inherit', 'dark', 'light'].includes(s.theme)) &&
        (!s.policy || ['inherit', 'read', 'inline', 'always'].includes(s.policy)),
    )
    ids.add(s.id)
    if (s.children) {
      ensure(Array.isArray(s.children) && ['row', 'column'].includes(s.axis))
      continue
    }
    if (s.dynamic || s.nested) {
      ensure(t.level === 'node' && !s.bind)
      continue
    }
    const d = t.schema.find((x) => x.key === s.bind?.key && x.index === s.bind.index)
    ensure(
      d && compatible(r.renderers.get(s.renderer), d.definition) && !s.target,
      'Неверная привязка',
    )
  }
  for (const d of t.schema)
    ensure(
      validId(d.key) &&
        Number.isSafeInteger(d.index) &&
        d.index === slotIndex(d.definition) &&
        (d.index === 0 || (d.index > 0 && isResource(d.definition))) &&
        key(d.definition) === d.key &&
        !!d.definition.fields === (t.level === 'node'),
      'Неверный ключ',
    )
}
