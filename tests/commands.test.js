'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { build } = require('esbuild')

// Real session, registry and projection. Substitute only storage and the browser timer.
const bundle = build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './studio/engine/commands'
    export * from './studio/engine/session'
    export * from './studio/engine/game'
    export * from './studio/engine/diagnostics'
    export * from './studio/data/integrity'
    export {createBook} from './studio/data/demo'
    export { active } from './studio/data/model'
    export { project, compose } from './studio/engine/frame'
    export { writes } from './studio/data/io'` },
  plugins: [{
    name: 'memory-storage',
    setup(build) {
      build.onLoad({ filter: /[\\/]data[\\/]io\.ts$/ }, () => ({ contents: `
        export const writes = []
        export const unpack = f => f.read()
        export const load = async () => undefined
        export async function save(b) { writes.push(b) }` }))
    },
  }],
  banner: { js: 'const window = { setTimeout: () => 0 }; const __VERSION__ = "test"' },
  loader: { '.ogg': 'dataurl', '.webp': 'dataurl' },
  write: false, bundle: true, platform: 'node', format: 'esm',
}).then(({ outputFiles }) => 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))

let instance = 0
async function setup() {
  const engine = await import(await bundle + '#' + instance++)
  const { b } = engine.get()
  const { v } = engine.active(b)
  v.layers = [{
    id: 'fog', name: 'Арка', kind: 'fog', shortcut: 4, visible: false,
    shape: 'rect', path: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
  }]
  engine.publish(engine.project(b))
  return engine
}

const hide = { id: 'screen.hide' }
const save = { id: 'project.save' }
const undo = { id: 'history.undo' }
const key = { id: 'map.toggleVisibility', shortcut: 4 }

test('Клавиша и глаз меняют один снимок, запись и публичный кадр одинаково', async () => {
  for (const useKey of [true, false]) {
    const { get, execute, visibilityCommand, unavailable, active, writes } = await setup()
    const before = get()
    const command = useKey ? key : visibilityCommand(before.b, ['fog'])
    assert.equal(before.air.tokens.length, 0)
    assert.equal(unavailable(command), undefined)
    assert.equal(get(), before)
    assert.equal((await execute(command)).status, 'ok')
    assert.equal(active(get().b).r.visible.fog, true)
    assert.equal(get().air.tokens.length, 4)
    assert.equal(get().history, before.history)
    assert.equal(get().saving, 'Сохранение…')
    assert.equal((await execute(save)).status, 'ok')
    assert.deepEqual(writes, [get().b])
    assert.equal((await execute(undo)).status, 'ok')
    assert.equal(get().b, before.b)
    assert.equal(get().air.tokens.length, 0)
    assert.equal(get().saving, 'Сохранение…')
    assert.equal((await execute(undo)).status, 'unavailable')
    assert.equal(writes.length, 1)
  }
})

test('Скрытие из обоих окон не меняет книгу, запас, историю или музыку', async () => {
  const { update, get, execute, writes, canUndo } = await setup()
  update({ videoAudio: true, playing: ['track'], pulse: [{ x: 0, y: 0 }], reserve: get().air, modal: 'help' })
  const before = get()
  for (const source of ['player', 'master', 'player']) {
    assert.equal((await execute(hide, source)).status, 'ok')
    assert.equal(get().curtain, true)
    assert.equal(get().videoAudio, false)
    assert.deepEqual(get().pulse, [])
    for (const name of ['b', 'playing', 'history', 'air', 'reserve', 'modal', 'saving'])
      assert.equal(get()[name], before[name])
    assert.equal(canUndo(), false)
    assert.equal(writes.length, 0)
  }
})

test('Окно игроков, конфликт, удалённая цель и чужой контекст дают причину без правки', async () => {
  const { get, execute, unavailable, active, visibilityCommand, canUndo, writes } = await setup()
  const { b, air } = get()
  const target = visibilityCommand(b, ['fog'])
  assert.equal(unavailable(key), undefined)
  const { v } = active(b)
  v.layers.push({ ...v.layers[0], id: 'fog2' })
  for (const cmd of [save, undo, target]) {
    assert.equal((await execute(cmd, 'player')).status, 'unavailable')
  }
  for (const cmd of [key, { ...key, shortcut: 2 }, { ...target, run: 'old' },
    { ...target, project: 'old' }, { ...target, view: 'old' },
    { ...target, ids: ['fog', 'missing'] }, { ...target, ids: [] }]) {
    const reason = unavailable(cmd)
    assert.ok(reason)
    assert.deepEqual(await execute(cmd), { status: 'unavailable', reason })
  }
  assert.equal(get().b, b)
  assert.equal(get().air, air)
  assert.equal(canUndo(), false)
  assert.equal(writes.length, 0)
})

test('Макет обновляется без публикации, пауза и чужой вид удерживают кадр', async () => {
  const { get, execute, update, compose, scene, active, visibilityCommand } = await setup()
  const { b } = get()
  b.world.scenes[1].views[0].layers = [{ ...active(b).v.layers[0], id: 'other' }]
  update({ air: compose(b, { id: 'zone', kind: 'map' }) })
  await execute(key)
  assert.equal(get().air.cast.length, 4)
  const frame = get().air
  update({ paused: true })
  await execute(key)
  assert.equal(get().air, frame)
  update({ paused: false })
  scene(b.world.scenes[1].id)
  const other = visibilityCommand(get().b, ['other'])
  assert.equal((await execute(other)).status, 'ok')
  assert.equal(get().air, frame)
})

test('Группа с разной видимостью меняется и отменяется целиком', async () => {
  const { get, execute, active, visibilityCommand, canUndo } = await setup()
  const { b } = get()
  const points = active(b).v.points.slice(0, 2)
  points[0].visible = false
  points[1].visible = true
  const group = visibilityCommand(b, points.map(p => p.id))
  await execute(group)
  for (const p of points) assert.equal(active(get().b).r.visible[p.id], true)
  await execute(undo)
  assert.equal(get().b, b)
  assert.equal(canUndo(), false)
})

test('Ошибка записи доступна вызывающему коду и видна мастеру', async () => {
  const { execute, get, writes } = await setup()
  const error = new Error('test write failure')
  writes.push = () => { throw error }
  const result = await execute(save)
  assert.equal(result.status, 'error')
  assert.equal(result.error, error)
  assert.equal(result.reason, get().toast)
  assert.equal(get().saving, 'Ошибка записи')
})

test('Исключение исполнителя не превращается в успешный результат', async t => {
  const { execute, get, commands } = await setup()
  const error = new Error('test command failure')
  t.mock.method(commands[hide.id], 'prepare', () => () => { throw error })
  const log = t.mock.method(console, 'error', () => {})
  const result = await execute(hide)
  assert.equal(result.status, 'error')
  assert.equal(result.error, error)
  assert.equal(get().toast, result.reason)
  assert.deepEqual(log.mock.calls[0].arguments, [hide.id, error])
})

const redo = { id: 'history.redo' }
test('A · отмена и повтор сохраняют поздний черновик и камеру, новый шаг сбрасывает повтор', async () => {
  const { get, active, change, damage, execute, canRedo, canUndo, setCamera, writes } = await setup()
  const { party, v } = active(get().b)
  const hero = party[0]
  const hit = () => change(b => damage(b, hero, -1))
  hit()
  hit()
  change(b => { active(b).r.draft = 'не отправлено' }, false)
  setCamera({ x: 0.3, y: 0.5, zoom: 2 })
  await execute(undo)
  await execute(undo)
  assert.equal(canUndo(), false)
  assert.equal(active(get().b).r.hp[hero.id], undefined)
  await execute(redo)
  assert.equal(active(get().b).r.hp[hero.id], hero.hp - 1)
  assert.equal(canRedo(), true)
  hit()
  assert.equal((await execute(redo)).status, 'unavailable')
  await execute(save)
  assert.equal(active(writes.at(-1)).r.draft, 'не отправлено')
  assert.equal(writes.at(-1).desk.cameras[v.id].zoom, 2)
})

test('Один жест, предел 40, очистка обеих историй при смене партии', async () => {
  const { get, change, undo, redo, canUndo, canRedo, party } = await setup()
  const gesture = Symbol(), original = get().b.desk.reader
  for (const n of [14, 15, 16]) change(b => { b.desk.reader = n }, gesture)
  undo()
  assert.equal(get().b.desk.reader, original)
  assert.equal(canUndo(), false)
  redo()
  assert.equal(get().b.desk.reader, 16)
  for (let n = 0; n < 45; n++) change(b => { b.world.name = String(n) })
  for (let n = 0; n < 41; n++) undo()
  assert.equal(get().b.world.name, '4')
  redo()
  party()
  assert.ok(!canUndo() && !canRedo())
})

test('B · отказ любой записи оставляет старую книгу, повтор и закрытие ждут commit', async () => {
  for (const fail of [1, 2]) {
    const { get, writes, execute, createBook, finish, flush } = await setup()
    const before = get().b
    let n = 0
    writes.push = () => { if (++n === fail) throw new Error('quota') }
    const cmd = { id: 'project.import', file: { read: async () => createBook() } }
    assert.equal((await execute(cmd)).status, 'error')
    assert.equal(get().b, before)
    assert.doesNotMatch(get().toast, /Импортирована/)
    delete writes.push
    const pending = execute(cmd)
    assert.equal((await execute(cmd)).status, 'unavailable')
    const close = finish()
    const saved = flush()
    await execute(hide)
    assert.equal(get().curtain, true)
    assert.equal((await pending).status, 'ok')
    assert.equal(await close, true)
    assert.equal((await saved).status, 'ok')
    assert.deepEqual(writes, [before, get().b])
    assert.notEqual(get().b.world.id, before.world.id)
  }
})

test('Автозапись объединяет конкурентные запросы и догоняет последнюю правку', async () => {
  const { get, writes, flush, change } = await setup()
  const first = flush()
  for (let i = 0; i < 90; i++) change(b => { b.world.name = String(i) })
  assert.equal(flush(), first)
  await first
  assert.equal(writes.length, 2)
  assert.equal(writes.at(-1), get().b)
  assert.equal(get().saving, 'Сохранено')
})

test('C · состав, движение и отзыв доступа пересчитывают эфир и макет по источнику', async () => {
  for (const plan of [false, true]) {
    const { get, active, publish, project, compose, change, moveToken, membership,
      scene, update, execute, reveal } = await setup()
    await execute(key)
    change(b => { b.output.roster = true })
    const { b } = get()
    const { v, party } = active(b)
    const actor = party[0]
    const point = v.points.find(p => p.actor === actor.id)
    publish(plan ? compose(b, { id: 'slot', kind: 'map' }) : project(b))
    const old = get().air
    change(b => moveToken(b, point.id, { x: 0.2, y: 0.3 }, false))
    assert.equal(get().air.tokens.find(t => t.point === point.id).x, 0.2)
    change(b => membership(b, actor.id, false))
    assert.equal(get().air.tokens.length, 3)
    assert.ok(!(get().air.cast ?? get().air.roster).some(a => a.name === actor.name))
    publish(old)
    assert.equal(get().air.tokens.length, 3)
    await execute(undo)
    assert.equal(get().curtain, true)
    reveal()
    assert.equal(get().air.tokens.length, 4)
    update({ paused: true })
    await execute(redo)
    assert.equal(get().curtain, true)
    reveal()
    assert.equal(get().air.tokens.length, 3)
    const live = get().air
    scene(b.world.scenes[1].id)
    change(b => membership(b, actor.id, false))
    assert.equal(get().air, live)
    change(b => { b.world.assets.find(a => a.id === v.image).private = true })
    assert.equal(get().curtain, true)
    assert.equal(get().air, undefined)
    publish(old)
    assert.equal(get().air, undefined)
  }
})

test('Реестр · быстрые хиты, перенос, повтор исключения, исчезнувшая цель и чужой вид', async () => {
  const { get, active, locationOf, execute, change, scene } = await setup()
  const { b } = get()
  const { party, v } = active(b)
  const actor = party[0].id
  const point = v.points.find(p => p.actor === actor).id
  const location = locationOf(b)
  const hit = { id: 'actor.adjustHP', ...location, actor, delta: -1 }
  const step = { id: 'map.moveToken', ...location, point, author: false, x: 0.11, y: 0.42 }
  const member = { id: 'scene.setMember', ...location, actor, author: false, include: false }
  await Promise.all(Array.from({ length: 6 }, () => execute(hit)))
  assert.equal(active(get().b).r.hp[actor], party[0].hp - 6)
  assert.equal((await execute({ ...step, x: Infinity })).status, 'unavailable')
  assert.equal((await execute(step)).status, 'ok')
  await execute(undo)
  assert.equal(active(get().b).r.positions[point], undefined)
  await execute(redo)
  assert.equal(active(get().b).r.positions[point].y, step.y)
  assert.equal((await execute(member)).status, 'ok')
  assert.equal((await execute(member)).status, 'unavailable')
  assert.equal((await execute(step)).status, 'unavailable')
  assert.equal((await execute({ ...member, include: true })).status, 'ok')
  change(book => { active(book).v.points = active(book).v.points.filter(p => p.id !== point) })
  assert.equal((await execute(step)).status, 'unavailable')
  scene(b.world.scenes[1].id)
  assert.equal((await execute(hit)).status, 'unavailable')
})

test('Реестр · права окна, запрет приватного материала и возврат только по команде', async () => {
  const { get, commands, locationOf, execute, sendFrame, change, bindOutput } = await setup()
  for (const id of Object.keys(commands).filter(id => id !== hide.id))
    assert.equal((await execute({ id }, 'player')).status, 'unavailable')
  let opened = false
  bindOutput({ open: () => { opened = true }, close: () => {} })
  await execute({ id: 'screen.connect' })
  assert.ok(opened)
  const { b } = get()
  change(book => { book.world.assets.find(a => a.id === 'inn').private = true })
  assert.equal((await sendFrame(b, { asset: 'inn' })).status, 'unavailable')
  assert.equal((await sendFrame(b, { roll: 'missing' })).status, 'unavailable')
  const command = { id: 'screen.publish', ...locationOf(b), source: 'map' }
  assert.equal((await execute({ ...command, project: 'old' })).status, 'unavailable')
  await execute(command)
  await execute(hide)
  await execute(hide)
  assert.equal(get().curtain, true)
  assert.equal((await execute({ id: 'screen.reveal' })).status, 'ok')
  assert.equal(get().curtain, false)
})

test('Целостность · дубликаты и повреждённое прохождение запрещены, необязательные связи сохранены', async () => {
  const { createBook, checkLinks, active, InvalidBook } = await setup()
  const book = createBook()
  assert.deepEqual(checkLinks(book), [])
  for (const corrupt of [
    b => { b.current = 'missing' },
    b => { b.runs[0].scene = 'missing' },
    b => { b.world.actors[0].hp = -1 },
    b => { b.world.scenes.push(b.world.scenes[0]) },
    b => { active(b).v.points.push(active(b).v.points[0]) },
    b => { active(b).s.actors.push(active(b).s.actors[0]) },
    b => { active(b).r.layers = { [active(b).v.id]: active(b).v.layers } },
  ]) {
    const b = createBook()
    corrupt(b)
    assert.throws(() => checkLinks(b), InvalidBook)
  }
  const { s, r, v } = active(book)
  s.sounds.push('absent')
  s.actors.push('orphan')
  v.points[0].to = 'deleted'
  r.hp[s.actors[0]] = -1
  const before = structuredClone(book)
  assert.deepEqual(checkLinks(book).sort(), ['hp-range', 'missing-actor', 'missing-media', 'missing-view'])
  assert.deepEqual(book, before)
})

test('Диагностика · кольцевой предел, код отказа и отсутствие заметок, имён и путей', async () => {
  const { log, report, execute } = await setup()
  for (let i = 0; i < 250; i++) log('storage', 'save', 'ok')
  const error = new DOMException('SECRET/location', 'QuotaExceededError')
  await execute({ id: 'project.import', file: { read() { throw error } } })
  const json = report()
  const { entries } = JSON.parse(json)
  assert.equal(entries.length, 200)
  assert.ok(entries.some(e => e.code === 'QuotaExceededError'))
  assert.doesNotMatch(json, /SECRET|location|Эйра|Последний фонарь/)
})
