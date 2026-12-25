// Bundle the actual pure TypeScript modules with the project's build tool.
const { buildSync } = require('esbuild')
const assert = require('node:assert/strict')
const unit = {}
const { outputFiles } = buildSync({
  stdin: {
    contents: ['model', 'history', 'commands', 'queries', 'space', 'frame']
      .map((n) => "export * from './src/world/" + n + "'")
      .join('\n'),
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  write: false,
  format: 'cjs',
})
new Function('module', outputFiles[0].text)(unit)
const g = unit.exports
let book = g.newBook(g.emptyWorld('Проверка'))
const doIt = (cmd) => {
  book = g.execute(book, cmd, 'plan')
}
const add = (kind, name) => {
  const id = g.uid()
  doIt(g.create(id, kind, name))
  return id
}
const a = add('creature', 'Смотритель'),
  b = add('item', 'Сумка'),
  c = add('item', 'Ключ')
doIt(g.edit(b, { bag: true }))
doIt(g.move(b, { to: a }))
doIt(g.move(c, { to: b }))
doIt(g.treeAdd({ id: g.uid(), title: '', target: c }))
assert.deepEqual(
  g.islands(book.world).map((i) => [i.nodes.length, i.count]),
  [[3, 2]],
)
doIt(g.edit(c, { bag: true }))
assert.throws(() => doIt(g.move(b, { to: c })), /внутрь/)
assert.equal(g.where(book.world, c), 'Сумка → Смотритель')
const buyer = add('creature', 'Торговец')
doIt(g.sessionChange('active'))
doIt(g.move(c, { to: buyer }, b))
const transfer = book.ops.at(-1)
assert.throws(() => doIt(g.move(c, { to: a }, b)), /изменился/)
doIt(g.edit(buyer, { title: 'Странник' }))
assert.match(transfer.label, /Сумка → Смотритель → Торговец/)
assert.deepEqual(
  transfer.targets.map((t) => t.id),
  [c, b, a, buyer],
)
const note = add('material', 'Секрет'),
  edge = g.uid()
doIt(
  g.link(note, buyer, edge, { role: 'Свидетель' }, [{ id: g.uid(), edge }, ' и ', { id: g.uid(), edge }]),
)
assert.equal(g.indexEdges(book.world.edges).get(note).length, 1)
doIt(g.unlink(edge))
assert.deepEqual(book.world.nodes[note].note, ['Странник', ' и ', 'Странник'])
const first = add('zone', 'Мост'),
  second = add('zone', 'Площадь')
const map = g.mapOf(book.world, first).id
const point = { x: 1.5, y: 2.5 }
for (const id of [a, buyer]) doIt(g.move(id, { to: first, point }))
doIt(g.tokenStyle(map, a, { public: true }))
const show = () => g.frame(book.world, map, {})
assert.equal(show().pieces.length, 1)
doIt(g.fog(map, { x: 0, y: 0, w: 4, h: 5, cover: true }))
assert.equal(show().pieces.length, 0)
doIt(g.fog(map, { x: 1, y: 2, w: 1, h: 1, cover: false }))
assert.equal(show().pieces.length, 1)
const gate = g.uid()
doIt(
  g.gate(gate, {
    id: gate,
    a: first,
    b: second,
    from: point,
    to: point,
    kind: 'gate',
    show: false,
    discovered: true,
    open: true,
  }),
)
doIt(g.traverse(gate, first, [buyer]))
assert.equal(g.address(book.world, a).b, first)
assert.equal(g.where(book.world, c), 'Странник → Площадь')
assert.equal(show().gates.length, 0)
doIt(g.sessionChange('paused'))
doIt(g.sessionChange('cancelled'))
doIt(g.sessionChange('active'))
assert.equal(g.sessionOf(book.world).number, 2)
const previous = book.world
doIt(g.fact(c, 'Использовано'))
assert.equal(book.ops.at(-1).fact, true)
assert.equal(book.world, previous)
const saved = book
doIt(g.move(c, { to: buyer }))
assert.equal(book, saved)
g.validate(g.worldSchema.parse(book.world))
g.validateHistory(book)
g.historySchema.parse(book)
console.log('OK · острова, вложение, передача, чипы, туман, переход, журнал, сессии')
