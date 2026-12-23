'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const pkg = require('../package.json')
const { buildSync } = require('esbuild')

test('Запуск и упаковка используют один пакет Studio с актуальным номером', () => {
  const dir = pkg.build.directories.app
  const read = name => fs.readFileSync(path.join(dir, name), 'utf8')
  const app = JSON.parse(read('package.json'))
  assert.equal(app.version, pkg.version)
  assert.equal(app.name, pkg.name)
  assert.equal(app.productName, pkg.build.productName)
  assert.equal(app.main, 'main.cjs')
  assert.equal(pkg.main, dir + '/' + app.main)
  assert.ok(pkg.scripts.start.endsWith('electron ' + dir))
  assert.deepEqual([...pkg.build.files].sort(), ['LICENSE', 'index.html', 'main.cjs', 'package.json', 'preload.cjs'])
  for (const name of ['main.cjs', 'preload.cjs']) {
    assert.equal(read(name), fs.readFileSync('studio/' + name, 'utf8'))
  }
  assert.ok(read('index.html').includes('<title>Ширма · Студия ' + pkg.version + '</title>'))
})

// Use the same TypeScript and media loaders as the renderer, without starting a UI.
const { outputFiles } = buildSync({
  stdin: { resolveDir: process.cwd(), contents: `
    export { createBook } from './studio/data/demo'
    export { active } from './studio/data/model'
    export * from './studio/engine/game'
    export * from './studio/engine/frame'` },
  loader: { '.ogg': 'dataurl', '.webp': 'dataurl' },
  write: false, bundle: true, platform: 'node', format: 'esm',
})
const engine = import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))

test('Здоровье, положение и состав партии не меняют исходную сцену', async () => {
  const { createBook, active, membership, damage, moveToken, project } = await engine
  const b = createBook()
  const { v, r, party, s } = active(b)
  const actor = party[0]
  const point = v.points.find(p => p.actor === actor.id)
  const before = structuredClone(s)
  damage(b, actor, -1)
  moveToken(b, point.id, { x: 0.5, y: 0.5 }, false)
  assert.equal(r.hp[actor.id], actor.hp - 1)
  assert.equal(r.positions[point.id].x, 0.5)
  const count = project(b).tokens.length
  membership(b, actor.id, false)
  assert.equal(project(b).tokens.length, count - 1)
  assert.deepEqual(s, before)
})

test('Проверка сохранённого кадра учитывает свежую маску и приватность источника', async () => {
  const { createBook, active, project, refresh, compose, still } = await engine
  const b = createBook()
  b.output.roster = true
  const { v, r } = active(b)
  const frame = project(b)
  assert.ok(frame.tokens.length && frame.roster.length)
  r.layers = { [v.id]: [{ kind: 'fog', visible: false, id: 'veil', shape: 'rect',
    path: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }] }
  const masked = refresh(b, frame)
  assert.deepEqual(masked.tokens, [])
  assert.deepEqual(masked.roster, [])
  const a = b.world.assets.find(x => x.id === 'inn')
  const file = still('image', a.name, a.src, a.id)
  const plan = compose(b, { kind: 'asset', id: 'slot', asset: a.id })
  assert.ok(plan.media.slot)
  a.private = true
  assert.equal(refresh(b, file), undefined)
  assert.deepEqual(refresh(b, plan).media, {})
})
