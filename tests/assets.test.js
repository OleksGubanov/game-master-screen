'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { zipSync, strToU8 } = require('fflate')
const { buildSync } = require('esbuild')
const { outputFiles } = buildSync({
  entryPoints: ['studio/data/importMedia.ts'],
  loader: { '.ogg': 'dataurl', '.webp': 'dataurl' },
  write: false,
  bundle: true,
  platform: 'node',
  format: 'esm',
})
const media = import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
)
test('05 · ZIP сохраняет вложенность и пустые папки, отбрасывает неверные пути и проекты', async () => {
  const { readZip } = await media
  const data = strToU8('sample')
  const valid = zipSync({ 'Каталог/': new Uint8Array(), 'Каталог/Лист.webp': data })
  assert.deepEqual(readZip(valid).result['Каталог/Лист.webp'], data)
  for (const path of ['../a', '/a', 'a/../b', 'C:/a', 'format', 'book.gmsdesk', '__proto__']) {
    assert.throws(() => readZip(zipSync({ [path]: data })))
  }
  assert.throws(() => readZip(valid, 1))
  assert.throws(() => readZip(valid.slice(0, -4)))
  const bad = zipSync({ 'x.wav': data }, { level: 0 })
  bad[35] ^= 1
  assert.throws(() => readZip(bad))
})
