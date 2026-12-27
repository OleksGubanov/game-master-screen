import assert from 'node:assert/strict'
import test from 'node:test'
import { Store, seed, registerObjectCards, capture, restore, byKey, identity } from '../core.mjs'
import { initialOutput, preferences, migrateOutput, rasterOptions } from '../src/output.mjs'
import { objectHistory } from '../src/history.mjs'

test('26.4 geometry, logical size, physical density and project presets', () => {
  const old = { width: 800, height: 1200, density: 2, padding: 16 }
  const config = migrateOutput(old)
  assert.equal(config.width, 400)
  for (const [k, v] of Object.entries(old)) assert.equal(rasterOptions(config)[k], v)
  assert.equal(rasterOptions({ ...config, density: 3 }).width, 1200)
  const print = rasterOptions({
    ...initialOutput,
    unit: 'mm',
    width: 63,
    height: 88,
    dpi: 300,
    density: 4,
  })
  assert.deepEqual([print.width, print.height], [744, 1039])
  const db = new Map()
  const storage = {
    getItem: (k) => db.get(k),
    setItem: (k, v) => db.set(k, v),
    removeItem: (k) => db.delete(k),
  }
  const api = preferences(storage, 'one')
  api.savePreset('Квадрат', 'format', config)
  const full = api.savePreset('Тёмный', 'full', { ...config, scheme: 'dark' })
  full.value.scheme = 'light'
  assert.equal(api.presets()[1].value.scheme, 'dark')
  assert(!('scheme' in api.presets()[0].value))
  assert.equal(preferences(storage, 'two').presets().length, 0)
  assert.throws(() => rasterOptions({ ...config, density: 0 }))
})
test('object history excludes composition, undo and other nodes, preserves legacy summaries', () => {
  const s = new Store(seed())
  const [a, b] = s.values('nodes')
  const edit = (fn) => s.transact('node.save', (tx) => fn(tx.edit('nodes', a.id)))
  edit((n) => (n.views[0].name += '!'))
  assert.equal(objectHistory(s.journal, a.id).length, 0)
  edit((n) => (byKey(identity(n), 'name').value = 'Изменено'))
  s.undo('data')
  assert.equal(objectHistory(s.journal, a.id).length, 1)
  assert.equal(objectHistory(s.journal, b.id).length, 0)
  assert(!JSON.stringify(s.journal).includes('Изменено'))
  const legacy = { commandType: 'health', lane: 'data', targetIds: [a.id] }
  assert.deepEqual(objectHistory([legacy], a.id), [legacy])
})
test('single registration and scoped workspace restore', () => {
  let type
  registerObjectCards(
    {
      registerDockType(t) {
        type = t
        return { dispose() {} }
      },
    },
    () => {},
  )
  assert.equal(type.typeId, 'gms.cards.workspace')
  assert.throws(() => type.factory({ surface: 'public' }))
  const s = new Store(seed())
  const ctx = capture(s, {
    id: 'A',
    workspace: 'gm1',
    content: 'exporter',
    target: s.values('nodes')[0].id,
    scales: { exporter: 1.2 },
    draft: 'secret',
  })
  assert.throws(() => restore(s, 'A', ctx))
  assert.equal(restore(s, 'A', ctx, undefined, 'gm1').scales.exporter, 1.2)
  assert.equal(restore(s, 'A', ctx, undefined, 'gm1').content, 'exporter')
  assert(!JSON.stringify(ctx).includes('secret'))
})
