import test from 'node:test'
import assert from 'node:assert/strict'
import { Store, byKey, identity, reviseDefinition } from '../../../.deps/cards/core.mjs'
import {
  project,
  openStore,
  state,
  create,
  addResource,
  adjustResource,
  change,
  tokens,
} from '../src/world.mjs'
test('real Cards Store • same ID and resource, definition rename, safe values, persistence', () => {
  const s = project(),
    key = Object.keys(state(s).maps)[0],
    map = () => state(s).maps[key]
  assert.ok(s instanceof Store)
  const id = create(s, key, { x: 1, y: 2 }),
    n = () => s.get('nodes', id)
  const def = addResource(s, [id], 'Воля', 7)
  change(s, 'map.style', (w) => {
    const m = w.maps[key]
    m.public = true
    m.tokens[id].public = true
    m.tokens[id].override.fields = [def + '/hp', 'unknown/key']
  })
  const b = () => n().blocks.find((b) => b.defId === def)
  assert.equal(tokens(s, map())[0].id, id)
  assert.deepEqual(tokens(s, map(), true)[0].fields, [])
  assert.equal(tokens(s, map(), true)[0].name, '')
  s.dispatch('resource', { id, block: b().id, action: 'decrease', amount: 3 })
  assert.deepEqual(tokens(s, map())[0].fields, ['4'])
  adjustResource(s, id, def, 2)
  assert.equal(byKey(b(), 'hp').value, 6)
  const d = s.get('definitions', def)
  reviseDefinition(s, d, { ...structuredClone(d.schema), label: 'Стойкость' })
  change(s, 'map.visibility', (w) => (w.maps[key].tokens[id].fields = [def + '/hp']))
  const restored = openStore(JSON.parse(JSON.stringify(s.snapshot())))
  const publicTokens = tokens(restored, state(restored).maps[key], true)
  assert.deepEqual(publicTokens[0].fields, ['6'])
  assert.ok(!JSON.stringify(publicTokens).includes(id))
  const before = s.snapshot()
  assert.throws(() => adjustResource(s, id, 'missing', 1))
  assert.throws(() => s.transact('field', (tx) => delete identity(tx.edit('nodes', id)).location))
  assert.deepEqual(s.snapshot(), before)
})
test('Explicit binding uses one definition and independent component IDs, undo removes both binding and value', async () => {
  const { useResource } = await import('../src/world.mjs')
  const s = project(),
    key = Object.keys(state(s).maps)[0]
  const a = create(s, key, { x: 1, y: 1 }),
    b = create(s, key, { x: 2, y: 1 })
  const id = addResource(s, [a], 'Ловкость', 6, key)
  adjustResource(s, a, id, -2)
  useResource(s, [b], id, key)
  const values = () => tokens(s, state(s).maps[key]).map((t) => t.fields)
  assert.deepEqual(values(), [['4'], ['6']])
  s.undo()
  assert.deepEqual(values(), [['4'], []])
  s.redo()
  assert.deepEqual(values(), [['4'], ['6']])
})
