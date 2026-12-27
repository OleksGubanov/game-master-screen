import { walk, uid, tidy } from './spatial.mjs'
import { ensure, fork, template, compatible, validId, defaults } from './model.mjs'
import { roleOf, checkRoles } from './functions.mjs'

const items = (o) => o.blocks ?? o.fields
const key = (x) => (x.fields ? roleOf(x) : x.key)
const owners = (n) => [n, ...n.blocks]
function binding(o, target) {
  const x = items(o).find((v) => v.id === target)
  ensure(x, 'Нет объекта для привязки')
  return {
    key: key(x),
    index: items(o)
      .filter((v) => key(v) === key(x))
      .indexOf(x),
  }
}
const resolve = (o, ref) => items(o).filter((x) => key(x) === ref.key)[ref.index]
const localFields = (owner) => owner.views.forEach((v) => delete v.shared)
export function sheet(name, owner, visual, registry = defaults()) {
  const layout = structuredClone(visual)
  delete layout.shared
  const schema = []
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
          definition.value = structuredClone(registry.types.get(obj.type).initial)
        }
        schema.push({ ...ref, optional: s.optional ?? !!obj.optional, definition })
      }
      if (s.view) {
        s.variant = obj.views.findIndex((v) => v.id === s.view)
        delete s.view
      }
      s.bind = ref
      delete s.target
    }
  return {
    kind: 'visualization',
    name,
    level: owner.blocks ? 'node' : 'block',
    role: owner.fields ? roleOf(owner) : undefined,
    id: uid(),
    version: 1,
    layout,
    schema,
  }
}
export function project(t, owner, { create = false, optional = false, id = uid() } = {}) {
  ensure(
    t.kind === 'visualization' &&
      t.level === (owner.blocks ? 'node' : 'block') &&
      (!owner.fields || t.role === roleOf(owner)),
    'Несовместимая схема',
  )
  const v = structuredClone(t.layout)
  v.id = id
  v.shared = t.id
  for (const def of [...t.schema].sort((a, b) => a.index - b.index)) {
    if (!resolve(owner, def) && create && (!def.optional || optional)) {
      const copy = fork(def.definition)
      ensure(
        items(owner).filter((x) => key(x) === def.key).length === def.index,
        'Пропущена предыдущая роль',
      )
      items(owner).push(copy)
      if (owner.records) for (const rec of owner.records) rec.fields.push(fork(copy))
    }
  }
  if (owner.blocks) checkRoles(owner)
  for (const container of walk(v.root))
    if (container.children) {
      container.children = container.children.filter((s) => {
        if (s.children) return true
        const obj = resolve(owner, s.bind)
        if (!obj) return false
        if (!owner.blocks) {
          const definition = t.schema.find(
            (d) => d.key === s.bind.key && d.index === s.bind.index,
          ).definition
          ensure(
            definition.type === obj.type && definition.domain === obj.domain,
            'Тип поля не совпадает с шаблоном',
          )
        }
        s.target = obj.id
        if (s.variant !== undefined) s.view = obj.views?.[s.variant]?.id
        delete s.bind
        delete s.variant
        return true
      })
    }
  tidy(v.root)
  return v
}
export function applySheet(t, owner, optional = false) {
  const previous = owner.views.find((v) => v.shared === t.id)
  const v = project(t, owner, { create: true, optional, id: previous?.id })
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
        if (
          !previous ||
          previous.shared !== v.shared ||
          JSON.stringify(v) === JSON.stringify(previous)
        )
          continue
        const prior = store.get('templates', v.shared)
        ensure(prior?.kind === 'visualization', 'Шаблон вида удалён')
        if (JSON.stringify(project(prior, owner, { id: v.id })) === JSON.stringify(v)) continue
        ensure(!publications.has(v.shared), 'Два изменения общего вида в одной операции')
        const t = {
          ...sheet(v.name, owner, v, store.registry),
          id: prior.id,
          version: prior.version + 1,
        }
        // A partial consumer cannot silently delete bindings that it cannot see.
        if (prior.schema.some((d) => !resolve(owner, d))) {
          ensure(
            JSON.stringify(previous.root) === JSON.stringify(v.root),
            'Сначала добавьте недостающие блоки или отделите вид',
          )
          t.layout.root = prior.layout.root
          t.schema = prior.schema
        }
        publications.set(t.id, t)
        tx.put('templates', t)
      }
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
        d.index >= 0 &&
        key(d.definition) === d.key &&
        !!d.definition.fields === (t.level === 'node'),
      'Неверный ключ',
    )
}
