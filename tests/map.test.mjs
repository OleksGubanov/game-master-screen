import test from 'node:test'
import assert from 'node:assert/strict'
import { Store } from '../.deps/cards/core.mjs'
import * as map from '../.deps/map/modules/map/src/index.mjs'
import { scenarioWorld, blank, mention } from '../modules/scenario/src/index.mjs'

test('S08 S13 real Map project, shared world, explicit placement, undo after independent token edit', () => {
  const store = map.project('Мыс')
  assert.ok(store instanceof Store)
  const maps = () =>
    Object.values(map.state(store).maps).map((m) => ({ id: m.id, kind: 'map', name: m.title }))
  const [bay] = maps()
  const resources = {
    list: maps,
    resolve: (kind, id) => maps().find((m) => m.id === id && m.kind === kind),
  }
  let opened
  const world = scenarioWorld(store, {
    resources,
    canRead: (n) => n.id !== map.rootId,
    navigate: (x) => (opened = x),
  })
  const doc = blank(),
    location = mention('map', bay.id)
  doc.content[0].content[0].content = [location]
  const canvas = world.create('Сцена', doc)
  world.open(location.attrs)
  assert.deepEqual(opened, { id: bay.id, kind: 'map' })
  assert.equal(world.resolve(location.attrs).name, 'Мыс')
  const edit = world.edit(canvas)
  const created = edit.newNode('Часовой')
  const next = structuredClone(edit.doc)
  next.content[0].content[0].content.push(mention('node', created.id))
  edit.apply(next, { created, command: 'scenario.createLinked' })
  edit.travel()
  assert.ok(!store.resolve(created.id))
  edit.travel(true)
  map.move(store, bay.id, [created.id], { x: 2, y: 4 }, { place: true })
  world.update(created.id, { name: 'Разведчик' })
  assert.ok(edit.travel().kept)
  assert.equal(map.tokens(store, map.state(store).maps[bay.id])[0].name, 'Разведчик')
  assert.deepEqual(world.read(canvas), doc)
  const restored = map.openStore(store.snapshot())
  assert.deepEqual(scenarioWorld(restored).read(canvas), doc)
  assert.ok(map.state(restored).maps[bay.id].tokens[created.id])
})
