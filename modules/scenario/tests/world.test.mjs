import test from 'node:test'
import assert from 'node:assert/strict'
import { EditorState, TextSelection } from '@tiptap/pm/state'
import { Store, empty, node, identity, byKey, nameOf } from '../../../.deps/cards/core.mjs'
import { scenarioWorld, validateCanvases } from '../src/world.mjs'
import {
  schema,
  insertReference,
  mention,
  piece,
  rearrange,
  matches,
  checkDocument,
} from '../src/document.mjs'

const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
function setup({ permit, ...options } = {}) {
  const source = empty()
  source.categories.none = { id: 'none', group: 'Мир', name: 'Без категории' }
  const existing = node('Лира', 'none')
  source.nodes[existing.id] = existing
  const store = new Store(source, { permit })
  const world = scenarioWorld(store, options)
  const canvas = world.create('Тракт', {
    type: 'doc',
    content: [piece('text', [para('Мара ждёт.')]), piece('note', [para('Секрет')])],
  })
  const edit = world.edit(canvas)
  const state = () => {
    const doc = schema.nodeFromJSON(edit.doc)
    return EditorState.create({ doc, selection: TextSelection.create(doc, 2, 6) })
  }
  function link(created = edit.newNode('Мара')) {
    const tr = insertReference(state(), mention('node', created.id))
    edit.apply(tr.doc.toJSON(), { created, command: 'scenario.createLinked' })
    return created.id
  }
  return { store, world, canvas, edit, state, link, existing }
}
test('S02 one commit for selected text + object, reverse index, undo and redo', () => {
  const { store, world, edit, canvas, link } = setup()
  const events = []
  const off = world.subscribe((e) => events.push([e, world.read(canvas)]))
  const original = edit.doc
  const id = link()
  assert.equal(events.length, 1)
  assert.equal(events[0][1].content[0].content[0].content[0].attrs.target, id)
  assert.deepEqual(new Set(events[0][0].ids), new Set([canvas, id]))
  assert.deepEqual([...store.reverse.get(id)], [canvas])
  assert.equal(nameOf(store.resolve(id)), 'Мара')
  edit.travel()
  assert.equal(store.resolve(id), undefined)
  assert.deepEqual(edit.doc, original)
  edit.travel(true)
  assert.ok(store.reverse.has(id))
  edit.travel()
  assert.ok(!store.resolve(id))
  off()
  assert.equal(events.length, 4)
})
test('S02 rejection at second write leaves no orphan, no notification or undo', () => {
  const { world, store, edit, link } = setup({
    permit: (cmd, c) => !(cmd === 'scenario.createLinked' && c.before),
  })
  const start = store.snapshot()
  let count = 0
  world.subscribe(() => count++)
  assert.throws(() => link(), /Нет доступа/)
  assert.equal(count, 0)
  assert.equal(edit.canUndo, false)
  assert.deepEqual(store.snapshot(), start)
})
test('S03–S07 labels, target, link removal, read policy and independent facts', () => {
  const { world, store, canvas, edit, state, existing } = setup()
  const linked = insertReference(
    state(),
    mention('node', existing.id, 'Страж', 'wide'),
  ).doc.toJSON()
  edit.apply(linked)
  const a = linked.content[0].content[0].content[0].attrs
  const id = a.target
  const withRef = store.resolve(canvas)
  store.transact('cards.save', (tx) => {
    byKey(identity(tx.edit('nodes', id)), 'name').value = 'Мельник'
  })
  assert.equal(world.resolve(a).name, 'Мельник')
  assert.equal(a.label, 'Страж')
  assert.equal(store.resolve(canvas), withRef)
  assert.ok(!scenarioWorld(store, { canRead: (n) => n.id !== id }).resolve(a))
  const snapshot = structuredClone(store.resolve(id))
  edit.travel()
  assert.deepEqual(store.resolve(id), snapshot)
  assert.equal(store.reverse.get(id), undefined)
  edit.travel(true)
  store.transact('delete', (tx) => tx.remove('nodes', id))
  assert.equal(world.resolve(a), undefined)
  edit.travel()
  assert.throws(() => edit.travel(true), /Цель недоступна/)
})
test('S13 undo preserves later edit of linked node and unrelated content', () => {
  const { world, edit, canvas, link, store } = setup()
  const id = link()
  world.update(id, { summary: 'Маяк открыт' })
  const second = world.edit(canvas),
    changed = structuredClone(second.doc)
  changed.content[1].content = [para('Другой док')]
  second.apply(changed)
  assert.ok(edit.travel().kept)
  assert.equal(edit.doc.content[1].content[0].content[0].text, 'Другой док')
  assert.equal(world.resolve({ kind: 'node', target: id }).summary, 'Маяк открыт')
  assert.ok(!store.reverse.has(id))
  edit.travel(true)
  assert.ok(store.reverse.has(id))
  const next = structuredClone(second.sync())
  next.content[0].content.push(para('Новая правка'))
  second.apply(next)
  assert.throws(() => edit.travel(), /изменился/)
  assert.ok(edit.canUndo)
  assert.deepEqual(next, world.read(canvas))
})
test('S13 new target used elsewhere remains after undo', () => {
  const { store, world, edit, link } = setup()
  const id = link()
  const other = world.create('Позже', edit.doc)
  assert.ok(edit.travel().kept)
  assert.deepEqual([...store.reverse.get(id)], [other])
  assert.ok(store.resolve(id))
})
test('S08 S09 resources, prepared scene and reload bind by ID and do not mutate on open', () => {
  const opened = []
  const resources = { list: () => [], resolve: (kind, id) => ({ name: 'Вид', id, kind }) }
  const { store, world, canvas, edit } = setup({ resources, navigate: (a) => opened.push(a) })
  const scene = world.create('Ещё одно')
  const doc = structuredClone(edit.doc)
  const refs = [mention('map', 'dock'), mention('media', 'rock'), mention('scene', scene)]
  doc.content[0].content[0].content.push(...refs)
  edit.apply(doc)
  const before = store.snapshot()
  for (const r of refs) world.open(r.attrs)
  assert.deepEqual(
    opened.map((x) => x.id),
    ['dock', 'rock', scene],
  )
  assert.deepEqual(store.snapshot(), before)
  const restored = new Store(JSON.parse(JSON.stringify(before)))
  validateCanvases(restored)
  assert.deepEqual(scenarioWorld(restored).read(canvas), doc)
  assert.deepEqual([...restored.reverse.get(scene)], [canvas])
})
test('S14 explicit per-piece allowlist, no hidden text, targets, alias or metadata', () => {
  let allowed = true
  const { world, store, canvas, edit, existing } = setup({ canProject: () => allowed })
  const doc = structuredClone(edit.doc)
  doc.content[0].attrs.shared = true
  doc.content[0].content[0].content.push(mention('node', existing.id, 'тайное имя'))
  edit.apply(doc)
  assert.deepEqual(world.project(canvas), { text: 'Мара ждёт.' })
  assert.deepEqual(scenarioWorld(store).project(canvas), { text: '' })
  allowed = false
  assert.deepEqual(world.project(canvas), { text: '' })
  assert.ok(!JSON.stringify(store.snapshot().definitions).includes('Секрет'))
})
test('S01 order, groups, stable id, search over marks, unsafe and duplicate structures', () => {
  const { edit, state } = setup()
  const id = edit.doc.content[0].attrs.id
  const tr = rearrange(state(), id, 'down')
  edit.apply(tr.doc.toJSON())
  assert.equal(edit.doc.content[1].attrs.id, id)
  const long = structuredClone(edit.doc)
  long.content[1].content = Array.from({ length: 500 }, () => para('Замок ' + 'x'.repeat(200)))
  edit.apply(long)
  assert.equal(matches(state().doc, 'ЗАМОК').length, 500)
  const bad = structuredClone(long)
  bad.content[0].attrs.id = id
  assert.throws(() => checkDocument(bad))
  bad.content.shift()
  bad.content[0].content[0].content[0].marks = [
    { type: 'link', attrs: { href: 'javascript:bad()' } },
  ]
  assert.throws(() => checkDocument(bad))
})
test('S02 S06 S14 current permission is checked on every mutation, read and projection', () => {
  let read = true,
    write = true
  const { world, store, edit, canvas, link, existing } = setup({
    canRead: (n) => read,
    canWrite: () => write,
    canProject: () => true,
  })
  const saved = store.snapshot()
  write = false
  assert.throws(() => link(), /права/)
  assert.throws(() => world.update(existing.id, { summary: 'Изменение' }), /права/)
  assert.equal(world.mayEdit(canvas), false)
  read = false
  assert.deepEqual(world.list(), [])
  assert.throws(() => world.project(canvas), /недоступна/)
  assert.equal(edit.canUndo, false)
  assert.deepEqual(store.snapshot(), saved)
})
test('S01 S04 grouping preserves link IDs and independent world references', async () => {
  const { field, reference, block } = await import('../../../.deps/cards/core.mjs')
  const { edit, existing, canvas, world, store, state } = setup()
  const owner = node('Крепость', 'none', [
    block('Охрана', [field('Командир', 'node', reference(existing))]),
  ])
  store.transact('world.fact', (tx) => tx.put('nodes', owner))
  const doc = structuredClone(edit.doc)
  const ref = mention('node', existing.id)
  doc.content[0].attrs.group = 'А'
  doc.content[1].attrs.group = 'А'
  doc.content[0].content[0].content.push(ref)
  doc.content.push(piece('event'))
  edit.apply(doc)
  edit.apply(rearrange(state(), doc.content[0].attrs.id, 'groupDown').doc.toJSON())
  const reordered = structuredClone(world.read(canvas))
  assert.equal(reordered.content[1].content[0].content[1].attrs.id, ref.attrs.id)
  reordered.content[1].content[0].content.pop()
  edit.apply(reordered, { command: 'scenario.unlink' })
  assert.deepEqual([...store.reverse.get(existing.id)], [owner.id])
  assert.ok(store.resolve(existing.id))
})
