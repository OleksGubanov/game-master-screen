import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, openProject } from '../desktop/project.mjs'
import {
  table,
  portraitOf,
  usedFiles,
  timeOf,
  setTime,
  minuteOf,
  timeLabel,
  setParty,
  createEntry,
  updateEntry,
  health,
  setDetail,
  relocate,
  tableEdit,
  fight,
  saveNote,
} from '../desktop/table-state.mjs'
import {
  state,
  object,
  address,
  byKey,
  adjustResource,
  deleteObject,
  tokens,
  identity,
} from '../modules/map/src/world.mjs'
import { addMap, deleteMap, contain, locate, updateTokens } from '../modules/map/src/space.mjs'
import { pack } from '../modules/map/src/archive.mjs'

async function session() {
  const { store: s, data } = await openProject(blank())
  const a = Object.keys(state(s).maps)[0],
    b = addMap(s, 'Утёс', null, 0.625)
  const hero = createEntry(s, {
    name: 'Мастер дорог',
    detail: { kind: 'hero', secret: 'Личный свиток' },
    max: 15,
    map: a,
    point: { x: 5, y: 7 },
  })
  const npc = createEntry(s, { name: 'Друг', detail: { kind: 'npc' }, max: 20 })
  const clue = createEntry(s, { name: 'Кружка', detail: { kind: 'clue', home: a } })
  return { s, a, b, hero, npc, clue, data, snapshot: () => ({ ...data, map: pack(s) }) }
}
test('08/09 One card, private notes, HP and max across the table, map and reopen', async () => {
  const { s, hero, snapshot, a } = await session()
  const n = () => object(s, hero),
    meter = () => health(n())
  assert.equal(byKey(meter(), 'hp').value, 15)
  assert.equal(tokens(s, state(s).maps[a])[0].fields[0], '15')
  adjustResource(s, hero, meter().id, -3)
  updateEntry(s, hero, {
    name: 'Охотник',
    summary: 'Открытый текст',
    detail: { ...table(s).details[hero], goal: 'Встретиться', player: 'Яна' },
    max: 10,
  })
  assert.equal(byKey(meter(), 'hp').value, 10)
  assert.equal(byKey(meter(), 'max').value, 10)
  assert.equal(byKey(identity(n()), 'summary').value, 'Открытый текст')
  assert.equal(n().secret, true)
  s.undo('data', 'map')
  assert.equal(byKey(meter(), 'max').value, 15)
  assert.equal(byKey(meter(), 'hp').value, 12)
  s.redo('data', 'map')
  const next = await openProject(JSON.parse(JSON.stringify(snapshot())))
  assert.deepEqual(table(next.store), table(s))
  assert.equal(byKey(health(object(next.store, hero)), 'max').value, 10)
  assert.equal(table(next.store).details[hero].secret, 'Личный свиток')
})
test('03/09/11/13 Split clocks, changing membership, independent travel and ownership', async () => {
  const { s, hero, npc, clue, a, b, snapshot } = await session()
  const group = setParty(s, hero, null, 'Разведка')
  setParty(s, npc, group)
  setTime(s, group, minuteOf('23:55') + 10)
  assert.equal(timeLabel(timeOf(s, group)), '00:05')
  assert.equal(timeLabel(timeOf(s, '')), '12:00')
  setTime(s, '', -1)
  assert.equal(timeLabel(timeOf(s, '')), '23:59')
  assert.throws(() => minuteOf('24:10'))
  setParty(s, npc, '')
  assert.deepEqual(state(s).parties[group].ids, [hero])
  relocate(s, [npc], b)
  setDetail(s, clue, { source: 'Пирс', witnesses: 'Страж', found: true, condition: 'Опечатано' })
  contain(s, clue, hero)
  assert.equal(address(object(s, clue)).owner, hero)
  assert.equal(locate(s, clue).zone, state(s).maps[a].zone)
  assert.equal(address(object(s, npc)).zone, state(s).maps[b].zone)
  relocate(s, [hero], b)
  assert.equal(locate(s, clue).zone, state(s).maps[b].zone)
  assert.equal(state(s).maps[b].tokens[hero].public, false)
  s.undo('data', 'map')
  assert.equal(locate(s, clue).zone, state(s).maps[a].zone)
  updateTokens(s, a, [hero], (t) => {
    t.locked = true
  })
  assert.throws(() => relocate(s, [hero], b), /фиксацию/)
  assert.deepEqual(table((await openProject(snapshot())).store), table(s))
})
test('10 Manual initiative, sorting, tie order, incapacitation, rescue, next round, removal and undo', async () => {
  const { s, hero, npc, clue, snapshot } = await session()
  const c = () => table(s).combat
  fight(s, 'add', hero, 5)
  fight(s, 'add', npc, 12)
  assert.throws(() => fight(s, 'add', npc))
  fight(s, 'add', clue, 10)
  fight(s, 'sort')
  assert.equal(c().active, npc)
  fight(s, 'initiative', hero, 10)
  fight(s, 'reorder', hero, -1)
  fight(s, 'out', npc)
  assert.equal(c().active, hero)
  fight(s, 'next')
  assert.equal(c().active, clue)
  fight(s, 'next')
  assert.equal(c().active, hero)
  assert.equal(c().round, 2)
  fight(s, 'out', npc)
  fight(s, 'active', npc)
  fight(s, 'remove', clue)
  assert.deepEqual(table((await openProject(snapshot())).store).combat, c())
  deleteObject(s, npc)
  assert.equal(c().active, hero)
  assert.equal(table(s).details[npc], undefined)
  s.undo()
  assert.equal(c().active, npc)
  fight(s, 'end')
  assert.equal(c().order.length, 0)
  s.undo()
  assert.equal(c().order.length, 2)
})
test('01/02/12 State, draft, counters, journal, pending events and referenced files are validated', async () => {
  const { s, hero, a, data, snapshot } = await session()
  const id = saveNote(s, { body: 'Открыли зал', node: hero, map: a })
  saveNote(s, { id, body: 'Открыли зал вечером', at: 1199 })
  saveNote(s, { body: 'Договориться', at: 1200, status: 'waiting' })
  tableEdit(s, 'counter', (t) => {
    t.counters.push({ id: 'cups', name: 'Кружки', value: 3 })
    t.locations[a] = { files: ['sheet'] }
  })
  data.tableView = { tab: 'log', draft: 'продолжить' }
  await assert.rejects(openProject(snapshot()), /Нет материала/)
  data.assets.texts.sheet = 'Раздатка'
  const restored = await openProject(snapshot())
  assert.deepEqual(restored.data.tableView, data.tableView)
  assert.deepEqual(table(restored.store).journal, table(s).journal)
  assert.equal(table(restored.store).journal.length, 2)
  assert.deepEqual([...usedFiles(table(s))], ['sheet'])
  assert.equal(portraitOf({ portrait: 'one', alternate: 'two', second: true }), 'two')
  assert.throws(() =>
    tableEdit(s, 'bad', (t) => {
      t.counters[0].value = NaN
    }),
  )
  assert.equal(table(s).counters[0].value, 3)
  deleteMap(s, a)
  assert.equal(table(s).locations[a], undefined)
  s.undo()
  assert.deepEqual(table(s).locations[a].files, ['sheet'])
})
test('16 Four SpatialDock workspaces validate, fit and preserve a custom layout', async () => {
  const { layout, activities } = await import('../desktop/project.mjs')
  const d = blank()
  const c = layout(d.layout)
  c.viewport(1340, 720)
  const before = c.serialize()
  d.spaces = { original: JSON.parse(before) }
  for (const mode of Object.keys(activities)) {
    const raw = layout(null, mode).serialize()
    assert.ok(c.load(raw).ok)
    assert.equal(c.layout.width, 1340)
    assert.ok(c.layout.areas.some((a) => a.content === 'gms.table'))
    if (mode !== 'prepare') assert.ok(c.layout.areas.some((a) => a.id === 'monitor'))
    d.spaces[mode] = JSON.parse(c.serialize())
  }
  assert.ok(c.load(before).ok)
  assert.deepEqual(
    JSON.parse(c.serialize()).areas.map((a) => a.id),
    d.layout.areas.map((a) => a.id),
  )
  const opened = await openProject(d)
  assert.deepEqual(opened.data.spaces, d.spaces)
  d.spaces.game.areas[0].content = 'alien'
  await assert.rejects(openProject(d))
})
