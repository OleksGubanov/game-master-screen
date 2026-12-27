import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as W from '../core.mjs'

function example() {
  const store = new W.Store(W.empty())
  const source = W.node('Источник'),
    target = W.node('Цель'),
    other = W.node('Вторая цель')
  const table = W.collection('Реестр', [W.field('Обстоятельства', 'text', '', 'details')])
  table.records.push(W.makeRecord(table))
  W.add(source, table)
  const field = W.byKey(W.identity(source), 'summary')
  const ref = W.reference(target, { label: 'секрет\nмастера' })
  W.writeTextParts(field, ['🧭 До ', ref, ' после'])
  W.writeTextParts(table.records[0].fields[0], ['Встреча ', W.reference(other)])
  for (const node of [target, other, source]) store.dispatch('node.create', { node })
  const read = () => W.byKey(W.identity(store.get('nodes', source.id)), 'summary')
  return { source, target, other, field, ref, store, read }
}
test('Plain links preserve field schemas, index records, clone occurrences and clear templates', () => {
  const { field, source, target, other, ref, store, read } = example()
  assert.equal(field.type, 'text')
  assert.equal(read().value, '🧭 До секрет\nмастера после')
  assert.deepEqual(W.textParts(read()), ['🧭 До ', ref, ' после'])
  assert.deepEqual(store.forward.get(source.id), new Set([target.id, other.id]))
  assert.ok(store.reverse.get(other.id).has(source.id))
  const cloned = W.fork(source)
  const refs = Array.from(W.references(cloned))
  assert.equal(refs.length, 2)
  assert.notEqual(refs[0].id, ref.id)
  assert.equal(refs[0].target, target.id)
  assert.equal(Array.from(W.references(W.template('Без значений', source).schema)).length, 0)
  assert(!JSON.stringify(W.sheet('Вид', source, source.views[0])).includes(ref.id))
  const copy = new W.Store(JSON.parse(JSON.stringify(store.snapshot())))
  assert.deepEqual(W.byKey(W.identity(copy.get('nodes', source.id)), 'summary'), read())
})
test('Reject invalid ranges, overlapping links, duplicate occurrences and conflicting text edits', () => {
  const { source, target, other, store, read } = example()
  const before = store.snapshot()
  for (const corrupt of [
    (f) => f.links[0].end++,
    (f) => f.links.push(structuredClone(f.links[0])),
    (f) => (f.links[0].ref.target = '__proto__'),
    (f) => (f.value = ''),
    (f) => W.writeTextParts(f, [f.links[0].ref, f.links[0].ref]),
  ]) {
    assert.throws(() =>
      store.transact('node.save', (tx) =>
        corrupt(W.byKey(W.identity(tx.edit('nodes', source.id)), 'summary')),
      ),
    )
    assert.deepEqual(store.snapshot(), before)
  }
  const args = {
    id: source.id,
    block: W.identity(source).id,
    field: read().id,
    before: read().value,
    value: 'Снята',
  }
  assert.throws(() => store.dispatch('field', args), /ссылки/)
  const draft = new W.Draft(store.get('nodes', source.id))
  draft.change(
    'data',
    () => (W.byKey(W.identity(draft.state.node), 'summary').links[0].ref.target = other.id),
  )
  store.dispatch('field', { ...args, beforeLinks: read().links, links: [] })
  assert.throws(() => draft.save(store), /другом доке/)
  assert.equal(read().value, 'Снята')
  assert(!store.forward.get(source.id).has(target.id))
  store.undo('data')
  assert.equal(read().links[0].ref.target, target.id)
  store.redo('data')
  assert.equal(read().value, 'Снята')
})
test('Public text strips the whole private occurrence unless its exact ID and target are allowed', () => {
  const { source, target, other, store, ref } = example()
  const grant = {
    id: source.id,
    allowed: true,
    label: 'Место',
    fields: [{ block: W.identity(source).id, key: 'summary', label: 'Маршрут' }],
  }
  const text = () => W.publicFrame(store, grant).fields[0].value
  assert.equal(text(), '🧭 До  после')
  grant.links = [{ id: ref.id, target: other.id, label: 'Обманка' }]
  assert.equal(text(), '🧭 До  после')
  grant.links = [{ id: ref.id, target: target.id, label: 'маяка' }]
  assert.equal(text(), '🧭 До маяка после')
  store.transact('node.save', (tx) => (tx.edit('nodes', target.id).secret = true))
  assert.equal(text(), '🧭 До  после')
  assert.ok(!JSON.stringify(W.publicFrame(store, grant)).includes('секрет'))
})
