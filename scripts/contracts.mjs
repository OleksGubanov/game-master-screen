import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import manifest from '../modules/scenario/module.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }
import registry from '../contracts/registry.json' with { type: 'json' }
import pins from '../contracts/pins.json' with { type: 'json' }
const read = (p) => readFileSync(p, 'utf8')
const keys = [...manifest.provides, ...manifest.requires].sort()
assert.deepEqual(keys, Object.keys(registry).sort())
assert.equal(pkg.version, manifest.version)
const graph = {}
for (const id of keys) {
  const c = registry[id]
  assert.equal(c.provider === manifest.id, manifest.provides.includes(id))
  assert.ok(
    c.version && c.invariant && c.consumers.length && existsSync(c.contract) && existsSync(c.test),
    id,
  )
  if (c.source.endsWith('/core.mjs')) assert.ok((await import('../' + c.source))[c.symbol])
  else assert.ok(read(c.source).includes(c.symbol), id)
  for (const name of c.consumers) (graph[name] ??= []).push(id)
}
for (const id of ['cards.core', 'cards.workspace', 'spatialdock.layout'])
  assert.equal(registry[id].version, pins[id.split('.')[0] === 'cards' ? 'cards' : 'dock'].version)
const file = 'contracts/dependency-graph.json'
if (process.argv.includes('--write')) writeFileSync(file, JSON.stringify(graph, null, 2) + '\n')
assert.deepEqual(graph, JSON.parse(read(file)))
const source = readdirSync('modules/scenario/src')
  .filter((f) => f.endsWith('.mjs'))
  .map((f) => read('modules/scenario/src/' + f))
  .join('\n')
for (const cmd of manifest.commands) assert.ok(source.includes("'" + cmd + "'"), cmd)
for (const entry of [manifest.entry, manifest.demo]) {
  const { metafile } = await build({
    entryPoints: [entry],
    bundle: true,
    metafile: true,
    write: false,
    outdir: 'out',
    loader: { '.svg': 'dataurl', '.woff2': 'dataurl' },
    external: ['./.deps/*', '../../../.deps/*'],
  })
  const inputs = metafile.inputs
  assert.ok(inputs[manifest.entry])
  const path = new Set()
  const checked = new Set()
  function check(file) {
    if (!file.startsWith('modules/')) return
    assert.ok(!path.has(file), 'Cycle at ' + file)
    if (checked.has(file)) return
    path.add(file)
    for (const dep of inputs[file].imports) {
      if (dep.path.includes('.deps/'))
        assert.match(
          dep.path,
          /\.deps\/(cards\/(core|src\/workspace)\.mjs|dock\/dist\/((core|renderer)\/index\.js|themes\/(base|light)\.css))$/,
        )
      if (entry === manifest.entry) assert.ok(!/\/(demo|tests)\//.test(dep.path))
      check(dep.path)
    }
    path.delete(file)
    checked.add(file)
  }
  check(entry)
}
console.log(
  'Verified',
  keys.length,
  'contracts, pins, consumers, public imports and acyclic module dependencies.',
)
