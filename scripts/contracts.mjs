import { readFile, writeFile, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { basename, relative } from 'node:path'
import { build } from 'esbuild'
import module from '../modules/map/module.json' with { type: 'json' }
import registry from '../contracts/registry.json' with { type: 'json' }
import pins from '../contracts/pins.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }
const { metafile } = await build({
  entryPoints: [module.demo],
  bundle: true,
  write: false,
  metafile: true,
})
const files = Object.keys(metafile.inputs).filter((p) => p.startsWith('modules/map/'))
const source = new Map()
for (const p of files) {
  source.set(basename(p), await readFile(p, 'utf8'))
  for (const i of metafile.inputs[p].imports) {
    if (i.path.startsWith('.deps/'))
      assert.ok(
        [
          '.deps/cards/core.mjs',
          '.deps/cards/src/workspace.mjs',
          '.deps/dock/dist/core/index.js',
          '.deps/dock/dist/renderer/index.js',
        ].includes(i.path),
        i.path,
      )
  }
}
assert.equal(module.version, pkg.version)
assert.deepEqual([...module.requires, ...module.provides].sort(), registry.map((r) => r.id).sort())
assert.equal(new Set(module.commands).size, module.commands.length)
const graph = { module: module.id, requires: {}, consumers: {} }
const tests = [...(await readdir('modules/map/tests')), ...(await readdir('scripts'))]
for (const entry of registry) {
  const { id, pin, consumers, symbols } = entry
  assert.ok(tests.includes(entry.test), entry.test)
  if (pin) graph.requires[id] = pins[pin].version
  for (const consumer of consumers) {
    const file = source.get(consumer) || (await readFile('scripts/' + consumer, 'utf8'))
    assert.ok(
      symbols.some((s) => file.includes(s)),
      id + ' / ' + consumer,
    )
    ;(graph.consumers[consumer] ??= []).push(id)
  }
}
const key = 'contracts/dependency-graph.json',
  json = JSON.stringify(graph, null, 2) + '\n'
if (process.argv.includes('--write')) await writeFile(key, json)
else
  assert.equal(
    await readFile(key, 'utf8'),
    json,
    'Regenerate graph using node scripts/contracts.mjs --write',
  )
console.log('Checked', registry.length, 'contracts and', files.length, 'modules')
