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
    export * from './studio/engine/grid'
    export * from './studio/engine/diagnostics'
    export * from './studio/data/integrity'
    export * from './studio/data/catalog'
    export * from './studio/engine/resources'
    export {channel} from './studio/data/model'
    export {createBook} from './studio/data/demo'
    export { active, makeScene } from './studio/data/model'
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

test('04.1 · повтор выбора партии, сцены, вида и раскладки не меняет сеанс', async () => {
  const e = await setup()
  await e.execute(key)
  e.change(b => { const { r, party } = e.active(b); r.turn = party[0].id; r.round = 7 })
  e.update({ connected: true, paused: true, focus: 'fog', max: 'map', tab: 'test' })
  e.update({ confirmed: e.get().revision })
  const before = e.get()
  const { r, s, v, layout } = e.active(before.b)
  for (const [choose, id] of [[e.scene, s.id], [e.view, v.id], [e.layout, layout.id], [e.party, r.id]]) {
    choose(id)
    assert.ok(e.get() === before, choose.name)
    assert.ok(e.canUndo())
  }
  e.party()
  assert.equal(e.get().paused, false)
  assert.equal(e.get().curtain, true)
  assert.equal(e.get().air, undefined)
  assert.equal(e.get().connected, true)
  assert.equal(e.canUndo(), false)
})

test('04.1 · диагностике известны поколение, ожидание, защита и отключённое окно', async () => {
  const e = await setup()
  const { b } = e.get()
  const actor = e.active(b).party[0].id
  const plan = { id: 'pair', axis: 'x', ratio: 0.74,
    a: { id: 'map', kind: 'map' }, b: { id: 'party', kind: 'cast' } }
  const has = (operation, result, revision) => JSON.parse(e.report()).entries.some(x =>
    x.operation === operation && x.result === result && x.revision === revision)
  await e.sendFrame(b, { plan })
  assert.ok(has('projection', 'offline', e.get().revision))
  e.update({ connected: true })
  await e.execute(key)
  await e.execute({ id: 'scene.setMember', ...e.locationOf(b), actor, include: false, author: false })
  const sent = e.get()
  assert.ok(has('scene.setMember', 'applied', sent.revision))
  assert.ok(has('projection', 'pending', sent.revision))
  await e.execute(undo)
  assert.ok(has('history.undo', 'applied', e.get().revision))
  assert.ok(has('projection', 'protected', e.get().revision))
  assert.equal(e.get().curtain, true)
  await e.execute(hide)
  await e.execute(redo)
  assert.equal(e.get().curtain, true)
  assert.equal(e.get().air.plan, plan)
  assert.equal(e.get().history, sent.history)
  assert.equal(e.get().reserve, sent.reserve)
  await e.execute({ id: 'screen.reveal' })
  assert.equal(e.get().air.cast.length, 3)
})

test('04.1 · после отмены создания Redo возвращает последнее имя и черновик макета', async () => {
  const { get, active, change, undo, redo, makeScene } = await setup()
  change(b => {
    const s = { ...makeScene('Новая сцена'), id: 'new' }
    b.world.scenes.push(s)
    active(b).r.scene = s.id
  })
  change(b => {
    active(b).s.name = 'Рабочая сцена'
    active(b).s.stage = { id: 'draft', kind: 'cast' }
  }, false)
  undo()
  assert.notEqual(active(get().b).s.id, 'new')
  change(b => { active(b).r.draft = 'Независимый ввод' }, false)
  redo()
  assert.equal(active(get().b).r.draft, 'Независимый ввод')
  assert.equal(active(get().b).s.name, 'Рабочая сцена')
  assert.equal(active(get().b).s.stage.id, 'draft')
})

test('04.1 · при чтении архива Ctrl+S сохраняет действующий проект независимо от ошибки импорта', async () => {
  const e = await setup()
  const { promise, reject } = Promise.withResolvers()
  const pending = e.execute({ id: 'project.import', file: { read: () => promise } })
  const saving = e.execute(save)
  reject(Error('invalid'))
  assert.equal((await pending).status, 'error')
  assert.equal((await saving).status, 'ok')
  assert.deepEqual(e.writes, [e.get().b])
})

test('04.1 · удаление соседней раскладки и выбор другой не откатывают имя и навигацию', async () => {
  const { get, change, layout, undo, redo } = await setup()
  const [one, two, third] = get().b.desk.layouts
  change(b => {
    b.desk.layouts = b.desk.layouts.filter(x => x.id !== one.id)
    b.desk.active = two.id
  })
  layout(third.id)
  change(b => { b.desk.layouts.find(x => x.id === third.id).name = 'Моя карта' }, false)
  for (const step of [undo, redo]) {
    step()
    assert.equal(get().b.desk.active, third.id)
    assert.equal(get().b.desk.layouts.find(x => x.id === third.id).name, 'Моя карта')
  }
})

test('04.1 · отзыв доступа закрывает только зависимую зону и блокирует возврат из запаса', async () => {
  const e = await setup()
  const { b } = e.get()
  const plan = { id: 'main', axis: 'x', ratio: 0.6, a: { kind: 'map', id: 'zone' },
    b: { kind: 'asset', asset: 'inn', id: 'file' } }
  await e.sendFrame(b, { plan })
  e.prepareFile('inn')
  const air = e.get().air
  assert.ok(air.media.file)
  e.change(book => { book.world.assets.find(a => a.id === 'inn').private = true })
  assert.equal(e.get().air.plan, plan)
  assert.equal(e.get().air.media.file, undefined)
  assert.equal((await e.sendFrame(b, 'reserve')).status, 'unavailable')
  e.publish(air)
  assert.equal(e.get().air.media.file, undefined)
  await e.execute(undo)
  assert.equal(e.get().curtain, true)
  assert.equal(e.get().air.plan, plan)
})

test('04.1 · состав и смена фона не гасят макет из одного независимого файла', async () => {
  const e = await setup()
  await e.execute(key)
  const { b } = e.get()
  const plan = { id: 'picture', kind: 'asset', asset: 'inn' }
  await e.sendFrame(b, { plan })
  const { party } = e.active(b)
  e.change(book => e.membership(book, party[0].id, false))
  await e.execute(undo)
  assert.equal(e.get().curtain, false)
  e.change(book => { e.active(book).v.image = 'inn' })
  assert.equal(e.get().air?.plan, plan)
  assert.ok(e.get().air.media.picture)
  e.change(book => { book.world.assets.find(a => a.id === 'inn').private = true })
  assert.equal(e.get().air.media.picture, undefined)
  await e.execute(undo)
  assert.equal(e.get().curtain, true)
})

test('04.1 · пропавший и пустой ID партии не создают новых данных', async () => {
  const e = await setup()
  const { b } = e.get()
  e.party('missing')
  e.party('')
  assert.equal(e.get().b.runs.length, b.runs.length)
  assert.ok(e.get().b === b)
})

test('04.1 · удаление слоя и смена его индекса не откатывают имя соседа', async () => {
  const e = await setup()
  const layers = b => e.active(b).v.layers
  e.change(b => { layers(b).push({ ...layers(b)[0], id: 'other' }) })
  e.change(b => { layers(b).splice(0, 1) })
  e.change(b => { layers(b)[0].name = 'Дверь' }, false)
  e.undo()
  assert.equal(layers(e.get().b)[1].name, 'Дверь')
  e.change(b => { e.active(b).r.draft = 'поле' }, false)
  e.redo()
  assert.equal(layers(e.get().b)[0].name, 'Дверь')
  assert.equal(e.active(e.get().b).r.draft, 'поле')
})

test('04.1 · во время замены проекта сохранение недоступно, скрытие остаётся доступным', async () => {
  const e = await setup()
  const pending = e.switchBook(e.createBook())
  assert.equal((await e.execute(save)).status, 'unavailable')
  assert.equal((await e.execute(hide)).status, 'ok')
  assert.equal(e.get().curtain, true)
  assert.equal((await pending).status, 'ok')
  assert.equal(e.writes.length, 2)
})

const file05 = (id, folder = '') => ({
  id, folder, name: id+'.png', kind:'image', src:'data:image/png;base64,AQ=='
})
const import05 = (...files) => ({id:'asset.import',files,paths:[],parent:''})

test('05 · папки и маршруты сохраняют ID, пустой проект не содержит демофайлов', async()=>{
  const e=await setup()
  const b=e.createBook('Новая')
  assert.deepEqual(b.world.assets,[])
  assert.deepEqual(b.world.catalog.folders,[])
  const initial=e.get().b
  const song=initial.world.assets.find(a=>a.id==='score0')
  const [root,child]=song.parents
  const folder={id:root,parent:'',name:'Море'}
  assert.equal((await e.organize(initial,{id:'folder.save',folder,create:false})).status,'ok')
  const after=e.get().b
  const track=after.world.assets.find(a=>a.id===song.id)
  assert.equal(track.folder,'Море / Последний фонарь')
  assert.equal(track.folderId,child)
  assert.equal(e.channel(after.mix,track),'music')
  assert.equal((await e.organize(after,{id:'folder.save',folder:{...folder,parent:child},create:false})).status,'unavailable')
  assert.equal((await e.organize(after,{id:'definition.delete',kind:'folder',key:root})).status,'unavailable')
  assert.deepEqual(e.checkLinks(after),[])
  const bad=structuredClone(after)
  bad.world.catalog.folders.find(x=>x.id===root).parent=child
  assert.throws(()=>e.checkLinks(bad),/folder-tree/)
})

test('05 · массовый импорт, перенос, удаление и независимые имена при Undo/Redo', async()=>{
  const e=await setup()
  const run=cmd=>e.organize(e.get().b,cmd)
  const read=id=>e.get().b.world.assets.find(x=>x.id===id)
  const initial=e.get().revision
  await run(import05(file05('a','A'),file05('b','B'),{...file05('c','A'),name:'a.png'}))
  assert.equal(read('c').name,'a (2).png')
  await run({id:'asset.rename',file:'a',name:'Карта'})
  await e.execute(undo)
  assert.equal(read('a'),undefined)
  await e.execute({id:'history.redo'})
  assert.equal(read('a').name,'Карта')
  await run({id:'asset.move',ids:['a','b'],parent:''})
  await run({id:'asset.rename',file:'b',name:'Порт'})
  await e.execute(undo)
  assert.deepEqual([read('a').folder,read('b').folder,read('b').name],['A','B','Порт'])
  await e.execute({id:'history.redo'})
  assert.equal(read('b').name,'Порт')
  await run({id:'asset.delete',ids:['a','c']})
  await run({id:'asset.rename',file:'b',name:'Маяк'})
  await e.execute(undo)
  assert.equal(read('a').name,'Карта')
  assert.equal(read('b').name,'Маяк')
  await e.execute({id:'history.redo'})
  assert.equal(read('b').name,'Маяк')
  assert.equal(e.get().revision,initial)
})

test('05 · И внутри ИЛИ, одинаковые имена тегов, удаление категории и возврат фильтра',async()=>{
  const e=await setup()
  const run=cmd=>e.organize(e.get().b,cmd)
  const cat={id:'people',name:'Люди',color:'#817251'}
  const tag={id:'prince',category:cat.id,name:'Принц'}
  const ids=['inn','hall']
  const revision=e.get().revision
  await run({id:'asset.tag',ids,tag,create:true,category:cat})
  const other={...tag,id:'other',category:e.get().b.world.catalog.categories[0].id}
  await run({id:'tag.save',tag:other,create:true})
  const shelf={...e.newShelf('Подборка'),rules:[
    [{field:'category',value:cat.id},{field:'tag',value:tag.id},{field:'format',value:'webp'}],
    [{field:'name',value:'Лютня'}]]}
  await run({id:'shelf.save',shelf})
  const matches=()=>{
    const {assets,catalog}=e.get().b.world
    return assets.filter(a=>e.included(catalog,a,shelf.rules)).map(a=>a.id)
  }
  assert.deepEqual(matches(),['lute','inn','hall'])
  assert.equal(e.consequences(e.get().b,'category',cat.id).views.length,1)
  await run({id:'definition.delete',kind:'category',key:cat.id})
  assert.deepEqual(matches(),['lute'])
  assert.deepEqual(e.checkLinks(e.get().b),['missing-filter'])
  await run({id:'shelf.save',shelf:{...shelf,size:200,closed:true}})
  await e.execute(undo)
  assert.deepEqual(matches(),['lute','inn','hall'])
  assert.equal(e.get().b.desk.shelves[0].closed,true)
  await e.execute(undo)
  assert.equal(e.get().b.world.catalog.tags.length,1)
  assert.equal(e.get().revision,revision)
})

test('05 · все зависимости блокируют удаление, включая очередь показа и поздний черновик', async()=>{
  const e=await setup()
  const run=cmd=>e.organize(e.get().b,cmd)
  const remove=id=>run({id:'asset.delete',ids:[id]})
  const {world}=e.get().b
  for(const id of ['hall','inn','score0',world.actors[0].photo,'rain'])
    assert.equal((await remove(id)).status,'unavailable')
  await run(import05(file05('held')))
  const stage={id:'slot',kind:'asset',asset:'held'}
  e.change(b=>{e.active(b).s.stage=stage},false)
  assert.equal((await remove('held')).status,'unavailable')
  assert.equal((await e.execute(undo)).status,'unavailable')
  e.change(b=>{delete e.active(b).s.stage},false)
  const frame=e.compose(e.get().b,stage)
  for(const patch of [{air:frame},{reserve:frame},{history:[frame]},{playing:['held']}]){
    e.update({air:undefined,reserve:undefined,history:[],playing:[],...patch})
    assert.equal((await remove('held')).status,'unavailable')
  }
  e.update({playing:[]})
  assert.equal((await remove('held')).status,'ok')
})

test('05 · новый портрет на опубликованной карте требует явного возврата',async()=>{
  const e=await setup()
  e.change(b=>{e.active(b).v.layers=[]})
  await e.sendFrame(e.get().b,'map')
  const {b,air}=e.get()
  const point=e.active(b).v.points.find(p=>p.id===air.tokens[0].point)
  e.change(b=>{b.world.actors.find(a=>a.id===point.actor).photo='inn'})
  assert.equal(e.get().curtain,true)
  await e.execute(undo)
  await e.execute({id:'history.redo'})
  assert.equal(e.get().curtain,true)
})

test('05.1 · дерево папок, перенос, зависимость и единая отмена',async()=>{
 const e=await setup(),run=cmd=>e.organize(e.get().b,cmd)
 const w=()=>e.get().b.world
 await run(import05(file05('free','Порт'),file05('child','Порт / Вход')))
 const key=w().assets.find(a=>a.id==='free').folderId
 const remove={id:'folder.remove',key}
 assert.equal((await run({...remove,destination:key})).status,'unavailable')
 assert.equal((await run({...remove,destination:''})).status,'ok')
 assert.equal(w().assets.find(a=>a.id==='child').folder,'Вход')
 await e.execute(undo)
 assert.equal(w().assets.find(a=>a.id==='child').folder,'Порт / Вход')
 assert.equal((await run(remove)).status,'ok')
 assert.ok(!w().assets.some(a=>['free','child'].includes(a.id)))
 await e.execute(undo)
 assert.equal(w().assets.find(a=>a.id==='free').folderId,key)
 e.update({edit:true})
 await run({id:'asset.link',file:'child',target:'cover'})
 assert.equal((await run(remove)).status,'unavailable')
 assert.equal((await run({...remove,destination:''})).status,'ok')
 assert.equal(e.active(e.get().b).s.art,'child')
 e.checkLinks(e.get().b)
})
test('05.1 · замена сохраняет ID, доступ и историю, в эфире запрещена',async()=>{
 const e=await setup(),run=cmd=>e.organize(e.get().b,cmd)
 const a=file05('pic')
 await run(import05(a))
 const replacement={...a,src:'data:image/png;base64,Ag==',revision:'new'}
 const replace={...import05(),replacements:[replacement]}
 const read=()=>e.get().b.world.assets.find(x=>x.id===a.id)
 assert.equal((await run(replace)).status,'ok')
 assert.equal(read().src,replacement.src)
 await e.execute(undo)
 assert.equal(read().src,a.src)
 await e.execute({id:'history.redo'})
 assert.equal(read().src,replacement.src)
 await e.sendFrame(e.get().b,{asset:a.id})
 assert.equal((await run({...replace,replacements:[a]})).status,'unavailable')
 assert.equal((await e.execute(undo)).status,'unavailable')
 assert.equal(e.get().air.src,replacement.src)
})

test('Карта · повторное размещение сохраняет ID и партию, скрывает фигуру, отменяется', async () => {
  const { get, active, execute, onBoard, locationOf } = await setup()
  const now = () => active(get().b)
  const run = cmd => onBoard(get().b, cmd)
  await execute(key)
  const actor = now().party[0].id
  const original = now().v.points.find(p => p.actor === actor)
  const id = original.id
  const token = () => get().air.tokens.find(t => t.point === id)
  await execute({ id: 'actor.adjustHP', ...locationOf(get().b), actor, delta: -7 })
  await run({ id: 'actor.conditions', actor, text: 'секрет' })
  assert.equal(token().badge, undefined)
  await run({ id: 'map.labels', audience: 'players', flags: { hp: true, name: false, bar: false, states: false } })
  assert.deepEqual(token().badge, { hp: '17 / 24' })
  await run({ id: 'map.removePoint', key: id })
  assert.equal(token(), undefined)
  assert.equal((await run({ id: 'map.savePoint', point: original, create: false })).status, 'unavailable')
  await execute(undo)
  assert.ok(token())
  await execute(redo)
  assert.equal(token(), undefined)
  const place = { id: 'map.placeActor', actor, x: .1, y: .2 }
  assert.equal((await run(place)).status, 'ok')
  assert.equal((await run(place)).status, 'unavailable')
  assert.equal(now().r.conditions[actor], 'секрет')
  assert.equal(now().r.hp[actor], 17)
  assert.equal(token(), undefined)
  assert.equal(now().v.points.find(p => p.actor === actor).id, id)
  await run({ id: 'map.savePoint', point: { ...original, name: 'Новое имя', x: .1, y: .2 }, create: false })
  assert.equal(now().v.points.find(p => p.id === id).x, original.x)
  assert.deepEqual(now().r.positions[id], { x: .1, y: .2 })
  await execute(key)
  await run({ id: 'map.labels', audience: 'players', flags: { hp: true, name: true, bar: true, states: true } })
  assert.equal(get().air.tokens.length, 0)
  assert.ok(!JSON.stringify(get().air).includes('секрет'))
})

test('Сетка · привязка к обоим центрам гексов и квадрату при смещении без привязки к видимости', async () => {
  const { gridOf, lattice, snap } = await setup()
  for (const type of ['flat', 'pointy', 'square']) {
    const grid = { ...gridOf({ grid: false }), type, x: 1, y: -2, size: 8, snap: true }
    const { w, h, centers } = lattice(grid)
    for (const [cx, cy] of centers) {
      const x = (10 + 2*w + cx) / 1000
      const y = (-20 + 2*h + cy) / 500
      const near = { x: x+.002, y: y-.004 }
      const p = snap(grid, near, 2)
      assert.ok(Math.hypot(p.x-x, p.y-y) < 1e-8)
      assert.equal(snap({ ...grid, snap: false }, near, 2), near)
    }
  }
})
