'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { execFileSync } = require('node:child_process')
const path = require('node:path')
const pkg = require('../package.json')
const lock = require('../package-lock.json')
const { classify, changesSince } = require('./changes.cjs')
const root = path.join(__dirname, '..')

function parts(version) {
  assert.match(version, /^\d{2}\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
  return version.split('.').map(Number)
}

function checkStep(before, after) {
  const [year, release, patch] = parts(before)
  const [nextYear, nextRelease, nextPatch] = parts(after)
  const fix = nextRelease === release && nextPatch === patch + 1
  const update = nextRelease === release + 1 && nextPatch === 0
  assert.ok(nextYear >= year && (fix || update),
    `Изменение поставки требует новой версии. После ${before} повысьте третье число на 1 или второе на 1 со сбросом третьего. Получено ${after}.`)
}

function checkPackage(paths, before, after, base) {
  if (classify(paths, base) === 'product') checkStep(before, after)
  else assert.equal(after, before, 'Документация и внутренние проверки сохраняют версию')
}

test('Только изменение поставки в main требует следующей версии', () => {
  const docs = ['AGENTS.md', 'VERSIONING.md', 'docs/DESIGN.md', 'docs/confluence/map.jpg']
  const internal = [...docs, 'tests/version.test.js', '.github/workflows/check.yml']
  assert.equal(classify(docs), 'docs')
  assert.equal(classify(internal), 'internal')
  checkPackage(docs, '26.16.2', '26.16.2')
  checkPackage(internal, '26.16.2', '26.16.2')
  assert.throws(() => checkPackage(docs, '26.16.2', '26.16.3'))
  for (const path of ['studio/main.tsx', 'studio/main.cjs', 'studio/data/io.ts', 'package.json', 'package-lock.json',
    'studio/build.mjs', 'portable.cjs', 'LICENSE', 'unknown']) {
    const paths = [...internal, path]
    assert.equal(classify(paths), 'product')
    assert.throws(() => checkPackage(paths, '26.16.2', '26.16.2'))
    checkPackage(paths, '26.16.2', '26.16.3')
    checkPackage(paths, '26.16.2', '26.17.0')
  }
})

test('Настройки редактора и версий инструментов сохраняют номер', () => {
  const paths = ['.vscode/tasks.json', '.vscode/settings.json', '.node-version', '.python-version']
  for (const file of paths) assert.equal(classify([file]), 'internal', file)
  checkPackage(paths, '26.19.1', '26.19.1')
  assert.throws(() => checkPackage(paths, '26.19.1', '26.19.2'))
  for (const file of ['.vscode-extra/tasks.json', '.node-version.bak', 'studio/main.tsx']) {
    assert.equal(classify([...paths, file]), 'product', file)
  }
})

test('Сравнение с Git исключает только настройки инструментов корневого пакета', t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'gms-version-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim()
  const write = (file, data) => writeFileSync(path.join(dir, file), JSON.stringify(data))
  mkdirSync(path.join(dir, 'tests'))
  const script = path.join(dir, 'tests/changes.cjs')
  copyFileSync(require.resolve('./changes.cjs'), script)
  const changes = require(script)
  const manifest = { version: '26.19.1', dependencies: { lib: '1' } }
  const dep = { version: '1', engines: { node: '>=20' } }
  const locked = (root, lib = dep) => ({ lockfileVersion: 3, packages: { '': root, 'node_modules/lib': lib } })
  git('init', '-q')
  write('package.json', manifest)
  write('package-lock.json', locked(manifest))
  git('add', 'package.json', 'package-lock.json')
  const base = git('write-tree')
  const kind = () => changes.classify(changes.changesSince(base), base)
  const engines = { node: '24.18.0', npm: '11.16.0' }
  const pinned = { ...manifest, engines, packageManager: 'npm@11.16.0' }
  write('package.json', { packageManager: pinned.packageManager, ...manifest })
  assert.equal(kind(), 'internal')
  write('package.json', pinned)
  write('package-lock.json', locked({ ...manifest, engines }))
  assert.equal(kind(), 'internal')
  assert.equal(changes.classify([...changes.changesSince(base), 'studio/main.tsx'], base), 'product')
  for (const extra of [
    { dependencies: { lib: '2' } }, { devDependencies: { tool: '1' } },
    { scripts: { build: 'new-build' } }, { build: { files: ['studio/**'] } },
    { main: 'studio/main.cjs' }, { version: '26.19.2' },
  ]) {
    write('package.json', { ...pinned, ...extra })
    assert.equal(kind(), 'product', Object.keys(extra)[0])
  }
  write('package.json', manifest)
  write('package-lock.json', locked(pinned))
  assert.equal(kind(), 'internal')
  for (const data of [
    locked({ ...pinned, dependencies: { lib: '2' } }),
    locked(pinned, { ...dep, version: '2' }),
    locked(pinned, { ...dep, engines }),
    locked(pinned, { ...dep, packageManager: 'npm@11.16.0' }),
  ]) {
    write('package-lock.json', data)
    assert.equal(kind(), 'product')
  }
  writeFileSync(path.join(dir, 'package-lock.json'), '{')
  assert.equal(kind(), 'product')
  rmSync(path.join(dir, 'package-lock.json'))
  assert.equal(kind(), 'product')
})

test('У выпуска программы допустим только один шаг номера', () => {
  checkStep('26.9.1', '26.10.0')
  checkStep('26.10.0', '26.10.1')
  checkStep('26.10.1', '27.10.2')
  checkStep('26.10.1', '27.11.0')
  assert.throws(() => checkStep('26.18.0', '26.19.1'))
  for (const to of ['26.10.1', '26.10.0', '26.10.3', '26.11.1', '27.10.1', '25.11.0', '27.1.0']) {
    assert.throws(() => checkStep('26.10.1', to))
  }
})

if (process.env.GMS_VERSION_BASE) {
  test('Версия соответствует составу изменений относительно main', () => {
    const base = process.env.GMS_VERSION_BASE
    const previous = execFileSync('git', ['show', `${base}:package.json`], { cwd: root, encoding: 'utf8' })
    checkPackage(changesSince(base), JSON.parse(previous).version, pkg.version, base)
  })
}

test('Номер пакета, приложения, справки и документации совпадает', () => {
  parts(pkg.version)
  assert.equal(lock.version, pkg.version)
  assert.equal(lock.packages[''].version, pkg.version)
  assert.deepEqual(pkg.engines, lock.packages[''].engines)
  assert.equal(pkg.packageManager, 'npm@' + pkg.engines.npm)
  assert.equal(readFileSync(path.join(root, '.node-version'), 'utf8').trim(), pkg.engines.node)
  assert.equal(pkg.main, pkg.build.directories.app + '/main.cjs')
  assert.equal(pkg.build.fileAssociations, undefined)
  assert.match(pkg.scripts.build, /--publish never$/)
  checkStep('26.19.1', '26.20.0')
  for (const file of ['README.md', 'docs/ROADMAP.md', 'docs/ARCHITECTURE.md']) {
    const intro = readFileSync(path.join(root, file), 'utf8').split('\n', 5).join('\n')
    assert.equal(intro.match(/\b\d{2}\.\d+\.\d+\b/)?.[0], pkg.version, file)
  }
  assert.deepEqual(pkg.build.win.target, ['nsis', 'zip'])
})

test('CI может собирать артефакты без права публикации', () => {
  const workflow = readFileSync(path.join(root, '.github/workflows/check.yml'), 'utf8')
  assert.match(workflow, /contents: read/)
  assert.doesNotMatch(workflow, /contents: write|write-all|gh release|git push|GITHUB_TOKEN/)
  for (const script of ['tests/studio.py', 'tests/studio-fusion.py', 'tests/windows.ps1']) {
    assert.ok(workflow.includes(script), script)
  }
})
