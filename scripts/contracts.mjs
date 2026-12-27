// Index static ESM imports and their reverse edges. The generated SDK is a leaf.
// This branch is a module, so internal file cycles are visible separately from
// module-to-module contracts. Fail on a dependency from core into a DOM file.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { posix as path } from 'node:path'
import { pathToFileURL } from 'node:url'
const read = (path) => readFileSync(path, 'utf8')
export const indexFile = 'docs/audit/26.8.0/dependencies.json'
export function dependencyIndex(manifest) {
  const sources = [
    'core.mjs',
    'demo.mjs',
    'demo-host.mjs',
    'demo-data.mjs',
    'spatial-host.mjs',
    ...readdirSync('src')
      .filter((f) => f.endsWith('.mjs'))
      .map((f) => 'src/' + f),
  ]
  const files = new Set([...sources, 'spatial-sdk.mjs'])
  const consumers = {}
  const imports = {}
  const dom = new Set()
  for (const file of sources.sort()) {
    const code = read(file)
    if (/\b(?:document|window|localStorage|sessionStorage|indexedDB)\s*[.[]/.test(code))
      dom.add(file)
    const paths = [...code.matchAll(/(?:from\s+|import\s*)['"]([^'"]+\.mjs)['"]/g)]
    imports[file] = [...new Set(paths.map(([, p]) => path.join(path.dirname(file), p)))].sort()
    for (const dep of imports[file]) {
      if (!files.has(dep)) throw Error(file + ' imports ' + dep)
      ;(consumers[dep] ??= []).push(file)
    }
  }
  function closure(file, found = new Set()) {
    if (!found.has(file)) {
      found.add(file)
      for (const dep of imports[file] ?? []) closure(dep, found)
    }
    return found
  }
  const core = [...closure(manifest.entry.core)].sort()
  for (const file of core)
    if (dom.has(file) || file === manifest.entry.workspace) throw Error('DOM in core ' + file)
  const cycles = [],
    seen = new Set()
  for (const file of sources) {
    if (seen.has(file)) continue
    const component = [...closure(file)].filter((x) => closure(x).has(file)).sort()
    for (const f of component) seen.add(f)
    if (component.length > 1) cycles.push(component)
  }
  const contracts = {}
  for (const [key, c] of Object.entries(manifest.provides))
    for (const name of c.consumers) (contracts[name] ??= []).push(key)
  return JSON.stringify({ core, cycles, imports, consumers, contracts }, null, 2) + '\n'
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeFileSync(indexFile, dependencyIndex(JSON.parse(read('module.json'))))
