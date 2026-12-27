import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, realpathSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import registry from '../contracts/registry.json' with { type: 'json' }
import pins from '../contracts/pins.json' with { type: 'json' }
import manifest from '../modules/presentation/module.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }
const read = (f) => readFileSync(f, 'utf8')
const deps = {},
  reverse = {}
assert.equal(pkg.version, manifest.version)
assert.deepEqual(
  registry.map((r) => r.id),
  [...manifest.provides, ...manifest.requires],
)
assert.equal(new Set(registry.map((r) => r.id)).size, registry.length)
for (const { id, file, test, symbol, consumers, provider, version } of registry) {
  assert.ok(read(file).includes(symbol) && /test\(|electron\.launch\(/.test(read(test)), id)
  assert.equal(version, 1)
  for (const client of consumers) {
    ;(deps[client] ??= []).push(provider)
    ;(reverse[provider] ??= []).push({ client, id })
  }
}
function visit(node, ancestors = []) {
  assert.ok(!ancestors.includes(node), 'Circular provider dependency')
  for (const target of deps[node] || []) visit(target, [...ancestors, node])
}
for (const name of Object.keys(deps)) visit(name)
for (const [name, pin] of Object.entries(pins)) {
  const cwd = '.deps/' + name
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  assert.equal(git('rev-parse', 'HEAD'), pin.sha)
  assert.equal(git('status', '--porcelain', '--untracked-files=no'), '')
  assert.equal(JSON.parse(read(cwd + '/package.json')).version, pin.version)
  if (name === 'map' || name === 'scenario')
    assert.equal(realpathSync(cwd + '/.deps/cards'), realpathSync('.deps/cards'))
}
for (const file of readdirSync('modules/presentation/src').filter((f) => f.endsWith('.mjs'))) {
  assert.doesNotMatch(
    read('modules/presentation/src/' + file),
    /from ['"][^'"]*(?:\.deps|demo|desktop)\//,
  )
}
for (const path of ['demo/main.mjs', 'demo/providers.mjs']) {
  const code = read('modules/presentation/' + path)
  for (const match of code.matchAll(/from ['"]\.\.\/\.\.\/\.\.\/\.deps\/([^'"]+)['"]/g)) {
    assert.ok(
      registry.some((r) => r.file === '.deps/' + match[1]) ||
        match[1] === 'dock/dist/core/index.js',
      match[1],
    )
  }
}
const graph = JSON.stringify({ deps, reverse }, null, 2) + '\n'
const file = 'contracts/dependency-graph.json'
if (process.argv.includes('--write')) writeFileSync(file, graph)
assert.equal(read(file), graph)
console.log(
  registry.length,
  'contracts,',
  Object.keys(pins).length,
  'pinned sources, one World Core',
)
