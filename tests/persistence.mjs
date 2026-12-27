import { launch } from './launch.mjs'
import assert from 'node:assert/strict'

const { page: p, close, errors } = await launch()
const button = (selector, label) =>
  p.locator(selector).getByRole('button', { name: label, exact: true }).first()
const ready = () =>
  p.waitForFunction(() => document.querySelector('.storage')?.textContent === 'Локальный проект')
const name = p.locator('#left').getByLabel('Имя', { exact: true })
try {
  await ready()
  const old = await name.inputValue()
  const hp = p.locator('#right .health strong').last()
  const before = await hp.innerText()
  await name.fill('Восстановлено')
  await ready()
  await p.evaluate(() => {
    const begin = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (tables, mode, ...opts) {
      const tx = begin.call(this, tables, mode, ...opts)
      if (mode === 'readwrite' && tables.includes('nodes')) {
        IDBDatabase.prototype.transaction = begin
        queueMicrotask(() => tx.abort())
      }
      return tx
    }
  })
  await button('#left', 'Сохранить').click()
  await p.locator('.storage').getByText('Ошибка записи').waitFor()
  assert.equal(
    await p.evaluate(async () => {
      const { database } = await import('/src/storage.mjs')
      const { nameOf } = await import('/core.mjs')
      const { data } = await (await database()).load()
      return nameOf(data.nodes[data.start[0]])
    }),
    old,
  )
  await button('#right', '− Стресс').click()
  await ready()
  const after = await hp.innerText()
  assert.notEqual(after, before)
  await p.reload()
  assert.equal(await name.inputValue(), 'Восстановлено')
  assert.equal(await hp.innerText(), after)
  assert.deepEqual(errors, [])
  console.log(
    '✓ aborted IndexedDB transaction preserves previous project, next write repairs the complete snapshot',
  )
} finally {
  await close()
}
