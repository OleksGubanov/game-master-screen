import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Store, empty } from '../.deps/cards/core.mjs'
import { DockCore } from '../.deps/dock/dist/core/index.js'
import { scenarioWorld, initialContext } from '../modules/scenario/src/index.mjs'
import { currentPage } from '../modules/scenario/src/context.mjs'
import { restore, snapshot, layout, writer } from '../modules/scenario/demo/project.mjs'

function project() {
  const data = empty()
  data.categories.none = { id: 'none', name: 'Данные', group: 'Мир' }
  const store = new Store(data)
  const id = scenarioWorld(store).create('Скалы')
  const core = new DockCore(layout())
  const contexts = { main: initialContext(id) }
  currentPage(contexts.main).draft = 'набросок'
  return { store, core, contexts }
}
test('S10 S11 S15 pinned DockCore package with nested split, resize, close, history and portable contexts', () => {
  const p = project()
  const pins = JSON.parse(readFileSync('contracts/pins.json'))
  for (const [key, pin] of Object.entries(pins)) {
    const pkg = JSON.parse(readFileSync('.deps/' + key + '/package.json'))
    assert.equal(pkg.version, pin.version)
  }
  const run = (command) => assert.equal(p.core.execute(command).ok, true)
  run({ type: 'split', id: 'main', newId: 'b', side: 'right', content: 'gms.scenario' })
  run({ type: 'resize', id: 'main', side: 'right', at: 712 })
  run({ type: 'nest', id: 'b', layout: layout('c') })
  p.contexts.c = initialContext(p.contexts.main.target)
  const a = currentPage(p.contexts.c)
  a.draft = 'продолжение'
  a.zoom = 120
  a.scroll = 310
  run({ type: 'close', id: 'b', replacement: 'new' })
  run({ type: 'undo' })
  const json = JSON.stringify(snapshot(p))
  const opened = restore(JSON.parse(json))
  assert.deepEqual(snapshot(opened), JSON.parse(json))
  assert.equal(opened.core.layout.areas[1].child.areas[0].id, 'c')
  assert.notEqual(currentPage(opened.contexts.main).draft, currentPage(opened.contexts.c).draft)
})
test('S11 invalid format, geometry, references, model and context rejected on a copy', () => {
  const good = snapshot(project())
  for (const breakIt of [
    (d) => d.version++,
    (d) => (d.layout.areas[0].rect.left = 1),
    (d) => (d.contexts.main.pages[d.contexts.main.target].write.zoom = 0),
    (d) => (d.world.nodes[d.contexts.main.target].secret = false),
    (d) => (d.world.nodes[d.contexts.main.target].blocks.at(-1).scenario.version = 10),
    (d) =>
      (d.world.nodes[d.contexts.main.target].blocks.at(-1).scenario.doc.content[0].content = [
        { type: 'paragraph', content: [{ type: 'mention', attrs: { id: 'orphan' } }] },
      ]),
    (d) =>
      (d.world.nodes[d.contexts.main.target].blocks.at(-1).scenario.doc.content[0].attrs.shared =
        'false'),
    (d) => (d.world.projectId = 'constructor'),
  ]) {
    const data = structuredClone(good)
    breakIt(data)
    const before = structuredClone(data)
    assert.throws(() => restore(data))
    assert.deepEqual(data, before)
  }
})
test('S12 serialize stale writes, retry latest after failure, block invalid import', async () => {
  let doc = 'a',
    release
  const log = []
  const w = writer(
    async (data, rev) => {
      log.push([rev, data])
      if (data === 'a') await new Promise((r) => (release = r))
      if (data === 'b') throw Error('quota')
      return rev + 1
    },
    () => doc,
    5,
    () => {},
  )
  w.change()
  const first = w.flush()
  await Promise.resolve()
  doc = 'b'
  w.change()
  release()
  await assert.rejects(first, /quota/)
  assert.equal(w.dirty, true)
  doc = 'c'
  w.change()
  await Promise.all([w.flush(), w.flush()])
  assert.equal(w.dirty, false)
  await assert.rejects(w.replace({ version: 99 }))
  assert.deepEqual(log, [
    [5, 'a'],
    [6, 'b'],
    [6, 'c'],
  ])
})
