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
