import { edit } from '../src/space.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { project, state, create, object, identity } from '../src/world.mjs'
import { pack, unpack } from '../src/archive.mjs'
test('copy migration, invalid revisions, cyclic addresses, raster safety and missing nodes', () => {
  const s = project(),
    m = Object.keys(state(s).maps)[0],
    id = create(s, m, { x: 1, y: 2 })
  const a = pack(s)
  assert.deepEqual(unpack(a).store.snapshot(), a.world)
  a.format = 1
  const b = unpack(a)
  assert.equal(a.format, 1)
  assert.ok(object(b.store, id))
  a.format = 3
  assert.throws(() => unpack(a))
  a.format = 2
  a.files.pic = 'data:image/svg+xml;base64,AAAA'
  assert.throws(() => unpack(a))
  delete a.files.pic
  identity(a.world.nodes[id]).location = { owner: id, kind: 'container' }
  assert.throws(() => unpack(a))
  delete a.world.nodes[id]
  assert.throws(() => unpack(a))
  assert.equal(identity(object(s, id)).location.x, 1)
})

test('format 2 restores all square projections and their calibration', () => {
  for (const type of ['iso2', 'iso30', 'diamond']) {
    const s = project(),
      m = Object.values(state(s).maps)[0]
    edit(s, m.id, 'grid', (map) =>
      Object.assign(map.grid, {
        type,
        snap: true,
        show: true,
        public: true,
        x: -2.5,
        y: 3.25,
        size: 1.25,
      }),
    )
    const next = unpack(pack(s)).store
    assert.deepEqual(state(next).maps[m.id].grid, state(s).maps[m.id].grid)
  }
})
