'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { execFileSync } = require('node:child_process')
const path = require('node:path')
const pkg = require('../package.json')
const lock = require('../package-lock.json')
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
    `Каждый пакет изменений требует новой версии. После ${before} повысьте третье число на 1 или второе на 1 со сбросом третьего. Получено ${after}.`)
}

test('Каждому пакету изменений соответствует следующая версия', () => {
  checkStep('26.9.1', '26.10.0')
  checkStep('26.10.0', '26.10.1')
  checkStep('26.10.1', '27.10.2')
  checkStep('26.10.1', '27.11.0')
  for (const to of ['26.10.1', '26.10.0', '26.10.3', '26.11.1', '27.10.1', '25.11.0', '27.1.0']) {
    assert.throws(() => checkStep('26.10.1', to))
  }
})

if (process.env.GMS_VERSION_BASE) {
  test('Версия повышена относительно предыдущего состояния main', () => {
    const base = process.env.GMS_VERSION_BASE
    const previous = execFileSync('git', ['show', `${base}:package.json`], { cwd: root, encoding: 'utf8' })
    checkStep(JSON.parse(previous).version, pkg.version)
  })
}

test('Номер пакета, приложения, справки и документации совпадает', () => {
  parts(pkg.version)
  assert.equal(lock.version, pkg.version)
  assert.equal(lock.packages[''].version, pkg.version)
  for (const [file, count] of [['index.html', 2], ['src/app.js', 3]]) {
    const text = readFileSync(path.join(root, file), 'utf8')
    const versions = text.match(/\b\d{2}\.\d+\.\d+\b/g)
    assert.deepEqual(versions, Array(count).fill(pkg.version), file)
  }
  for (const file of ['README.md', 'docs/ROADMAP.md', 'docs/ARCHITECTURE.md']) {
    const intro = readFileSync(path.join(root, file), 'utf8').split('\n', 5).join('\n')
    assert.equal(intro.match(/\b\d{2}\.\d+\.\d+\b/)?.[0], pkg.version, file)
  }
  assert.deepEqual(pkg.build.win.target, ['nsis', 'zip'])
  assert.deepEqual(pkg.build.fileAssociations.map(x => x.ext), ['gmadv'])
})
