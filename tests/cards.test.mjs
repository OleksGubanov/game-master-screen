import test from 'node:test'
import assert from 'node:assert/strict'
import * as C from '../core.mjs'
const create = () => new C.Store(C.seed())

test('1–3, 7 · two D&D actors, same label, different identities, partial edits round-trip', () => {
  const s = create(),
    dnd = s.values('templates').find((t) => t.name.startsWith('D&D'))
  const a = C.instantiate(dnd, 'Герой'),
    b = C.instantiate(dnd, 'Герой')
  const x = C.block('Талисман', [C.field('Цвет')]),
    y = C.block('Талисман', [C.field('Цвет')])
  C.add(a, x)
  C.add(b, y)
  const t = C.sheet('Один вид', a, a.views[0])
  const before = structuredClone(b.blocks)
  C.applySheet(t, a)
  C.applySheet(t, b)
  assert.deepEqual(b.blocks, before)
  assert.equal(b.views.at(-1).root.children.at(-1).missing.key, x.defId)
  s.transact('init', (tx) => {
    tx.put('nodes', a)
    tx.put('nodes', b)
    tx.put('templates', t)
  })
  const edit = (fn) => s.transact('edit', (tx) => fn(tx.edit('nodes', b.id)))
  edit((n) => n.views.at(-1).root.children.reverse())
  const first = (n) => s.get('nodes', n.id).views.at(-1).root.children[0]
  assert.equal(first(a).target, x.id)
  edit((n) => C.add(n, C.fork(x), n.views.at(-1)))
  assert(first(b).target)
  assert.throws(() => edit((n) => C.add(n, C.fork(x))))
  const saved = s.get('templates', t.id)
  edit((n) => C.remove(n, n.blocks.at(-1)))
  assert.equal(s.get('templates', t.id), saved)
  assert.equal(first(b).missing.key, x.defId)
  assert.throws(() =>
    edit((n) =>
      C.remove(
        n,
        n.blocks.find((x) => x.kind === 'tags'),
      ),
    ),
  )
})
test('4–6 · definition migration retains existing rows, revisions and undo', () => {
  const s = create(),
    n = s.values('nodes')[0],
    b = n.blocks.find((x) => x.kind === 'collection')
  const def = s.get('definitions', b.defId),
    next = structuredClone(def.schema)
  C.add(next, C.field('Количество', 'integer', 4))
  C.reviseDefinition(s, def, next)
  const read = () => s.get('nodes', n.id).blocks.find((x) => x.id === b.id)
  assert.equal(read().records[0].fields.at(-1).value, 4)
  assert.notEqual(C.copyDefinition(def, 'Другая').id, def.id)
  s.undo()
  assert.deepEqual(read(), b)
  s.redo()
  assert.equal(read().records[0].fields.at(-1).value, 4)
})
test('8–12 · diamond graph, dangling references, cycles, groups, recommendations and cartridge import', () => {
  const s = create(),
    n = s.values('nodes')[0]
  const tags = [
    C.tagNode('Предмет', [], 'item'),
    C.tagNode('Оружие', ['item'], 'weapon'),
    C.tagNode('Магический', ['item'], 'magic'),
    C.tagNode('Меч', ['weapon', 'magic'], 'sword'),
  ]
  const pack = {
    id: 'pack',
    version: 1,
    name: 'Проверка',
    tags: ['sword'],
    enabled: true,
    dependencies: [],
    groups: [
      { id: 'one', name: 'Раздел', tags: ['sword'] },
      { id: 'two', name: 'Раздел', tags: [] },
    ],
  }
  s.transact('add', (tx) => {
    for (const t of tags) tx.put('tags', t)
    tx.put('packs', pack)
    C.directTags(tx.edit('nodes', n.id)).push('sword')
  })
  const read = () => s.get('nodes', n.id),
    current = read()
  assert.deepEqual(C.directTags(read()), [...C.directTags(n), 'sword'])
  assert.equal(C.query(C.nodes(s), '', '@item').length, 1)
  assert(C.recommended({ tags: ['weapon'] }, read(), s))
  assert.throws(
    () => s.transact('cycle', (tx) => tx.edit('tags', 'item').parents.push('sword')),
    /Цикл/,
  )
  assert.throws(() => s.transact('delete', (tx) => tx.remove('tags', 'sword')))
  s.transact('move', (tx) => {
    const [a, b] = tx.edit('packs', 'pack').groups
    b.tags.push(a.tags.pop())
  })
  assert.deepEqual(s.get('tags', 'sword').parents, ['weapon', 'magic'])
  assert.equal(read(), current)
  const file = C.cartridge(s, 'pack'),
    other = create()
  C.importCartridge(other, file)
  assert.equal(C.importCartridge(other, file).event, undefined)
  const changed = structuredClone(file)
  changed.tags[0].color = '#334455'
  assert.equal(C.importCartridge(other, changed).conflicts.length, 1)
  changed.tags.find((t) => t.id === 'item').parents = ['sword']
  assert.throws(() => C.importCartridge(other, changed, 'replace'), /Цикл/)
  s.transact('untag', (tx) => C.directTags(tx.edit('nodes', n.id)).pop())
  assert(!C.recommended({ tags: ['weapon'] }, read(), s))
  assert.deepEqual(
    n.blocks.filter((b) => b.kind !== 'tags'),
    read().blocks.filter((b) => b.kind !== 'tags'),
  )
})
test('nested view cycles and bad dependencies fail atomically', () => {
  const s = create(),
    t = s.values('templates').find((x) => x.kind === 'visualization')
  assert.throws(
    () =>
      s.transact('cycle', (tx) =>
        tx.edit('templates', t.id).layout.root.children.push({ id: C.uid(), nested: t.id }),
      ),
    /Цикл/,
  )
  assert.equal(s.journal.length, 0)
})
test('legacy role bindings and same-definition repeats retain values and independent IDs', () => {
  const data = C.seed(),
    n = data.nodes[data.start[0]]
  n.blocks.push(C.fork(n.blocks[2]))
  n.blocks.at(-1).fields[0].value = 'вторая цель'
  for (const x of [
    ...Object.values(data.nodes),
    ...Object.values(data.templates)
      .filter((t) => t.kind === 'node')
      .map((t) => t.schema),
  ]) {
    x.blocks = x.blocks.filter((b) => b.kind !== 'tags')
    for (const b of x.blocks) delete b.defId
  }
  for (const t of Object.values(data.templates)) {
    if (t.kind === 'block') delete t.schema.defId
    if (t.kind !== 'visualization') continue
    delete t.exact
    for (const d of t.schema) {
      delete d.definition.defId
      for (const i of C.walk(t.layout.root))
        if (i.bind?.key === d.key) i.bind.key = C.roleOf(d.definition)
      d.key = C.roleOf(d.definition)
    }
  }
  const s = new C.Store(data)
  const next = s.get('nodes', n.id)
  assert.equal(next.blocks.at(-2).fields[0].value, 'вторая цель')
  assert.notEqual(next.blocks[2].defId, next.blocks.at(-2).defId)
  assert(next.migrationNotes.length)
  assert(C.directTags(next).length)
  const t = s.get('templates', next.views[1].shared)
  assert(C.project(t, next).root.children.every((x) => !x.missing))
})
test('workspace contract · scoped registration, context isolation and disposal', () => {
  const types = new Map(),
    controller = new AbortController()
  let disposed = 0
  const kit = C.registerCards(
    {
      registerDockType: (t) => {
        types.set(t.typeId, t)
        return { dispose: () => types.delete(t.typeId) }
      },
    },
    () => ({
      adapter: { activate: () => true, capture: () => ({}), deactivate: () => ({ dirty: true }) },
      dispose: () => disposed++,
    }),
  )
  assert.equal(types.size, 2)
  const t = types.get('gms.cards.editor')
  assert.throws(() => t.factory({ surface: 'players' }))
  const x = t.factory({ surface: 'gm', signal: controller.signal })
  assert(!x.canClose())
  assert(x.updateContext({}))
  controller.abort()
  x.dispose()
  assert.equal(disposed, 1)
  assert(!x.updateContext({}))
  kit.dispose()
  assert.equal(types.size, 0)
})
