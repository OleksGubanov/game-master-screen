import { uid, walk } from './spatial.mjs'
import { ensure, validId, block, node, nameOf, identity, byKey } from './model.mjs'
import { validImage } from './functions.mjs'

export function tagsBlock(tags = []) {
  return { ...block('Теги', [], 'tags'), tags: [...tags] }
}
export const directTags = (n) => n.blocks.find((b) => b.kind === 'tags')?.tags ?? []
export function tagNode(name, parents = [], id = uid()) {
  const n = node(name)
  n.blocks = [identity(n)]
  n.views[0].root.children = n.views[0].root.children.slice(0, 1)
  return { ...n, id, kind: 'tag', parents, related: [], color: '#369877' }
}
export function inherited(ids, lookup) {
  const found = new Set(ids)
  for (const id of found) for (const p of lookup(id)?.parents ?? []) found.add(p)
  return found
}
export function recommended(t, n, store) {
  const tags = inherited(directTags(n), (id) => store.get('tags', id))
  return !t.tags?.length || t.tags.some((id) => tags.has(id))
}
export function refs(ids, table) {
  ensure(
    Array.isArray(ids) &&
      new Set(ids).size === ids.length &&
      ids.every((id) => validId(id) && table[id]),
    'Проверьте ссылки и зависимости',
  )
}
// Iterative topological traversal, including disconnected components.
export function acyclic(items, edges) {
  const incoming = new Map(items.map((x) => [x.id, 0])),
    graph = new Map()
  for (const item of items) {
    const links = [...new Set(edges(item))]
    graph.set(item.id, links)
    for (const key of links) {
      ensure(incoming.has(key), 'Не найдена зависимость')
      incoming.set(key, incoming.get(key) + 1)
    }
  }
  const next = [...incoming.keys()].filter((id) => !incoming.get(id))
  for (const id of next)
    for (const key of graph.get(id)) {
      incoming.set(key, incoming.get(key) - 1)
      if (!incoming.get(key)) next.push(key)
    }
  ensure(next.length === items.length, 'Циклическая зависимость запрещена')
}
export function checkGraph(s) {
  acyclic(Object.values(s.tags), (t) => t.parents)
  acyclic(Object.values(s.packs), (t) => t.dependencies)
  const views = Object.values(s.templates).filter((t) => t.kind === 'visualization')
  acyclic(views, (t) =>
    [...walk(t.layout.root)].flatMap((i) => [i.nested, i.blockView].filter(Boolean)),
  )
}
export function checkTag(x, s) {
  ensure(
    x.kind === 'tag' &&
      byKey(identity(x), 'name').value.trim() &&
      /^#[a-fA-F0-9]{6}$/.test(x.color),
    'Неверный тег',
  )
  refs(x.parents, s.tags)
  refs(x.related, s.tags)
  ensure(!x.related.includes(x.id))
  const a = identity(x).appearance
  ensure(!a?.image || validImage(a.image))
}
export function checkPack(x, s) {
  ensure(
    Number.isSafeInteger(x.version) && x.version > 0 && typeof x.enabled === 'boolean',
    'Проверьте версию набора',
  )
  refs(x.tags, s.tags)
  refs(x.dependencies, s.packs)
  ensure(Array.isArray(x.groups) && new Set(x.groups.map((g) => g.id)).size === x.groups.length)
  for (const g of x.groups) {
    ensure(validId(g.id) && g.name.trim())
    refs(g.tags, s.tags)
    ensure(
      g.tags.every((id) => x.tags.includes(id)),
      'Группа содержит посторонний тег',
    )
  }
  if (x.enabled)
    ensure(
      x.dependencies.every((id) => s.packs[id].enabled),
      'Подключите зависимые наборы',
    )
}
export function tagUsers(store, id) {
  const out = []
  const scan = (n, label) => {
    const condition = [n, ...n.blocks].some((b) =>
      b.views.some((v) => [...walk(v.root)].some((i) => [i.imageTag, i.when].includes(id))),
    )
    if (
      directTags(n).includes(id) ||
      n.blocks.some((b) => b.images?.some((i) => i.tags.includes(id))) ||
      condition
    )
      out.push(label)
  }
  for (const n of store.values('nodes')) scan(n, nameOf(n))
  for (const t of store.values('templates')) {
    if (
      t.tags?.includes(id) ||
      (t.layout && [...walk(t.layout.root)].some((i) => [i.imageTag, i.when].includes(id)))
    )
      out.push('Вид · ' + t.name)
    if (t.kind === 'node') scan(t.schema, 'Шаблон · ' + t.name)
  }
  for (const t of store.values('tags')) {
    if ([...t.parents, ...t.related].includes(id)) out.push('Тег · ' + nameOf(t))
    scan(t, 'Тег · ' + nameOf(t))
  }
  for (const p of store.values('packs')) if (p.tags.includes(id)) out.push('Набор · ' + p.name)
  return out
}
export function cartridge(store, id) {
  const packs = inherited([id], (k) => ({ parents: store.get('packs', k).dependencies }))
  const list = [...packs].map((k) => store.get('packs', k))
  const ids = inherited(
    list.flatMap((p) => p.tags),
    (k) => {
      const t = store.get('tags', k)
      return { parents: [...t.parents, ...t.related] }
    },
  )
  for (const id of ids) {
    const t = store.get('tags', id)
    for (const key of [
      ...t.parents,
      ...t.related,
      ...t.blocks.flatMap((b) => b.images?.flatMap((i) => i.tags) ?? []),
    ])
      ids.add(key)
  }
  const tags = [...ids].map((k) => store.get('tags', k))
  const definitions = [...new Set(tags.flatMap((t) => t.blocks.map((b) => b.defId)))].map((k) =>
    store.get('definitions', k),
  )
  const domains = [
    ...new Set(definitions.flatMap((d) => d.schema.fields.map((f) => f.domain).filter(Boolean))),
  ].map((id) => store.get('domains', id))
  return structuredClone({ format: 'gms-tags-1', packs: list, tags, definitions, domains })
}
export function importCartridge(store, file, policy = 'review') {
  ensure(file.format === 'gms-tags-1' && file.packs.length, 'Неверный формат набора')
  const plan = [],
    conflicts = []
  for (const table of ['domains', 'definitions', 'tags', 'packs']) {
    const rows = file[table]
    ensure(
      Array.isArray(rows) && new Set(rows.map((t) => t.id)).size === rows.length,
      'Дубли в файле',
    )
    for (const row of rows) {
      // 26.6 cartridges still contain the system category on tag nodes.
      const x = table === 'tags' && row.category === 'system' ? { ...row } : row
      if (x !== row) delete x.category
      const prior = store.get(table, x.id)
      if (prior) {
        if (JSON.stringify(prior) === JSON.stringify(x)) continue
        if (
          table === 'definitions' &&
          JSON.stringify(prior.schema.fields.map((f) => [f.key, f.type, f.domain])) ===
            JSON.stringify(x.schema.fields.map((f) => [f.key, f.type, f.domain]))
        )
          continue
        conflicts.push(table === 'tags' ? nameOf(x) : x.name)
        if (policy !== 'replace') continue
        ensure(
          table !== 'definitions' && (table !== 'packs' || x.version >= prior.version),
          'Несовместимая версия. Сохраните местный ресурс',
        )
      }
      plan.push([table, x])
    }
  }
  if (policy === 'preview' || (conflicts.length && policy === 'review')) return { conflicts }
  const event = store.transact('tags.import', (tx) => {
    for (const [table, x] of plan) tx.put(table, x)
  })
  return { event, conflicts }
}
