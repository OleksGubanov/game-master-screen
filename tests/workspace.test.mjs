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
    automatic: false,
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
test('three registrations and scoped workspace restore', () => {
  const types = []
  registerObjectCards(
    {
      registerDockType(t) {
        types.push(t)
        return { dispose() {} }
      },
    },
    () => {},
  )
  assert.deepEqual(
    types.map((t) => t.typeId),
    ['gms.cards.workspace', 'gms.cards.library', 'gms.cards.classification'],
  )
  const [type] = types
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

import { changeUnit, maskCircle, geometry } from '../src/output.mjs'
test('26.6 round masks and unit conversion preserve previous output and reject bad geometry', () => {
  const config = {
    ...initialOutput,
    round: true,
    unit: 'mm',
    width: 63.17,
    height: 88.91,
    padding: 2.74,
  }
  const base = rasterOptions(config)
  assert.deepEqual(maskCircle(config, 511, 800), [255.5, 400, 255.5])
  for (let i = 0; i < 100; i++) {
    changeUnit(config, 'px')
    for (const k of ['width', 'height', 'padding']) assert(Number.isInteger(config[k]))
    changeUnit(config, 'mm')
  }
  assert.deepEqual(rasterOptions(config), base)
  config.mask = { x: 25, y: 60, size: 80 }
  const preset = geometry(config)
  config.mask.x = 22
  assert.deepEqual(maskCircle(preset, 100, 200), [25, 120, 40])
  config.mask.size = 0
  assert.throws(() => rasterOptions(config))
})
test('history keeps only 200 summaries for long sessions', () => {
  const store = new Store(seed())
  const hero = store.values('nodes')[0]
  for (let i = 0; i < 208; i++)
    store.transact(
      'node.save',
      (tx) => (byKey(identity(tx.edit('nodes', hero.id)), 'name').value = 'Имя ' + i),
    )
  assert.equal(objectHistory(store.journal, hero.id).length, 200)
})
