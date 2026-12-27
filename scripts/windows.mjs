// Adapted from archive/experiment-consolidation scripts/windows.mjs (GPLv3).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { unzipSync, zipSync } from 'fflate'
import pkg from '../package.json' with { type: 'json' }
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const version = pkg.devDependencies.electron
const file = 'electron-v' + version + '-win32-x64.zip'
const archive = process.env.GMS_ELECTRON_ZIP || 'dist/' + file
if (!process.env.GMS_ELECTRON_ZIP)
  execFileSync(process.platform === 'win32' ? 'curl.exe' : 'curl', [
    '-fsSL',
    '--retry',
    '3',
    '-o',
    archive,
    'https://github.com/electron/electron/releases/download/v' + version + '/' + file,
  ])
const raw = readFileSync(archive)
assert.equal(digest(raw), json('node_modules/electron/checksums.json')[file])
const assets = unzipSync(raw)
const binary = Buffer.from(assets['electron.exe'])
assert.equal(binary.readUInt16LE(0), 0x5a4d)
const pe = binary.readUInt32LE(60)
assert.equal(binary.readUInt32LE(pe), 0x4550)
assert.equal(binary.readUInt16LE(pe + 4), 0x8664)
assets['GMS-Presentation.exe'] = binary
delete assets['electron.exe']
delete assets['resources/default_app.asar']
const revision = json('dist/app/build.json')
assert.equal(revision.version, pkg.version)
assert.equal(revision.electron, version)
const head = existsSync('REVISION')
  ? readFileSync('REVISION', 'utf8').trim()
  : execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
assert.equal(revision.sha, head, 'Rebuild before packaging')
for (const name of [
  'main.cjs',
  'master.cjs',
  'player.cjs',
  'index.html',
  'screen.html',
  'master.js',
  'master.css',
  'package.json',
  'LICENSE',
  'NOTICES.txt',
  'build.json',
]) {
  const bytes = readFileSync('dist/app/' + name)
  assert.ok(bytes.length)
  assets['resources/app/' + name] = bytes
}
for (const name of [
  'LICENSE',
  'LICENSES.chromium.html',
  'icudtl.dat',
  'resources.pak',
  'locales/ru.pak',
  'locales/en-US.pak',
  'ffmpeg.dll',
  'v8_context_snapshot.bin',
])
  assert.ok(assets[name]?.length, name)
assets['START.txt'] = Buffer.from(
  '\uFEFF' +
    readFileSync('docs/WINDOWS.md', 'utf8').replaceAll('\n', '\r\n') +
    '\r\nSHA ' +
    head +
    '\r\n',
)
assets['SHA256SUMS'] = Buffer.from(
  Object.keys(assets)
    .filter((n) => !n.endsWith('/'))
    .sort()
    .map((n) => digest(assets[n]) + '  ' + n + '\n')
    .join(''),
)
mkdirSync('artifacts', { recursive: true })
const dest = 'artifacts/GMS-Presentation-' + pkg.version + '-Windows-x64.zip'
const output = zipSync(assets, { level: 5 })
writeFileSync(dest, output)
const check = unzipSync(readFileSync(dest))
for (const [name, data] of Object.entries(assets))
  assert.equal(digest(check[name]), digest(data), name)
console.log(
  'Windows x64',
  head,
  Object.keys(assets).length,
  'entries verified',
  dest,
  digest(output),
)
