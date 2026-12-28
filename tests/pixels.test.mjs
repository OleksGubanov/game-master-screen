import test from 'node:test'
import assert from 'node:assert/strict'
import { fullFrame, changedRegion } from '../modules/presentation/src/pixels.mjs'
import { sceneValid, OutputLink } from '../modules/presentation/src/protocol.mjs'
import { seal } from '../modules/map/src/presentation.mjs'
import { transform } from '../modules/map/src/space.mjs'

const frame = (width = 8, height = 5) =>
  fullFrame({ width, height, data: new Uint8ClampedArray(width * height * 4).fill(255) })
const scene = (value) => ({
  background: '#000000',
  layers: [{ type: 'pixels', value, x: 0, y: 0, scale: 100 }],
})
test('15.13 Rectangles contain only changed public pixels and match a confirmed revision', () => {
  const before = frame(),
    after = frame()
  const data = new Uint32Array(after.bytes)
  data[10] = 0xff001122
  data[20] = 0xff332211
  const patch = changedRegion(after, before, 23)
  assert.deepEqual([patch.x, patch.y, patch.w, patch.h, patch.base], [2, 1, 3, 2, 23])
  assert.equal(sceneValid(scene(patch)), true)
  assert.deepEqual(
    [...new Uint32Array(patch.bytes)],
    [data[10], data[11], data[12], data[18], data[19], data[20]],
  )
  assert.equal(changedRegion(after, null, 23), after)
  assert.equal(changedRegion(after, frame(7), 23), after)
  for (const invalid of [
    { base: 0 },
    { x: -1 },
    { h: 1.1 },
    { w: 300 },
    { bytes: new ArrayBuffer(1024) },
    { secret: 'private' },
  ])
    assert.equal(sceneValid(scene({ ...patch, ...invalid })), false)
})
test('15.24 Only a full replacement or blackout can supersede an in-flight frame', async () => {
  const wire = []
  const out = new OutputLink({
    notify: () => {},
    deliver: (p) => wire.push(p),
    capture: () => true,
    disconnect: () => assert.fail(),
  })
  out.start({ width: 8, height: 5 })
  const send = (rev, frame) => out.send({ session: out.session, rev, scene: scene(frame) })
  const ack = (rev) => out.ack({ session: out.session, rev, state: rev ? 'drawn' : 'black' })
  assert.equal(send(1, frame()), false)
  await ack(0)
  assert.equal(send(1, frame()), true)
  assert.equal(send(2, changedRegion(frame(), frame(), 1)), false)
  assert.equal(send(3, frame()), true)
  assert.equal(await ack(1), false)
  assert.equal(await ack(3), true)
  assert.equal(send(4, changedRegion(frame(), frame(), 1)), false)
  assert.equal(send(4, changedRegion(frame(), frame(), 3)), true)
  out.black()
  assert.equal(await ack(4), false)
  assert.equal(wire.at(-1).scene, null)
  out.stop()
})
test('06.07 Pixel coverage at fractional edges remains conservative on every cached projection', () => {
  const r = { width: 31, height: 20 }
  const cache = {}
  for (const zoom of [0.23, 1, 1.2, 2.56, 6.125]) {
    const m = { x: 0.23, y: 0.7, width: 40, ratio: 0.61 }
    const c = { x: 18.75, y: 10.125, zoom }
    const width = 239,
      height = 128
    const t = transform(m, c, width, height),
      origin = t.screen(m)
    const sx = r.width / (m.width * t.k),
      sy = r.height / (m.width * m.ratio * t.k)
    for (const seed of [7, 21]) {
      const covered = Uint8Array.from({ length: r.width * r.height }, (_, i) =>
        Number((i * 3 + seed) % 13 < 4),
      )
      for (let trial = 0; trial < 2; trial++) {
        const data = new Uint8ClampedArray(width * height * 4).fill(245)
        seal({ width, height, data }, m, c, { r, covered }, cache)
        for (let y = 0; y < height; y++)
          for (let x = 0; x < width; x++) {
            const a = Math.floor((x - origin.x) * sx),
              b = Math.ceil((x + 1 - origin.x) * sx)
            const top = Math.floor((y - origin.y) * sy),
              end = Math.ceil((y + 1 - origin.y) * sy)
            let masked = false
            for (let j = top; j < end; j++)
              for (let i = a; i < b; i++)
                if (i < 0 || j < 0 || i >= r.width || j >= r.height || covered[j * r.width + i])
                  masked = true
            assert.equal(data[(x + y * width) * 4], masked ? 12 : 245)
          }
      }
    }
  }
})
