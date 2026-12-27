import test from 'node:test'
import assert from 'node:assert/strict'
import * as C from './core.mjs'
import { Draft } from './src/draft.mjs'
const setup = () => {
  const data = C.seed(),
    store = new C.Store(data),
    [a, b] = data.start
  return { data, store, a, b, get: () => store.get('nodes', a) }
}
test('identification, immutable system keys and duplicate names', () => {
  const { store, a, b, get } = setup()
  const base = get()
  assert.throws(() => base.blocks.pop())
  for (const change of [
    (n) => n.blocks.shift(),
    (n) => n.blocks.push(C.fork(C.identity(n))),
    (n) => (C.byKey(C.identity(n), 'name').value = ' '),
    (n) => (n.id = b),
    (n) => (n.blocks[1].fields[0].value = 1.5),
  ]) {
    assert.throws(() => store.transact('bad', (tx) => change(tx.edit('nodes', a))))
    assert.equal(get(), base)
  }
  store.transact(
    'name',
    (tx) =>
      (C.byKey(C.identity(tx.edit('nodes', a)), 'name').value = C.nameOf(store.get('nodes', b))),
  )
  assert.equal(C.nameOf(get()), C.nameOf(store.get('nodes', b)))
  assert.equal(store.journal.length, 1)
})
test('scoped domains, stable term labels and atomic validation', () => {
  const { store } = setup(),
    d = store.get('domains', 'profession')
  const hero = store.values('nodes')[2],
    id = hero.id
  const other = { id: C.uid(), name: d.name, values: [{ id: C.uid(), label: d.values[1].label }] }
  assert.throws(() =>
    store.transact('bad', (tx) => {
      tx.put('domains', other)
      tx.edit('nodes', id).blocks[3].fields[0].value = other.values[0].id
    }),
  )
  assert.equal(store.get('domains', other.id), undefined)
  assert.throws(() => store.transact('bad', (tx) => tx.remove('domains', d.id)))
  store.transact('rename', (tx) => (tx.edit('domains', d.id).values[1].label = 'Рыцарь'))
  assert.equal(store.get('nodes', id).blocks[3].fields[0].value, d.values[1].id)
})
test('distinct definitions, forked slots, user schema excludes values', () => {
  const { get, store } = setup(),
    n = get()
  const t = C.template('Своя роль', n)
  const x = C.instantiate(t, 'А'),
    y = C.instantiate(t, 'Б')
  assert.throws(() => C.add(x, C.fork(x.blocks[2])))
  C.add(x, C.copyDefinition(store.get('definitions', x.blocks[2].defId), 'Другой').schema)
  x.blocks[2].fields[0].value = 'Улика'
  assert.equal(y.blocks[2].fields[0].value, '')
  assert.equal(x.blocks.at(-1).fields[0].value, '')
  assert.notEqual(x.blocks[1].id, n.blocks[1].id)
  assert.equal([...C.walk(x.views[0].root)].filter((i) => i.target === x.blocks[1].id).length, 4)
  store.transact('batch', (tx) => {
    tx.put('templates', t)
    tx.put('nodes', x)
    tx.put('nodes', y)
  })
  assert.deepEqual(
    C.check(JSON.parse(JSON.stringify(store.snapshot()))),
    JSON.parse(JSON.stringify(store.snapshot())),
  )
})
test('indexed independent occurrences, rename, unresolved and cycle limits', () => {
  const { store, a, b, get } = setup()
  const c = store.values('nodes')[2]
  assert(store.reverse.get(b).has(a))
  store.transact(
    'retarget',
    (tx) => (tx.edit('nodes', a).blocks[3].records[0].fields[1].value[3] = C.reference(c)),
  )
  assert(store.forward.get(a).has(c.id))
  assert(store.forward.get(a).has(b))
  store.transact('rename', (tx) => (C.byKey(C.identity(tx.edit('nodes', b)), 'name').value = 'Имя'))
  assert.equal(C.nameOf(store.resolve([...C.references(get())][0].target)), 'Имя')
  assert(!store.resolve(a, () => true, new Set([a])))
  assert(!store.resolve(a, () => false))
  store.transact('remove', (tx) => tx.remove('nodes', b))
  assert(!store.resolve(b))
  assert.equal([...C.references(get())][0].fallback, 'Отец-пикт')
  store.undo()
  store.undo()
  store.undo()
  assert(!store.reverse.get(c.id))
})
test('one batch, granular subscriptions, dedup and secret boundary', () => {
  const { store, a, b } = setup()
  let hits = 0
  const off = store.subscribe(a, () => hits++)
  const other = store.subscribe(b, () => assert.fail('irrelevant event'))
  const events = [],
    accept = C.historyAdapter((x) => events.push(x))
  const e = store.transact('batch', (tx) => {
    tx.edit('nodes', a).blocks[2].fields[0].value = 'Тайна'
    tx.edit('nodes', a).blocks[2].fields[1].value = 'Препятствие'
  })
  assert.equal(hits, 1)
  off()
  other()
  assert(accept(e))
  assert(!accept(e))
  assert(!JSON.stringify(events).includes('Тайна'))
  assert(!accept(store.transact('secret', (tx) => (tx.edit('nodes', a).secret = true))))
  assert(!accept(store.undo()))
  assert.equal(hits, 1)
})
test('isolated history lanes and gameplay updates, conflicts fail closed', () => {
  const { store, a, get } = setup(),
    b = get().blocks[1]
  const hp = () => get().blocks[1].fields[0].value
  const damage = () => store.dispatch('health', { id: a, block: b.id, delta: -1 })
  const e = damage()
  store.transact('view', (tx) => (tx.edit('nodes', a).views[0].theme = 'light'), { lane: 'layout' })
  assert.equal(hp(), 17)
  assert.equal(store.undo().undoOf, e.transactionId)
  assert.equal(hp(), 18)
  assert.equal(get().views[0].theme, 'light')
  assert.equal(store.redo().redoOf, e.transactionId)
  assert.equal(hp(), 17)
  store.undo('layout')
  assert.equal(get().views[0].theme, 'inherit')
  assert.equal(hp(), 17)
  const draft = new Draft(get())
  draft.change('data', () => (draft.state.node.blocks[2].fields[0].value = 'Цель'))
  damage()
  draft.save(store)
  assert.equal(hp(), 16)
  const clash = new Draft(get())
  clash.change('data', () => (clash.state.node.blocks[1].fields[0].value = 13))
  damage()
  assert.throws(() => clash.save(store))
  assert.equal(hp(), 15)
})
test('single transaction creates target plus rich link and undoes both', () => {
  const { store, a, get } = setup(),
    draft = new Draft(get()),
    n = C.node('Свидетель', 'person')
  draft.change('data', () => {
    draft.state.extra.push(['nodes', n])
    draft.state.node.blocks[3].records[0].fields[1].value = ['Видел ', C.reference(n)]
  })
  draft.travel()
  assert(!draft.dirty)
  draft.travel(true)
  const e = draft.save(store)
  assert.equal(e.changes.length, 2)
  assert(store.reverse.has(n.id))
  store.undo()
  assert(!store.resolve(n.id))
  assert(!store.reverse.has(n.id))
  assert.equal(get().id, a)
})
test('directional tree, nesting, rollback, groups, depth', () => {
  const a = C.slot('a'),
    b = C.slot('b'),
    c = C.slot('c'),
    g = C.group([c])
  const root = C.group([a, b, g]),
    snap = structuredClone(root)
  const row = C.plan(root, a.id, b.id, 'right')
  assert.equal(row.children[0].axis, 'row')
  const next = C.plan(row, a.id, g.id, 'inside')
  assert.equal(C.parent(next, a.id).id, g.id)
  assert.throws(() => C.plan(next, g.id, a.id, 'left'))
  assert.throws(() => C.plan(next, a.id, b.id, 'inside'))
  assert.deepEqual(root, snap)
  C.combine(root, [a.id, b.id])
  C.ungroup(root, root.children[0].id)
  assert.deepEqual(root, snap)
  let tree = root
  for (let i = 0; i < 26; i++) tree = C.group([tree])
  assert.throws(() => [...C.walk(tree)])
})
test('library scope and typed dock contexts', () => {
  const { store, a, b } = setup()
  const source = C.nodes(store, (n) => n.id !== a)
  assert.equal(C.query(source, 'Мирон').length, 0)
  assert.equal(C.query(source, 'медовар', 'person')[0].id, b)
  const ctx = C.capture(store, { id: 'A', target: b, content: 'editor' })
  assert.equal(C.restore(store, 'A', ctx).target, b)
  assert.throws(() => C.restore(store, 'B', ctx))
  assert(!C.restore(store, 'A', ctx, () => false))
  assert.deepEqual(C.windowRange(10000, 3, 80, 8000, 400), [294, 321])
})
test('custom registry validates commands and native hooks, permission veto', () => {
  const registry = C.defaults().register('types', 'even', {
    validate: (v) => Number.isInteger(v) && v % 2 === 0,
    initial: 0,
    label: 'Чётное',
  })
  registry.register('commands', 'custom', (tx, id) =>
    C.add(tx.edit('nodes', id), C.block('Расширение', [C.field('Счёт', 'even', 2)])),
  )
  const data = C.seed(),
    store = new C.Store(data, { registry, permit: (type) => type !== 'deny' })
  store.dispatch('custom', data.start[0])
  assert.throws(() => store.transact('deny', (tx) => tx.remove('nodes', data.start[0])))
  assert.throws(() =>
    store.transact(
      'bad',
      (tx) => (tx.edit('nodes', data.start[0]).blocks.at(-1).fields.at(-1).value = 3),
    ),
  )
  assert.equal(store.journal.length, 1)
})
test('migration preserves 0.1 IDs, repeated values and timestamps', () => {
  const id = C.uid(),
    t = C.uid(),
    f = C.uid(),
    b = C.uid(),
    createdAt = C.now()
  const s = C.migrate({
    nodes: [
      {
        id,
        name: 'Герой',
        blocks: [{ id: b, createdAt, updatedAt: createdAt, templateId: t, values: { [f]: 10 } }],
      },
    ],
    templates: [{ id: t, name: 'Атрибуты', fields: [{ id: f, type: 'integer', name: 'Сила' }] }],
    domains: [],
  })
  assert.equal(C.check(s).nodes[id].blocks[1].fields[0].value, 10)
  assert.equal(s.nodes[id].blocks[1].id, b)
})
test('malformed layouts, inaccessible fields and unsupported versions rejected', () => {
  for (const change of [
    (s) => (s.version = 3),
    (s) => (s.nodes[s.start[0]].views[0].root.children[0].target = 'orphan'),
    (s) => (s.nodes[s.start[0]].blocks[2].fields[0].type = 'eval'),
    (s) =>
      Object.assign(s.nodes[s.start[0]].blocks[2].fields[0], { type: 'date', value: '2026-02-30' }),
  ]) {
    const data = C.seed()
    change(data)
    assert.throws(() => C.check(data))
  }
})
test('host content registry, activation and preservation have per-dock scope', () => {
  const { store, a, b } = setup()
  const dock = {
    id: 'dock',
    store,
    target: a,
    content: 'viewer',
    allowed: (n) => n.id !== b,
    open(id, view, content) {
      Object.assign(this, { target: id, view, content })
    },
  }
  dock.draft = new Draft(C.Viewer.read(dock))
  dock.draft.change(
    'data',
    () => (C.byKey(C.identity(dock.draft.state.node), 'name').value = 'Черновик'),
  )
  const adapter = C.contextAdapter(dock),
    ctx = adapter.capture()
  assert(!adapter.activate({ ...ctx, target: b }))
  assert(adapter.activate({ ...ctx, content: 'editor' }))
  assert.equal(C.nameOf(C.Editor.read(dock)), 'Черновик')
  assert.equal(C.nameOf(C.Viewer.read(dock)), 'Мирон')
  assert(adapter.deactivate().dirty)
  assert(!JSON.stringify(ctx).includes('Черновик'))
})
