// Проверка материалов аудита c873105. Запускать в репозитории с доступом к двум исходным коммитам.
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')
const base = 'c873105a676793ea000607c29bbf2b8a4fd5d28c'
const owner = '322d7f7fbec66f75875097f047a70a87899a73dc'
const files = new Map(),
  seen = new Set(),
  covered = new Set()
const read = (sha, name) => {
  const key = sha + ':' + name
  if (!files.has(key))
    files.set(key, execFileSync('git', ['show', key], { encoding: 'utf8' }).trimEnd().split('\n'))
  return files.get(key)
}
const count = Object.fromEntries(
  'IMPLEMENTED PARTIAL MISSING INCORRECT ARCHITECTURE_DEVIATION TECH_DEBT REGRESSION UNVERIFIED CONFLICT'
    .split(' ')
    .map((s) => [s, 0]),
)
const fromOwner = { ...count }
let links = 0
for (let n = 1; n <= 7; n++) {
  const text = fs.readFileSync(__dirname + '/matrix-' + n + '.md', 'utf8')
  const definitions = new Map()
  for (const [, id, sha, path, start, end] of text.matchAll(
    /^\[([^\]]+)\]: https:\/\/github\.com\/OleksGubanov\/game-master-screen\/blob\/([0-9a-f]+)\/([^#]+)#L(\d+)(?:-L(\d+))?$/gm,
  )) {
    assert.equal(sha, /^doc[OB]/.test(id) ? owner : base)
    const target = read(sha, path)
    const last = +(end || start)
    assert(+start > 0 && +start <= last && last <= target.length, id + ' ' + path + ' ' + last)
    assert(
      target.slice(+start - 1, last).some((s) => s.trim()),
      id,
    )
    assert(!definitions.has(id), id)
    definitions.set(id, [+start, last])
  }
  for (const line of text.split('\n').filter((s) => s.startsWith('| **'))) {
    const columns = line
      .slice(1, -1)
      .split('|')
      .map((s) => s.trim())
    assert.equal(columns.length, 7, line)
    assert(columns.every((s) => s.length > 0))
    const id = columns[0].match(/^\*\*([A-Z]\d+[a-z]?)\*\*/)[1]
    assert(!seen.has(id), id)
    seen.add(id)
    const st = columns[2].split('<br>')[0]
    assert(Object.hasOwn(count, st), id)
    count[st]++
    if (columns[0].includes('[docO')) fromOwner[st]++
    assert(columns[0].includes('[doc') && columns[4].includes('[code'), id)
    for (const [, key] of line.matchAll(/\]\[((?:doc|code)\w+(?:-\d+)?)\]/g)) {
      assert(definitions.has(key), key)
      links++
      const [a, b] = definitions.get(key)
      for (let i = a; i <= b; i++) covered.add(key.replace(/\d.*$/, '') + i)
    }
  }
}
for (const [key, path, first, last] of [
  ['O', 'docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md', 21, 523],
  ['B', 'docs/GMS_NEXT_AUDIT_BRIEF.md', 75, 343],
]) {
  const lines = read(owner, path)
  for (let i = first; i <= last; i++) {
    if ([83, 228].includes(i) && key === 'O') continue
    if (/^(?:- |\| |\d+\. )/.test(lines[i - 1])) assert(covered.has('doc' + key + i), key + i)
  }
}
console.log({ total: seen.size, links, count, fromOwner })
const index = fs.readFileSync('docs/GMS_NEXT_REQUIREMENTS_MATRIX.md', 'utf8')
for (const [s, n] of Object.entries(count))
  assert(index.includes('| ' + s + ' | ' + n + ' | ' + fromOwner[s] + ' |'), s)
