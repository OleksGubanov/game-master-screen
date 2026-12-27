import test from 'node:test'
import assert from 'node:assert/strict'
import * as C from '../core.mjs'

function setup(opts) {
  const data = C.seed(),
    [a, b] = data.start,
    store = new C.Store(data, opts)
  const read = (id) => store.get('nodes', id)
  const get = (role = 'physical', id = a) => C.resolveRole(read(id), role)[0]
  const hp = (...args) => C.byKey(get(...args), 'hp').value
  const action = (action, amount, role = 'physical', id = a) =>
    store.dispatch('resource', { id, block: get(role, id).id, action, amount })
  return { data, a, b, store, read, get, hp, action }
}
test('shared sheet publishes a single transaction, preserves values, undo, redo and detach', () => {
  const { store, a, b, read, hp, action } = setup()
  action('decrease', 3)
  const draft = new C.Draft(read(a))
  const layout = (id) => read(id).views[1]
  const saved = layout(b)
  draft.change('layout', () => draft.state.node.views[1].root.children.reverse())
  const event = draft.save(store)
  assert.equal(event.changes.length, 3)
  assert.equal(layout(b).root.children[0].renderer, 'inspector')
  assert.equal(layout(b).root.children[0].target, read(b).blocks[1].id)
  assert.equal(hp(), 15)
  assert.equal(hp('physical', b), 18)
  store.undo('layout')
  assert.deepEqual(layout(b), saved)
  store.redo('layout')
  store.transact('detach', (tx) => C.detachSheet(tx.edit('nodes', b).views[1]))
  store.transact('layout', (tx) => (tx.edit('nodes', a).views[1].theme = 'light'))
  assert.equal(layout(b).theme, 'inherit')
  assert.equal(store.get('templates', layout(a).shared).layout.theme, 'light')
})
test('exact field binding, partial application without creating data and undo', () => {
  const { store, read, a, b } = setup()
  const src = structuredClone(read(a))
  src.blocks[2].optional = true
  const t = C.sheet('Новый', src, src.views[0])
  const u = C.sheet('Колонки', src.blocks[1], src.blocks[1].views[0])
  const target = C.node('Контроль', 'person')
  C.project(t, target)
  assert.equal(target.blocks.length, 2)
  store.transact('add', (tx) => {
    tx.put('templates', t)
    tx.put('templates', u)
    tx.put('nodes', target)
  })
  store.transact('apply', (tx) => C.applySheet(t, tx.edit('nodes', target.id)))
  assert.deepEqual(read(target.id).blocks.map(C.roleOf), ['identification', 'tags'])
  store.undo()
  assert.equal(read(target.id).blocks.length, 2)
  store.transact('apply', (tx) => {
    const n = tx.edit('nodes', target.id)
    C.applySheet(t, n, true)
    for (const id of [a, b]) C.applySheet(u, tx.edit('nodes', id).blocks[1])
  })
  assert.equal(C.resolveRole(read(target.id), 'motive').length, 0)
  store.transact('change', (tx) => tx.edit('nodes', a).blocks[1].views[1].root.children.reverse())
  assert.equal(
    read(b).blocks[1].views[1].root.children[0].target,
    C.byKey(read(b).blocks[1], 'temp').id,
  )
})
test('role collision through templates, raw command or JSON is atomic', () => {
  const { store, a, read, get } = setup()
  const copy = C.instantiate(C.template('Иное имя', get()))
  assert.throws(() => C.add(structuredClone(read(a)), copy), /занята/)
  assert.throws(
    () => store.transact('raw', (tx) => tx.edit('nodes', a).blocks.push(copy)),
    /занята/,
  )
  const json = store.snapshot()
  json.nodes[a].blocks.push(copy)
  assert.throws(() => new C.Store(JSON.parse(JSON.stringify(json))), /занята/)
  assert.equal(store.journal.length, 0)
  const repeated = C.collection('Список', [C.field('Тема')], 'topics')
  store.transact('repeat', (tx) => {
    const n = tx.edit('nodes', a)
    C.add(n, repeated)
    assert.throws(() => C.add(n, C.fork(repeated)))
    C.add(n, { ...C.fork(repeated), defId: C.uid() })
  })
  assert.equal(C.resolveRole(read(a), 'topics').length, 2)
  store.undo()
  store.redo()
  assert.equal(C.resolveRole(read(a), 'topics').length, 2)
})
test('old events migrate to one journal with original references, dates, IDs and duplicate HP', () => {
  const data = C.classicSeed(),
    id = data.start[0],
    n = data.nodes[id]
  const extra = C.fork(n.blocks[3])
  C.byKey(extra, 'date').value = '0999-10-14'
  n.blocks.push(extra) // raw legacy input can contain repeated definitions
  n.blocks.push(C.fork(n.blocks[1]))
  const saved = JSON.stringify(data)
  const store = new C.Store(data)
  const next = store.get('nodes', id),
    j = C.resolveRole(next, 'journal')[0]
  assert.equal(JSON.stringify(data), saved)
  assert.deepEqual(
    j.records.map((r) => r.id),
    [n.blocks[3].id, extra.id],
  )
  assert.deepEqual(
    j.records.map((r) => r.fields[0].value),
    ['0842-06-12', '0999-10-14'],
  )
  assert.deepEqual([...C.references(next)], [...C.references(n)])
  assert.equal(next.blocks.filter(C.isResource).length, 2)
  assert(next.migrationNotes.length)
  assert.deepEqual(new C.Store(store.snapshot()).snapshot(), store.snapshot())
})
test('resource amounts, stable actions, policy, temporary reserve, reset and event boundaries', () => {
  const { store, b, action, hp } = setup()
  for (const invalid of [0, -1, NaN, Infinity, '2', null, undefined])
    assert.throws(() => action('decrease', invalid))
  assert.throws(() => action('code', 1))
  assert.equal(store.journal.length, 0)
  store.transact('configure', (tx) => {
    const block = tx.edit('nodes', b).blocks[1]
    C.byKey(block, 'temp').value = 3
    block.resource.actions.reverse()
    block.resource.actions[3].label = 'Иное название'
    block.resource.bound = 'reject'
    block.resource.reset = 'initial'
  })
  const e = action('decrease', 5, 'physical', b)
  assert.equal(hp('physical', b), 16)
  assert.equal(hp('mental', b), 7)
  assert.throws(() => action('increase', 20, 'physical', b))
  assert.equal(store.journal.length, 2)
  assert.equal(store.undo().undoOf, e.transactionId)
  store.redo()
  action('reset', undefined, 'physical', b)
  assert.equal(hp('physical', b), 18)
  action('set', 2.5, 'mental', b)
  assert.equal(hp('mental', b), 2.5)
  action('increase', 150, 'mental', b)
  assert.equal(hp('mental', b), 10)
})
test('authorization includes all consumers, rejects writes and undo without an event', () => {
  const locked = setup({ readOnly: true })
  assert.throws(() => locked.action('increase', 1))
  let veto = false
  const { store, a, b, action } = setup({ permit: (_, c) => !veto || c.id !== b })
  action('increase', 1, 'physical', b)
  veto = true
  assert.throws(() => store.undo(), /доступа/)
  assert.throws(
    () => store.transact('layout', (tx) => (tx.edit('nodes', a).views[1].theme = 'dark')),
    /доступа/,
  )
  assert.equal(store.journal.length, 1)
  assert.equal(store.get('nodes', a).views[1].theme, 'inherit')
})
test('typed collection, multi dictionary, rename-independent references, reorder, conflict', () => {
  const { store, a, b, get, read } = setup()
  const choices = store.get('domains', 'profession').values.map((x) => x.id)
  const items = C.collection(
    'Отношения',
    [
      C.field('Друг', 'node', null, 'friend'),
      C.field('Роли', 'multi', [], 'roles', { domain: 'profession' }),
    ],
    'friends',
  )
  store.transact('setup', (tx) => C.add(tx.edit('nodes', a), items))
  const record = C.makeRecord(items)
  record.fields[0].value = C.reference(read(b))
  record.fields[1].value = choices.slice(0, 2)
  const cmd = (action, args = {}) =>
    store.dispatch('record', { id: a, block: items.id, action, ...args })
  cmd('add', { record })
  cmd('add')
  cmd('move', { record: record.id, index: 1 })
  assert.equal(get('friends').records[1].id, record.id)
  const f = record.fields[1]
  const write = (value) =>
    store.dispatch('field', {
      id: a,
      block: items.id,
      record: record.id,
      field: f.id,
      before: f.value,
      value,
    })
  assert.throws(() => write(['unknown']))
  write(choices)
  assert.throws(() => write([]), /другом/)
  cmd('remove', { record: record.id })
  store.undo()
  assert.deepEqual(get('friends').records[1].fields[1].value, choices)
})

test('sharing and editing in one draft, reusing a node template and deleting custom fields', () => {
  const { store, read, a } = setup()
  const draft = new C.Draft(read(a)),
    n = draft.state.node,
    v = n.views[0]
  const t = C.sheet('Новый лист', n, v)
  draft.change('layout', () => {
    C.share(t, v)
    draft.state.extra.push(['templates', t])
    v.theme = 'light'
  })
  draft.save(store)
  const saved = store.get('templates', t.id)
  assert.equal(saved.layout.theme, 'light')
  const other = C.instantiate(C.template('Общий', read(a)), 'Участник')
  assert.equal(other.views[0].shared, t.id)
  other.blocks[2].defId = C.uid()
  C.remove(other.blocks[2], other.blocks[2].fields[0])
  store.transact('add', (tx) => tx.put('nodes', other))
  store.transact('publish', (tx) => (tx.edit('templates', t.id).layout.theme = 'dark'))
  assert.equal(read(other.id).views[0].theme, 'dark')
  assert.equal(read(other.id).blocks[2].fields.length, 1)
})
