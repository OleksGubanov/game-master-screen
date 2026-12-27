import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { dependencyIndex, indexFile } from '../scripts/contracts.mjs'
import * as core from '../core.mjs'
const read = (f) => readFileSync(f, 'utf8')
const manifest = JSON.parse(read('module.json'))
test('module, versions, commands and GM factories match the exported surface', () => {
  const pack = JSON.parse(read('package.json')),
    lock = JSON.parse(read('package-lock.json'))
  assert.equal(pack.version, manifest.version)
  assert.equal(lock.version, pack.version)
  assert.equal(lock.packages[''].version, pack.version)
  assert(read('src/deployment.mjs').includes("'" + pack.version + "'"))
  assert(pack.devDependencies.spatialdock.endsWith(manifest.requires.SpatialDock.revision))
  const store = new core.Store(core.empty())
  assert.deepEqual(
    [...store.registry.commands.keys()].sort(),
    Object.keys(manifest.dispatch).sort(),
  )
  const names = []
  core
    .registerObjectCards({
      registerDockType: (meta) => {
        names.push(meta.typeId)
        assert.equal(meta.moduleId, manifest.id)
        assert.deepEqual(meta.supportedSurfaces, ['gm'])
        return { dispose() {} }
      },
    })
    .dispose()
  assert.deepEqual(names, manifest.docks)
  for (const [field, value] of Object.entries(manifest.schema).slice(0, 3))
    assert.equal(store.snapshot()[field], value)
  for (const contract of Object.values(manifest.provides)) {
    assert(existsSync(contract.test))
    for (const key of contract.symbols) {
      if (contract.entry === 'core') assert.equal(typeof core[key], 'function', key)
      else assert(read(manifest.entry.workspace).includes(key), key)
    }
  }
})
test('public dependency and reverse consumer indices match the source tree', () => {
  assert.equal(read(indexFile), dependencyIndex(manifest))
  const index = JSON.parse(read(indexFile))
  const actual = new Set(['undo', 'redo'])
  for (const file of Object.keys(index.imports)) {
    const code = read(file)
    for (const [, key] of code.matchAll(/\.transact\(\s*'([^']+)'/g)) actual.add(key)
    if (file === 'src/draft.mjs') {
      const [, first, second] = code.match(
        /\.transact\(\s*this\.lane === 'layout' \? '([^']+)' : '([^']+)'/,
      )
      actual.add(first)
      actual.add(second)
    }
  }
  assert.deepEqual([...actual].sort(), manifest.transactions.slice().sort())
})
