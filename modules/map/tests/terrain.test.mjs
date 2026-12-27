import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  raster,
  index,
  cell,
  fogCells,
  illumination,
  sources,
  clearRay,
  sight,
  visible,
} from '../src/terrain.mjs'
import { newMap, newZone } from '../src/world.mjs'
const pt = (x, y) => ({ x, y })
function sample(kind = 'rect', edits = []) {
  const m = newMap('Test', 'z', null, 1)
  m.width = 20
  if (kind) m.terrain.edits.push({ kind, points: [pt(8, 8), pt(12, 12)], value: 5 })
  m.terrain.edits.push(...edits)
  return raster(m, null, 20)
}
const day = { ...newZone('A').light, sun: { angle: 0, alt: 45 }, hour: 12, cloud: 0, ambient: 0.2 }
const at = (r, x, y, config = day) => illumination(r, y * 20 + x, sources(r, config, 0))[0]
test('directional silhouette, flat receiver, steep slope, step and moon', () => {
  const box = sample(),
    circle = sample('ellipse'),
    flat = sample(null)
  assert.ok(at(flat, 6, 9) > 1)
  assert.equal(at(box, 6, 9), 0.2)
  assert.ok(at(box, 1, 9) > 1)
  assert.ok(at(circle, 4, 8) > at(box, 4, 8))
  assert.equal(at(circle, 4, 9), 0.2)
  assert.equal(at(box, 6, 7), at(flat, 6, 7))
  const step = sample('rect', [{ kind: 'rect', points: [pt(0, 0), pt(7, 20)], value: 4 }])
  assert.ok(at(step, 5, 9) > at(box, 5, 9))
  const slope = sample(null)
  for (let i = 0; i < slope.z.length; i++) slope.z[i] = (i % 20) * 0.4
  assert.ok(at(slope, 2, 2) > 1)
  assert.ok(at(slope, 2, 2, { ...day, hour: 0 }) < 1)
  assert.ok(clearRay(slope, 42, 16.5, 2.5, 8))
})
test('separate lights, visibility and cover order', () => {
  const r = sample(),
    eye = { x: 5.5, y: 9.5, height: 2, range: 20 }
  const lamp = { ...eye, color: '#ff3300' }
  const lights = { ...day, lamps: [lamp, { ...lamp, x: 15.5 }] }
  const one = at(r, 5, 9, { ...day, lamps: [lamp] })
  assert.ok(one > 0.2)
  assert.equal(at(r, 5, 9, lights), one)
  assert.equal(sight(r, eye, pt(15, 9)), false)
  assert.ok(sight(r, eye, pt(3, 9)))
  const spot = pt(5, 9),
    stroke = { kind: 'rect', points: [pt(1, 1), pt(8, 12)] }
  const fog = { cover: true, strokes: [stroke, { ...stroke, cover: true }] }
  assert.equal(visible(r, fog, spot), false)
  fog.strokes.push(stroke)
  assert.equal(visible(r, fog, spot), true)
  assert.equal(visible(r, { cover: false, strokes: [], los: eye }, pt(16, 9)), false)
})
test('height source is immutable, brush adds once, reset restores gray, scale persists', () => {
  const m = newMap('A', 'z', null, 1)
  m.width = 10
  const original = new Uint8Array(100).fill(51)
  const brush = {
    kind: 'brush',
    points: [pt(2, 2), pt(4, 4), pt(2, 2)],
    value: 5,
    radius: 1,
    mode: 'add',
  }
  m.terrain.edits.push(brush)
  const r = raster(m, original, 10)
  assert.equal(r.z[22], 7)
  assert.equal(r.z[9], 2)
  assert.equal(index(r, cell(r, 22)), 22)
  m.terrain.edits.push({ ...brush, mode: 'reset' })
  assert.equal(raster(JSON.parse(JSON.stringify(m)), original, 10).z[22], 2)
  assert.ok(original.every((x) => x === 51))
})

test('bounded fog raster matches visibility including overlapping strokes, shifted origin and LOS', () => {
  const m = newMap('Cave', 'z', null, 0.75)
  m.x = -4
  m.y = -7
  const r = raster(m, null, 32)
  const fog = {
    cover: true,
    los: { x: 6, y: 6, range: 12, height: 2 },
    strokes: [
      { kind: 'ellipse', points: [pt(21, 14), pt(-3, -6)], cover: false },
      { kind: 'rect', points: [pt(0, 2), pt(0, 2), pt(12, 4)], cover: true },
      { kind: 'brush', points: [pt(-20, 6), pt(12, 8), pt(5, 4)], radius: 1.4, cover: false },
      { kind: 'brush', points: [pt(2, 3)], radius: 3, cover: true },
    ],
  }
  const result = fogCells(r, fog)
  for (let i = 0; i < result.length; i++) assert.equal(result[i], Number(!visible(r, fog, cell(r, i))))
})
