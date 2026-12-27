import test from 'node:test'
import assert from 'node:assert/strict'
import { OutputLink, newer, sceneValid } from '../modules/presentation/src/protocol.mjs'
import { Director, compose } from '../modules/presentation/src/director.mjs'
import { displaysFor, windowBounds } from '../desktop/placement.mjs'
const size = { width: 1200, height: 700 }
const part = { id: 'secret-key', visible: true, x: 0, y: 0, scale: 100 }
const draft = { background: '#000000', layers: [part] }
const field = { type: 'text', value: 'Ключ' }
function setup(resolve = () => field, capture = () => 'screen') {
  const wire = []
  let state,
    update,
    permitted = true
  const sources = {
    resolve,
    allowed: () => permitted,
    subscribe: (fn) => {
      update = fn
    },
    stop() {},
    start() {},
    pause() {},
  }
  const link = new OutputLink({
    deliver: (p) => wire.push(p),
    notify: (e) => state(e),
    capture,
    disconnect: () => {
      link.stop()
      state({ kind: 'error' })
    },
  })
  const director = new Director(
    {
      listen: (fn) => {
        state = fn
      },
      send: (p) => link.send(p),
      black: () => link.black(),
    },
    sources,
    () => {},
  )
  const ack = (p = wire.at(-1)) =>
    link.ack({ session: p.session, rev: p.rev, state: p.scene ? 'drawn' : 'black' })
  link.start(size)
  return {
    link,
    wire,
    director,
    ack,
    update: (redact = false) => update({ id: part.id, redact }),
    revoke() {
      permitted = false
      update({ id: part.id, revoke: true })
    },
  }
}
const tick = () => new Promise((r) => setImmediate(r))
test('P01 P02 P03 P08 black before show, projection strips IDs and extra fields, waits for captured frame', async () => {
  const { director: d, wire, ack } = setup()
  assert.equal(d.publish(draft), false)
  await ack()
  await compose(draft, { resolve: () => ({ ...field, diagnostics: 'secret' }) }, size, true)
  assert.equal(wire.length, 1)
  d.publish(draft)
  await tick()
  assert.ok(!JSON.stringify(wire).includes('secret'))
  assert.equal(d.confirmed, null)
  assert.equal(d.status, 'sending')
  await ack()
  assert.equal(d.confirmed.image, 'screen')
  assert.equal(sceneValid({ ...wire.at(-1).scene, id: 'bad' }), false)
})
test('P09 P10 revoked asynchronous result and old messages cannot reappear', async () => {
  let finish
  const {
    director: d,
    wire,
    ack,
    revoke,
  } = setup(
    () =>
      new Promise((r) => {
        finish = r
      }),
  )
  await ack()
  d.publish(draft)
  revoke()
  finish(field)
  await tick()
  assert.equal(wire.length, 2)
  assert.equal(wire.at(-1).scene, null)
  assert.ok(!newer(wire[0], wire[1]))
  await ack()
  assert.equal(d.status, 'revoked')
})
test('P10 P11 superseded screen copy and duplicate ACK ignored after emergency', async () => {
  let finish
  const {
    director: d,
    link,
    wire,
    ack,
  } = setup(undefined, (_, a) => (a.rev ? new Promise((r) => (finish = r)) : 'black'))
  await ack()
  d.publish(draft)
  await tick()
  const old = wire.at(-1)
  const queued = ack()
  assert.equal(await ack(), false)
  for (let i = 0; i < 50; i++) d.curtain()
  finish('obsolete')
  assert.equal(await queued, false)
  await ack()
  assert.equal(d.status, 'hidden')
  assert.equal(d.confirmed, null)
  assert.equal(await ack(old), false)
  assert.equal(link.send(old), false)
  assert.equal(newer(old, wire.at(-1)), false)
})
test('P09 freeze cannot preserve revoked projection', async () => {
  const { director: d, ack, revoke } = setup()
  await ack()
  d.publish(draft)
  await tick()
  await ack()
  d.toggleFreeze()
  assert.equal(d.frozen, true)
  revoke()
  await ack()
  assert.equal(d.status, 'revoked')
  assert.equal(d.confirmed, null)
})
test('P04 failed capture cannot confirm an image', async () => {
  const { director: d, ack } = setup(undefined, (_, a) => (a.rev ? null : 'black'))
  await ack()
  d.publish(draft)
  await tick()
  await ack()
  assert.equal(d.status, 'error')
  assert.equal(d.confirmed, null)
})
test('P12 prefer an extended display, allow negative origins, overlaps and manual placement', () => {
  const first = { id: 1, bounds: { x: 0, y: 0, ...size } },
    mirror = { ...first, id: 2 },
    other = { id: 3, bounds: { x: -1195, y: 0, ...size } }
  const list = [first, mirror, other]
  assert.deepEqual(
    displaysFor(list, 1).map((x) => x.id),
    ['3', 'test', '1', '2'],
  )
  assert.ok(displaysFor(list, 1).find((d) => d.id === '2').shared)
  assert.equal(displaysFor(list, 3)[0].id, '1')
  assert.equal(displaysFor([other], 3)[0].id, 'test')
  assert.deepEqual(windowBounds(other.bounds), { x: -1075, y: 70, width: 960, height: 560 })
})

test('P04 P09 a slow ACK warns without ending the session, invalid renderer still fails closed', async () => {
  const events = []
  const link = new OutputLink({
    deliver() {},
    notify: (e) => events.push(e),
    capture: () => 'ack',
    timeout: 10,
    disconnect: (reason) => {
      link.stop()
      events.push({ kind: reason })
    },
  })
  link.start(size)
  await link.ack({ session: link.session, rev: 0, state: 'black' })
  const scene = await compose(draft, { resolve: () => field }, size)
  assert.equal(link.send({ session: link.session, rev: 1, scene }), true)
  await new Promise((resolve) => setTimeout(resolve, 35))
  assert.equal(events.at(-1).kind, 'delayed')
  assert.equal(link.size, size)
  assert.equal(await link.ack({ session: link.session, rev: 1, state: 'drawn' }), true)
  link.black()
  assert.equal(await link.ack({ session: link.session, rev: 0, state: 'drawn' }), false)
  assert.equal(events.at(-1).kind, 'error')
  assert.equal(link.size, null)
})
test('P08 malformed messages cannot bring file URLs or hidden layer metadata across the boundary', () => {
  for (const extra of [
    { type: 'image', value: 'file:///private' },
    { type: 'image', value: 'https://example.com/' },
    { label: 'secret' },
    { x: NaN },
    { value: 'x'.repeat(4001) },
  ]) {
    const layer = { ...field, x: 0, y: 0, scale: 100, ...extra }
    assert.equal(sceneValid({ background: '#000000', layers: [layer] }), false)
  }
})

test('Visible edits coalesce, restrictive edits clear a pending image without dropping camera or session', async () => {
  let value = 'start',
    finish
  const {
    director: d,
    wire,
    ack,
    update,
  } = setup(() =>
    value === 'slow'
      ? new Promise((r) => {
          finish = r
        })
      : { ...field, value },
  )
  const camera = { x: 2, y: 3, zoom: 1.4 }
  await ack()
  const session = d.session
  d.publish({ ...draft, layers: [{ ...part, mode: 'free', camera }] })
  await tick()
  await ack()
  value = 'slow'
  update()
  for (let i = 0; i < 40; i++) {
    value = 'next' + i
    update()
  }
  finish({ ...field, value: 'obsolete' })
  await tick()
  assert.equal(wire.length, 3)
  const dropped = wire.at(-1)
  assert.equal(dropped.scene.layers[0].value, 'next39')
  update(true)
  assert.equal(wire.at(-1).scene, null)
  assert.equal(await ack(dropped), false)
  assert.equal(d.confirmed, null)
  value = 'safe'
  update(true)
  await ack()
  await tick()
  assert.equal(wire.at(-1).scene.layers[0].value, 'safe')
  await ack()
  assert.deepEqual(d.active.layers[0].camera, camera)
  assert.equal(d.session, session)
  assert.equal(d.status, 'live')
  d.toggleFreeze()
  update(true)
  await ack()
  assert.equal(d.status, 'frozen')
  assert.equal(d.confirmed, null)
  d.toggleFreeze()
  await tick()
  update(true)
  const blank = wire.at(-1)
  d.curtain()
  assert.equal(await ack(blank), false)
  await ack()
  assert.equal(d.status, 'hidden')
  assert.equal(d.active, null)
})

test('P12 resize requests a fresh projection without resetting the active session', async () => {
  const { director: d, link, ack, wire } = setup()
  await ack()
  d.publish(draft)
  await tick()
  const session = d.session
  link.resize({ width: 900, height: 500 })
  link.resize({ width: 900, height: 600 })
  await ack()
  await tick()
  await ack()
  assert.equal(d.session, session)
  assert.deepEqual(d.size, { width: 900, height: 600 })
  assert.equal(d.confirmed.rev, 2)
  assert.equal(wire.filter((p) => !p.scene).length, 1)
})
