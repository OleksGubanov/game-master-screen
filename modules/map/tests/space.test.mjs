import { test } from 'node:test'
import assert from 'node:assert/strict'
import { project, state, create, object, address, nodes, tokens } from '../src/world.mjs'
import {
  move,
  edit,
  gateAt,
  locate,
  contain,
  party,
  updateTokens,
  convert,
  addMap,
  transform,
  camera,
  distance,
  snap,
  zoom,
} from '../src/space.mjs'
function setup() {
  const s = project(),
    a = Object.keys(state(s).maps)[0],
    b = addMap(s, 'Грот', null, 0.5)
  const ids = [1, 2, 3].map((x) => create(s, a, { x, y: 3 }))
  const maps = () => state(s).maps
  for (const [from, to] of [
    [a, b],
    [b, a],
  ])
    edit(s, from, 'gate', (m) => m.gates.push(gateAt(m, maps()[to], { x: 0, y: 0 })))
  return { s, a, b, ids, maps }
}
test('party, conflicting moves, atomic rollback, split, travel, return and one address', () => {
  const { s, a, b, ids, maps } = setup()
  const [x, y, z] = ids,
    p = party(s, ids, 'Поход'),
    pos = (id) => address(object(s, id))
  updateTokens(s, a, [y], (t) => (t.locked = true))
  const before = s.snapshot()
  assert.throws(() => move(s, a, ids, { x: 6, y: 8 }))
  assert.deepEqual(s.snapshot(), before)
  updateTokens(s, a, [y], (t) => (t.locked = false))
  const expected = ids.map(pos)
  move(s, a, ids, { x: 6, y: 8 }, { expected })
  assert.equal(pos(z).x, 8)
  assert.throws(() => move(s, a, ids, { x: 7, y: 9 }, { expected }))
  s.undo()
  assert.equal(pos(x).x, 1)
  s.redo()
  assert.equal(pos(x).x, 6)
  party(s, [z], 'Дозор')
  assert.deepEqual(state(s).parties[p].ids, [x, y])
  const gate = maps()[a].gates[0].id
  assert.throws(() => move(s, a, [x, y], null, { gate }))
  move(s, a, [x, y], null, { gate, confirmed: true })
  assert.equal(tokens(s, maps()[a]).length, 1)
  assert.equal(pos(y).x - pos(x).x, 1)
  move(s, b, [x, y], null, { gate: maps()[b].gates[0].id, confirmed: true })
  assert.equal(nodes(s).length, 3)
  assert.equal(tokens(s, maps()[a]).length, 3)
  contain(s, y, x)
  contain(s, z, y, 'equipment')
  assert.throws(() => contain(s, x, z))
  move(s, a, [x], { x: 12, y: 3 })
  assert.equal(locate(s, z).x, 12)
  assert.equal(pos(y).x, undefined)
  updateTokens(s, a, [x], (_, m) => delete m.tokens[x])
  assert.equal(pos(x).x, 12)
})
test('annotation conversion preserves provenance, no duplicate drawing, one history step', () => {
  const { s, a, b, maps, ids } = setup()
  edit(s, a, 'draw', (m) => m.marks.push({ id: 'line', points: [{ x: 1, y: 2 }], text: 'Вход' }))
  for (const kind of ['token', 'node', 'link', 'gate']) {
    const id = convert(s, a, 'line', kind, kind === 'gate' ? b : ids[0])
    if (kind === 'token') assert.equal(address(object(s, id)).y, 2)
    if (kind === 'node') assert.equal(address(object(s, id)), undefined)
    if (kind === 'gate') assert.equal(maps()[a].gates.at(-1).origin.mark, 'line')
    assert.equal(maps()[a].marks.length, +(kind === 'link'))
    s.undo()
    assert.equal(maps()[a].marks[0].id, 'line')
    assert.equal(nodes(s).length, 3)
  }
})
test('metric calibration, cursor anchor, resize, square and both hex orientations', () => {
  const { maps, b } = setup(),
    m = maps()[b],
    c = camera(m),
    p = { x: 2, y: -3 }
  for (const [w, h] of [
    [1920, 1080],
    [335, 811],
  ]) {
    const t = transform(m, c, w, h),
      u = transform(m, zoom(c, p, 3), w, h)
    assert.ok(distance(u.world(t.screen(p)), p) < 1e-9)
  }
  for (const type of ['square', 'flat', 'pointy']) {
    const g = { type, size: 2, snap: true, x: 1, y: -1 },
      q = snap(g, { x: 7.1, y: 9.2 })
    assert.ok(distance(q, snap(g, q)) < 1e-8)
    assert.ok(distance(q, { x: 7.1, y: 9.2 }) < 1.5)
  }
})

test('diamond snap follows the containing projected square across positive and negative tile indices', () => {
  for (const [type, aspect] of [
    ['iso2', 0.5],
    ['iso30', 1 / Math.sqrt(3)],
    ['diamond', 1],
  ]) {
    const g = { type, size: 8, snap: true, x: -3.7, y: 6.1 }
    const project = (i, j) => ({
      x: g.x + ((i - j) * g.size) / 2,
      y: g.y + ((i + j) * g.size * aspect) / 2,
    })
    for (const [i, j] of [
      [-5, 3],
      [0, 0],
      [7, -2],
    ]) {
      const center = project(i + 0.5, j + 0.5)
      for (const [u, v] of [
        [0.01, 0.99],
        [0.99, 0.97],
        [0.5, 0.5],
      ]) {
        const p = project(i + u, j + v)
        assert.ok(distance(snap(g, p), center) < 1e-9)
        assert.deepEqual(snap({ ...g, snap: false }, p), p)
      }
    }
  }
})
