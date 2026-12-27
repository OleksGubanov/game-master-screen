import test from 'node:test'
import assert from 'node:assert/strict'
import {
  project,
  create,
  openStore,
  state,
  change,
  tokens,
  object,
  addResource,
  adjustResource,
} from '../src/world.mjs'
import { edit, updateTokens, move } from '../src/space.mjs'
import { consumer, seal, mapAccess, accessReduced } from '../src/presentation.mjs'
import { camera } from '../src/space.mjs'
test('permission intersection, inherited and overridden styles, images, conditions and missing fields', () => {
  const s = project(),
    id = Object.keys(state(s).maps)[0],
    m = () => state(s).maps[id]
  const actor = create(s, id, { x: 4, y: 3 }, 'Скрытый страж')
  const def = addResource(s, [actor], 'Репутация', 5, id),
    ref = def + '/hp'
  updateTokens(s, id, [actor], (t, map, w) => {
    t.public = true
    t.override = {}
    w.styles.basic.fields = [ref, 'missing/no']
    w.styles.basic.image = 'private'
    w.styles.basic.pulse = 1.5
    w.styles.basic.nonzero = true
  })
  let read = 0
  const view = () =>
    tokens(
      s,
      m(),
      true,
      () => true,
      () => ++read,
    )
  assert.equal(view().length, 0)
  edit(s, id, 'visibility', (m) => (m.public = true))
  assert.equal(view()[0].name, '')
  assert.deepEqual(view()[0].fields, [])
  assert.equal(read, 0)
  updateTokens(s, id, [actor], (t) => {
    t.fields = [ref]
    t.override = { pulse: 0 }
  })
  assert.deepEqual(view()[0].fields, ['5'])
  assert.equal(view()[0].pulse, 0)
  assert.deepEqual(
    tokens(s, m(), true, () => false),
    [],
  )
  adjustResource(s, actor, def, -5)
  assert.deepEqual(view()[0].fields, [])
  const before = s.snapshot()
  for (let i = 0; i < 10; i++) view()
  assert.deepEqual(s.snapshot(), before)
  s.transact('privacy', (tx) => (tx.edit('nodes', actor).secret = true))
  assert.equal(view().length, 0)
})
test('stale frames cannot revive a revoked image, fractional boundaries are sealed', () => {
  const seen = [],
    target = {
      getContext: () => ({
        putImageData: (image) => seen.push(image),
        fillRect: () => seen.push(null),
      }),
    }
  const send = consumer(target),
    pixels = { width: 43, height: 25, data: new Uint8ClampedArray(43 * 25 * 4).fill(255) }
  const m = { width: 40, ratio: 0.625, x: -3, y: 2 }
  seal(pixels, m, { ...camera(m), x: 15.25 }, { r: { width: 2, height: 1 }, covered: [1, 1] })
  assert.equal(
    pixels.data.filter((_, i) => i % 4 !== 3).some((v) => v > 26),
    false,
  )
  send({ seq: 5, pixels })
  send({ seq: 7, pixels: null })
  assert.equal(send({ seq: 6, pixels }), false)
  assert.deepEqual(seen, [pixels, null])
})
test('denied second write rolls back first write, no commit events', () => {
  const base = project(),
    id = Object.keys(state(base).maps)[0]
  const ids = [1, 2].map((x) => create(base, id, { x, y: 2 }))
  const s = openStore(base.snapshot(), { permit: (_, c) => c.id !== ids[1] })
  let count = 0
  s.subscribe(null, () => count++)
  assert.throws(() => move(s, id, ids, { x: 5, y: 7 }), /доступ/)
  assert.deepEqual(s.snapshot(), base.snapshot())
  assert.equal(count, 0)
  assert.equal(s.can('data'), false)
})

test('Live policy distinguishes reveals, movement, private fields, partial fog and undo', () => {
  const s = project(),
    id = Object.keys(state(s).maps)[0]
  const actor = create(s, id, { x: 4, y: 3 }, 'Secret name')
  const m = () => state(s).maps[id]
  updateTokens(s, id, [actor], (t, map) => {
    map.public = t.public = true
    t.fields = ['identification/name']
  })
  const read = (previous) => mapAccess(s, m(), new Map(), previous)
  const start = read()
  move(s, id, [actor], { x: 6, y: 4 })
  assert.equal(accessReduced(start, read(start)), false)
  s.transact('private name', (tx) => {
    tx.edit('nodes', actor).blocks[0].fields[0].secret = true
  })
  assert.equal(tokens(s, m(), true)[0].name, '')
  const hidden = read(start)
  assert.equal(accessReduced(start, hidden), true)
  const stroke = (cover) =>
    edit(s, id, 'fog', (map) => {
      map.fog.strokes.push({ kind: 'brush', points: [{ x: 16, y: 12 }], radius: 2, cover })
    })
  stroke(true)
  const covered = read(hidden)
  assert.equal(accessReduced(hidden, covered), true)
  move(s, id, [actor], { x: 16, y: 12 })
  const inside = read(covered)
  assert.equal(accessReduced(covered, inside), true)
  stroke(false)
  const open = read(inside)
  assert.equal(accessReduced(inside, open), false)
  s.undo('data', 'map')
  assert.equal(accessReduced(open, read(open)), true)
})
