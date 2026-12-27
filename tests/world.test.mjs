import test from 'node:test'
import assert from 'node:assert/strict'
import * as W from '../core.mjs'

// A minimal token consumer. Only IDs cross editor lifetimes, never a second HP value.
const token = (store, id, block) => ({
  move: (address) => store.dispatch('world.place', { id, address }, { origin: 'map' }),
  hit: (amount) => store.dispatch('health', { id, block, delta: -amount }, { origin: 'map' }),
  hp: () => W.readValue(store, { id, block, key: 'hp' }),
})
test('world → token ↔ editor → close → reload, without DOM', () => {
  const s = new W.Store(W.empty())
  const n = W.node(),
    r = W.resource('Прочность', 'physical', {}, 10, true)
  W.add(n, r)
  const id = n.id
  const t = token(s, id, r.id)
  const seen = []
  const close = s.subscribe(id, (event) => seen.push([event.intent, t.hp().value]))
  s.dispatch('node.create', { node: n }, { origin: 'map' })
  const current = () => s.get('nodes', id)
  assert(!('category' in current()))
  assert.equal(W.byKey(W.identity(current()), 'name').value, '')
  assert(W.nameOf(current()).includes(id.slice(0, 8)))
  assert.equal(W.reference(current()).fallback, '')
  const views = structuredClone(current().views)
  const pos = { zone: 'port', x: 15, y: -3.5 }
  t.move(pos)
  assert.throws(() => t.hit(3))
  s.dispatch('mechanic.bind', { defId: r.defId, enabled: true })
  t.hit(3)
  s.dispatch('resource', { id, block: r.id, action: 'increase', amount: 1 }, { origin: 'cards' })
  assert.deepEqual(seen.slice(-2), [
    ['damage', 7],
    ['increase', 8],
  ])
  close()
  const count = seen.length
  t.hit(2)
  assert.equal(seen.length, count)
  s.undo()
  assert.equal(t.hp().value, 8)
  s.redo()
  assert.equal(t.hp().value, 6)
  const def = s.get('definitions', r.defId)
  const next = structuredClone(def.schema)
  next.label = 'Обшивка'
  W.add(next, W.field('Материал'))
  W.reviseDefinition(s, def, next)
  assert.equal(t.hp().value, 6)
  assert.throws(() => W.reviseDefinition(s, def, next))
  assert.deepEqual(current().views, views)
  const snap = s.snapshot()
  assert.throws(() =>
    s.transact('invalid', (tx) => {
      const draft = tx.edit('nodes', id)
      W.add(draft, W.block('Скрытый', [W.field('Слух')]))
      W.byKey(draft.blocks[2], 'hp').value = -1
    }),
  )
  assert.deepEqual(s.snapshot(), snap)
  const reopened = new W.Store(JSON.parse(JSON.stringify(snap)))
  assert.deepEqual(W.addressOf(reopened.get('nodes', id)), pos)
  assert.equal(token(reopened, id, r.id).hp().value, 6)
  assert.equal(reopened.get('definitions', r.defId).version, 2)
})

test('hull, mast and rudder have distinct stable shared inputs', () => {
  const s = new W.Store(W.empty()),
    n = W.node('Судно')
  const hull = W.resource('Корпус', 'physical', {}, 10, true)
  const mast = W.resourceInstance(hull, 1, 'Мачта')
  const rudder = W.resourceInstance(hull, 2, 'Руль')
  for (const b of [hull, mast, rudder]) W.add(n, b)
  assert.throws(() => W.add(n, W.fork(mast)))
  const sheet = W.sheet('Три части', n, n.views[0])
  const other = W.fork(n)
  const clone = other.blocks.find((b) => b.resourceSlot === 1)
  other.blocks.reverse()
  W.applySheet(sheet, other)
  W.applySheet(sheet, n)
  s.transact('setup', (tx) => {
    tx.put('nodes', n)
    tx.put('nodes', other)
    tx.put('templates', sheet)
  })
  const id = n.id
  const read = () => s.get('nodes', other.id)
  const inputs = () => read().views.at(-1).root.children
  assert.equal(inputs().at(-2).target, clone.id)
  s.transact('remove', (tx) => W.remove(tx.edit('nodes', other.id), clone))
  assert.deepEqual(inputs().at(-2).missing, { key: hull.defId, index: 1 })
  const prior = structuredClone(read().blocks)
  s.transact('edit', (tx) => tx.edit('nodes', id).views.at(-1).root.children.reverse(), {
    lane: 'layout',
  })
  assert.deepEqual(read().blocks, prior)
  assert.equal(inputs()[1].missing.index, 1)
  const restored = W.fork(mast)
  s.transact('restore', (tx) => W.add(tx.edit('nodes', other.id), restored))
  assert.equal(inputs()[1].target, restored.id)
  s.dispatch('resource', { id, block: rudder.id, action: 'decrease', amount: 4 })
  const parts = s.get('nodes', id).blocks.filter(W.isResource)
  assert.deepEqual(
    parts.map((b) => W.byKey(b, 'hp').value),
    [10, 10, 6],
  )
  const def = s.get('definitions', hull.defId)
  const revised = structuredClone(def.schema)
  revised.label = 'Нос'
  W.reviseDefinition(s, def, revised)
  assert.deepEqual(
    s
      .get('nodes', id)
      .blocks.filter(W.isResource)
      .map((b) => b.label),
    ['Нос', 'Мачта', 'Руль'],
  )
  assert.equal(W.check(s.snapshot()).nodes[id].id, id)
})

test('only granted primitives, reference labels and pictures reach the receiver, stale frames fail', () => {
  const s = new W.Store(W.empty()),
    a = W.node('PRIVATE'),
    b = W.node('TARGET')
  const ref = W.reference(b, { label: 'HIDDEN' })
  const p = W.block('PRIVATE', [
    W.field('HIDDEN', 'rich', ['Привет ', ref], 'intro'),
    W.field('PRIVATE', 'number', 0, 'score'),
    W.field('PRIVATE', 'text', 'SECRET', 'secret'),
  ])
  const image = 'data:image/png;base64,AAAA'
  const clean = 'data:image/png;base64,BBBB'
  const pic = { id: W.uid(), name: 'PRIVATE', description: 'SECRET', image, x: 0, y: 0, tags: [] }
  const photos = { ...W.block('SECRET', [], 'images'), images: [pic] }
  W.add(a, p)
  W.add(a, photos)
  s.transact('add', (tx) => {
    tx.put('nodes', a)
    tx.put('nodes', b)
  })
  let current
  const receive = W.publicReceiver((frame) => (current = frame))
  const messages = []
  const pixels = new WeakMap()
  const source = W.publicSource(
    s,
    (payload) => {
      assert.doesNotMatch(
        JSON.stringify(payload),
        /PRIVATE|TARGET|HIDDEN|SECRET|projectId|transactionId|diagnostic/,
      )
      assert(!JSON.stringify(payload).includes(a.id))
      messages.push(payload)
      receive(payload)
    },
    pixels,
  )
  const grant = {
    id: a.id,
    allowed: true,
    fields: [
      { block: p.id, key: 'intro' },
      { block: p.id, key: 'score' },
    ],
  }
  source.publish({ id: a.id })
  assert.equal(current, null)
  source.publish(grant)
  assert.deepEqual(current, {
    label: 'Неизвестный объект',
    fields: [
      { label: '', value: 'Привет ' },
      { label: '', value: 0 },
    ],
    images: [],
  })
  grant.links = [{ id: ref.id, target: b.id, label: 'Друг' }]
  grant.images = [{ block: photos.id, picture: pic.id }]
  source.publish(grant)
  assert.equal(current.fields[0].value, 'Привет Друг')
  assert.deepEqual(current.images, [])
  pixels.set(s.get('nodes', a.id).blocks.find((x) => x.id === photos.id).images[0], clean)
  source.publish(grant)
  assert.deepEqual(current.images, [clean])
  const old = messages.at(-1)
  s.transact('hide', (tx) => (tx.edit('nodes', b.id).secret = true))
  assert.equal(current, null)
  assert(!receive(old))
  s.undo()
  assert.equal(current, null)
  source.publish(grant)
  source.revoke()
  assert.equal(current, null)
  source.dispose()
  source.publish(grant)
  assert.equal(current, null)
})

test('legacy classification and pinned query migrate even with a tags block, templates and colliding names', () => {
  const old = new W.Store(W.seed()).snapshot()
  old.cards = 1
  delete old.relations
  const id = old.start[0]
  const template = Object.values(old.templates).find((t) => t.kind === 'node')
  old.nodes[id].category = template.schema.category = 'place'
  const before = [...W.directTags(old.nodes[id])]
  const tag = old.categories.place.tagId
  for (const c of Object.values(old.categories)) delete c.tagId
  old.tags.places = W.tagNode('Локации', [], 'places')
  const s = new W.Store(old)
  assert.equal(old.nodes[id].category, 'place')
  assert.deepEqual(W.directTags(s.get('nodes', id)), [...before, tag])
  assert.equal(W.query(W.nodes(s), 'Мирон', 'place')[0].id, id)
  const created = W.instantiate(s.get('templates', template.id))
  assert(!('category' in created))
  assert(W.directTags(created).includes(tag))
  assert.deepEqual(new W.Store(s.snapshot()).snapshot(), s.snapshot())
})

test('denied change rolls back definitions, published projections, relations and notifications', () => {
  const s = new W.Store(W.seed(), { permit: (_, c) => c.table !== 'templates' })
  const [a, b] = s.values('nodes')
  const before = s.snapshot()
  let hits = 0
  s.subscribe(null, () => hits++)
  assert.throws(
    () =>
      s.transact('edit', (tx) => {
        const n = tx.edit('nodes', a.id)
        n.views[1].theme = 'light'
        W.add(n, W.block('Новая заметка'))
        tx.put('relations', { id: 'r', from: a.id, to: b.id, directed: true, meaning: 'долг' })
      }),
    /доступа/,
  )
  assert.deepEqual(s.snapshot(), before)
  assert.equal(hits, 0)
  assert.equal(W.relationsOf(s, a.id).length, 0)
  s.dispatch('relation.create', { id: 'r', from: a.id, to: b.id, directed: true, meaning: 'долг' })
  assert.throws(() => s.transact('delete', (tx) => tx.remove('nodes', b.id)))
  s.dispatch('relation.remove', { id: 'r' })
  assert(s.forward.get(a.id).has(b.id))
})

test('local number, unknown, absent, collection address, promotion and migration impact', () => {
  const s = new W.Store(W.empty()),
    n = W.node()
  const simple = W.block('Свет', [W.field('Свет', 'number', 0, 'light')])
  const list = W.collection('Вещи', [W.field('Цена', 'number', 5, 'gold')])
  const row = W.recordAction(list, 'add')
  W.add(n, simple)
  W.add(n, list)
  s.dispatch('node.create', { node: n })
  const q = { id: n.id, block: simple.id, key: 'light' }
  assert.equal(W.readValue(s, q).value, 0)
  assert.equal(W.readValue(s, q, () => false).status, 'unavailable')
  assert.equal(W.readValue(s, { ...q, key: 'other' }).status, 'absent')
  assert.equal(W.readValue(s, { id: n.id, block: list.id, key: 'gold', record: row.id }).value, 5)
  s.dispatch('field', { ...q, field: simple.fields[0].id, unknown: true })
  assert.equal(W.readValue(s, q).status, 'unknown')
  const def = s.get('definitions', simple.defId)
  assert.throws(() => s.dispatch('mechanic.bind', { defId: def.id, enabled: true }))
  const changed = structuredClone(def.schema)
  changed.fields[0].key = 'new'
  assert.deepEqual(W.revisionImpact(s, def, changed).breaking, ['light'])
  assert.throws(() => W.reviseDefinition(s, def, changed), /миграция/)
  const next = W.node()
  W.add(next, W.fork(def.schema))
  s.dispatch('node.create', { node: next })
  assert.equal(W.definitionUsers(s, def.id).length, 2)
})

test('Map address is a single identity extension. Stale moves, cycles and dangling owners fail', () => {
  const s = new W.Store(W.seed())
  const [a, b] = s.values('nodes')
  const move = (id, address, expected) => s.dispatch('world.place', { id, address, expected })
  const start = { zone: 'island', x: 2, y: 4 }
  move(a.id, start, null)
  move(b.id, { owner: a.id, kind: 'equipment' })
  assert.throws(() => move(a.id, { owner: b.id, kind: 'container' }), /цикл/i)
  assert.throws(() => move(a.id, { zone: 'other', x: 1, y: 1 }, null))
  assert.throws(() => move(a.id, { zone: 'other', x: NaN, y: 1 }))
  assert.throws(() => s.transact('remove', (tx) => tx.remove('nodes', a.id)))
  const n = s.get('nodes', a.id)
  assert.deepEqual(W.identity(n).location, start)
  assert.equal(W.addressOf(W.fork(n)), null)
  assert.equal(W.readValue(s, W.valueAddress(n, 'health/hp')).value, 18)
  move(a.id, null, start)
  s.undo()
  assert.deepEqual(W.addressOf(s.get('nodes', a.id)), start)
})

test('definition-bound damage consumes a reserve, reject is atomic, correction is a separate intent', () => {
  const s = new W.Store(W.empty()),
    n = W.node()
  const b = W.resource('Корпус', 'physical', { bound: 'reject' }, 10, true)
  W.byKey(b, 'temp').value = 2
  W.add(n, b)
  const id = n.id,
    block = b.id
  s.dispatch('node.create', { node: n })
  s.dispatch('mechanic.bind', { defId: b.defId, enabled: true })
  const read = (key) => W.readValue(s, { id, block, key }).value
  s.dispatch('health', { id, block, delta: -5 })
  assert.deepEqual([read('hp'), read('temp')], [7, 0])
  const earlier = s.snapshot()
  assert.throws(() => s.dispatch('health', { id, block, delta: -8 }))
  assert.deepEqual(s.snapshot(), earlier)
  s.dispatch('resource', { id, block, action: 'set', amount: 9 })
  assert.deepEqual(
    W.objectHistory(s.journal, id)
      .slice(0, 2)
      .map((e) => e.intent),
    ['correction', 'damage'],
  )
  s.undo()
  assert.equal(read('hp'), 7)
  s.redo()
  assert.equal(read('hp'), 9)
  s.dispatch('mechanic.bind', { defId: b.defId, enabled: false })
  assert.throws(() => s.dispatch('health', { id, block, delta: -1 }))
  assert.throws(() =>
    new W.Store(W.empty(), { permit: async () => true }).dispatch('node.create', { node: n }),
  )
})

test('portable context is scoped, invalid settings and journals fail before a project switch', async () => {
  const s = new W.Store(W.empty()),
    cache = W.workbench(s.projectId)
  const n = W.node()
  s.dispatch('node.create', { node: n })
  const key = 'nexus-' + s.projectId + '-left'
  cache.setItem(key, JSON.stringify({ projectId: s.projectId }))
  const saved = JSON.parse(JSON.stringify(W.projectFile(s, cache)))
  assert.equal(new W.Store(saved).journal.length, 1)
  assert.equal(W.workbench(s.projectId, saved.cardsContext).getItem(key), cache.getItem(key))
  assert.throws(() => W.workbench('foreign', saved.cardsContext))
  for (const [suffix, raw] of [
    ['-draft', '{}'],
    ['-pending', '[[]]'],
  ])
    assert.throws(() =>
      W.workbench(s.projectId, { ...saved.cardsContext, entries: [[key + suffix, raw]] }),
    )
  assert.throws(
    () => new W.Store({ ...saved, journal: [{ commandType: 'edit', targetIds: [null] }] }),
  )
  const prior = W.workbench(s.projectId)
  const fake = (key, value) => ({ length: 1, key: () => key, getItem: () => JSON.stringify(value) })
  const draft = new W.Draft(s.get('nodes', n.id))
  W.byKey(W.identity(draft.state.node), 'name').value = 'Отложено'
  prior.migrate(fake(key, { projectId: s.projectId }), fake(key, draft.serialize()))
  assert.deepEqual(JSON.parse(prior.getItem(key)), { projectId: s.projectId })
  assert.equal(W.nameOf(JSON.parse(prior.getItem(key + '-draft')).state.node), 'Отложено')
})

test('node links keep missing, unknown, hidden and label contracts distinct', () => {
  const s = new W.Store(W.empty()),
    n = W.node(),
    target = W.node('Тайна')
  const link = W.block('Контакт', [W.field('Кто', 'node', W.reference(target), 'target')])
  W.add(n, link)
  s.dispatch('node.create', { node: n })
  const addr = { id: n.id, block: link.id, key: 'target' }
  assert.equal(W.readValue(s, addr).status, 'missing')
  s.dispatch('node.create', { node: target })
  assert.equal(W.readValue(s, addr, (x) => x.id !== target.id).status, 'unavailable')
  assert.equal(W.readValue(s, addr).value.target, target.id)
  assert.equal(W.designation(target, { audience: 'local', label: 'Сосед' }), 'Сосед')
  assert.equal(W.designation(target, { audience: 'public' }), 'Неизвестный объект')
  assert.equal(W.nameOf(target), 'Тайна')
})

test('26.6 tag cartridges import without the obsolete system marker, preserving the file', () => {
  const s = new W.Store(W.seed())
  const file = W.cartridge(s, s.values('packs')[0].id)
  for (const tag of file.tags) tag.category = 'system'
  const dest = new W.Store(W.empty())
  W.importCartridge(dest, file)
  assert.equal(file.tags[0].category, 'system')
  assert.equal(dest.values('tags').length, file.tags.length)
  assert(!dest.values('tags').some((t) => 'category' in t))
  assert.deepEqual(W.importCartridge(dest, file).conflicts, [])
})
test('only Map placeholders are neutral, an ordinary legacy category with the same name survives', () => {
  const data = W.empty()
  data.categories.none = { id: 'none', name: 'Без категории', group: 'Мир' }
  const n = W.node('', 'none')
  data.nodes[n.id] = n
  const regular = new W.Store(data)
  assert.equal(W.directTags(regular.get('nodes', n.id)).length, 1)
  const root = W.node('Рабочее пространство карт', 'none')
  root.id = 'gms-map-project'
  root.secret = true
  root.workspace = { maps: {} }
  data.nodes[root.id] = root
  const map = new W.Store(data)
  map.dispatch('node.create', { node: W.node('', 'none') })
  assert.equal(map.values('tags').length, 0)
  assert(map.values('nodes').every((n) => !('category' in n) && !W.directTags(n).length))
})
