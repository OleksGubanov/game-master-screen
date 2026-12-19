'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { readDocument, saveDocument } = require('../src/document')

test('Saving is atomic and rejects stale revisions, invalid data and other extensions', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'gmadv-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const name = 'Первая игра.GMADV'
  const dest = path.join(dir, name)
  // Only the write boundary is under test here. The renderer validates the actual ZIP.
  const bytes = Buffer.concat([Buffer.from('PK\x03\x04'), Buffer.alloc(26)])
  await assert.rejects(saveDocument(dest + '.zip', bytes, null))
  await saveDocument(dest, bytes, null)
  const doc = await readDocument(dest)
  assert.deepEqual(doc.bytes, bytes)
  await assert.rejects(saveDocument(dest, Buffer.alloc(50), doc.version))
  await fs.writeFile(dest, 'external changes')
  await assert.rejects(saveDocument(dest, bytes, doc.version), /изменён/)
  assert.equal(await fs.readFile(dest, 'utf8'), 'external changes')
  assert.deepEqual(await fs.readdir(dir), [name])
})

test('Calendar version and Windows outputs agree', async () => {
  const pkg = require('../package.json')
  assert.match(pkg.version, /^\d{2}\.\d+\.\d+$/)
  for (const name of ['index.html', 'src/app.js']) {
    assert.ok((await fs.readFile(path.join(__dirname,'..',name),'utf8')).includes(pkg.version))
  }
  assert.deepEqual(pkg.build.win.target,['nsis','zip'])
  assert.deepEqual(pkg.build.fileAssociations.map(x=>x.ext),['gmadv'])
})

const { storage, profileMode } = require('../src/storage')

test('Recent documents persist, deduplicate and clear independently of backups', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'screen-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const lib = storage(dir)
  const files = Array.from({ length: 12 }, (_, i) => path.join(dir, String(i), 'Мыс.gmadv'))
  await Promise.all(files.map(file => lib.remember(file)))
  await lib.remember(files[2])
  const { recent } = await storage(dir).list()
  assert.equal(recent.length, 10)
  assert.equal(recent[0].file, files[2])
  assert.equal(new Set(recent.map(x => x.file)).size, 10)
  await lib.forget(recent[0].id)
  await assert.rejects(lib.lookup(recent[0].id, 'recent'))
  assert.equal((await lib.list()).recent.length, 9)
  await lib.forget('all')
  assert.deepEqual((await lib.list()).recent, [])
})

test('Only changes rotate copies, failures preserve the source, paths are independent', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'screen-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const lib = storage(dir)
  const file = path.join(dir, 'Мыс.gmadv')
  const data = i => Buffer.concat([Buffer.from('PK\x03\x04'), Buffer.alloc(24, i)])
  let rev = null
  for (let i = 0; i < 6; i++) rev = await saveDocument(file, data(i), rev, lib.backup)
  assert.equal(await saveDocument(file, data(5), rev, lib.backup), rev)
  await assert.rejects(saveDocument(file, data(6), rev, async () => { throw Error('Нет места') }), /места/)
  assert.deepEqual(await fs.readFile(file), data(5))
  await lib.backup(path.join(dir, 'другой', 'Мыс.gmadv'), data(100))
  await lib.forget('all')
  const { backups } = await storage(dir).list()
  assert.equal(backups.length, 4)
  for (const [i, n] of [100, 4, 3, 2].entries()) {
    const copy = await lib.lookup(backups[i].id, 'backups')
    assert.deepEqual((await readDocument(copy)).bytes, data(n))
  }
  assert.equal((await fs.readdir(path.join(dir, 'Резервные копии'))).length, 4)
  await assert.rejects(saveDocument(file, data(9), rev, async () => {
    await fs.writeFile(file, 'параллельное изменение')
  }), /изменён/)
  assert.equal(await fs.readFile(file, 'utf8'), 'параллельное изменение')
})

test('Installed and portable profiles follow the marker and explicit launch flags', () => {
  assert.equal(profileMode([], null), false)
  assert.equal(profileMode([], 'portable\r\n'), true)
  assert.equal(profileMode([], 'system'), false)
  assert.equal(profileMode(['--portable'], null), true)
  assert.equal(profileMode(['--system-profile'], 'portable'), false)
  assert.throws(() => profileMode([], 'broken'))
})
