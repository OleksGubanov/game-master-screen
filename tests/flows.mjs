import { launch } from './launch.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const { page: p, errors, close } = await launch()
const left = p.locator('#left'),
  right = p.locator('#right')
const btn = (x, label) => x.getByRole('button', { name: label, exact: true }).first()
const menu = (label) =>
  p
    .locator('.popup:visible,.embedded.form:visible')
    .getByText(label, { exact: true })
    .first()
    .click()
const waitWrite = () =>
  p.waitForFunction(() => document.querySelector('.storage').textContent === 'Локальный проект')
const save = async () => {
  await btn(left, 'Сохранить').click()
  await waitWrite()
  assert(await btn(left, 'Сохранить').isDisabled(), await p.locator('#toast').textContent())
}
async function download() {
  await btn(p, 'Проект ···').click()
  const pending = p.waitForEvent('download')
  await menu('Экспорт JSON')
  const download = await pending
  return JSON.parse(await readFile(await download.path(), 'utf8'))
}
async function upload(data) {
  await btn(p, 'Проект ···').click()
  const pending = p.waitForEvent('filechooser')
  await menu('Импорт JSON')
  await (
    await pending
  ).setFiles({
    name: 'case.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
}
p.on('dialog', (d) => d.accept())
try {
  await left.locator('.mode').selectOption('editor')
  await btn(left, 'Меню узла').click()
  await menu('Создать узел')
  await menu('Пустой узел')
  await p.getByPlaceholder('Имя или название').fill('Ингвар')
  await menu('Создать')
  await btn(left, '＋ Добавить блок').click()
  await menu('Новый блок…')
  await p.getByPlaceholder('Название блока').fill('Репутация')
  await menu('Применить')
  await btn(left, '＋ Добавить поле').click()
  await menu('Новое поле…')
  await p.getByPlaceholder('Название поля').fill('Фракция')
  await p.getByLabel('Тип поля').selectOption('term')
  await p.getByLabel('Словарь', { exact: true }).selectOption('')
  await p.getByPlaceholder('Название словаря').fill('Кланы')
  await menu('Добавить')
  await btn(left, 'Выбрать · Кланы').click()
  await p.locator('.library input').fill('Север')
  await menu('＋ Создать')
  await menu('Применить')
  await save()
  await btn(left, '‹ Узел').click()
  await left.locator('.mode').selectOption('design')
  await left.getByLabel('Представление', { exact: true }).selectOption({ index: 1 })
  await btn(left, 'Меню конструктора').click()
  await menu('Новый пустой вид…')
  await p.getByPlaceholder('Название вида').fill('Сводка')
  await menu('Применить')
  await btn(left, '＋ Добавить в вид').click()
  await menu('Показать существующий…')
  await menu('Репутация')
  await save()
  await btn(left, 'Просмотр').click()
  assert.equal(await left.locator('.card').count(), 1)
  assert.match(await left.locator('.card').innerText(), /Север/)
  await btn(left, 'Вид').click()
  await btn(left, 'Действия элемента').click()
  await menu('Дублировать вид элемента')
  assert.equal(await left.locator('.card').count(), 2)
  await btn(left, 'Действия элемента').click()
  assert.equal(await p.getByText('Создать копию данных', { exact: true }).count(), 0)
  await p.keyboard.press('Escape')
  await save()
  const saved = await download()
  const n = Object.values(saved.nodes).find((n) => n.blocks[0].fields[0].value === 'Ингвар')
  assert.equal(n.blocks.length, 3)
  assert.equal(n.views[1].root.children[0].target, n.views[1].root.children[1].target)
  assert.equal(n.views[1].root.children.length, 2)
  console.log(
    '✓ scratch node, custom block, dictionary, value, custom view, duplicate slot without data mutation',
  )
  await left.locator('.mode').selectOption('editor')
  await btn(left, 'Меню узла').click()
  await menu('Создать узел')
  await menu('Из шаблона…')
  await menu('D&D · Герой')
  await p.getByPlaceholder('Имя или название').fill('Лея')
  await menu('Создать')
  await left.getByLabel('Сила', { exact: true }).fill('17')
  await left.getByLabel('Имя', { exact: true }).fill('')
  assert(await btn(left, 'Сохранить').isEnabled())
  await left.getByLabel('Имя', { exact: true }).fill('Лея')
  await save()
  await btn(left, '＋ Добавить блок').click()
  await menu('＋ Событие')
  await left.getByLabel('Игровое время').fill('Перед рассветом')
  await btn(left, '＋ Добавить блок').click()
  await menu('＋ Событие')
  await left.getByLabel('Игровое время').last().fill('Через час')
  await save()
  await left.locator('.mode').selectOption('design')
  await left.getByLabel('Представление', { exact: true }).selectOption({ index: 1 })
  await btn(left, 'Меню конструктора').click()
  await menu('Вид коллекции…')
  await menu('Хронология')
  await save()
  await left.locator('.mode').selectOption('editor')
  assert.deepEqual(
    await left
      .locator('.record textarea[aria-label="Игровое время"]')
      .evaluateAll((xs) => xs.map((x) => x.value)),
    ['Перед рассветом', 'Через час'],
  )
  const exported = await download()
  assert.deepEqual(
    Object.values(exported.nodes)
      .find((n) => n.blocks[0].fields[0].value === 'Лея')
      .blocks.find((b) => b.role === 'journal')
      .records.map((b) => b.fields[0].value),
    ['Перед рассветом', 'Через час'],
  )
  console.log(
    '✓ D&D template, optional name keeps draft, event chronology preserves canonical order',
  )
  await upload({ version: 1 })
  await p
    .locator('#toast')
    .getByText(/Ожидается|Неподдерживаемая/)
    .waitFor()
  assert.equal(await left.getByLabel('Сила', { exact: true }).inputValue(), '17')
  const pending = p.waitForEvent('load')
  await upload(saved)
  await pending
  await left.waitFor()
  await btn(right, 'Выбрать узел').click()
  await p.locator('.library input').fill('Лея')
  assert.equal(await p.locator('.result').count(), 0)
  await p.locator('.library input').fill('Ингвар')
  await p.keyboard.press('Enter')
  assert.equal(await right.locator('h2').innerText(), 'Ингвар')
  assert.equal(await left.locator('.mode').inputValue(), 'design')
  await left.locator('.mode').selectOption('editor')
  console.log('✓ validated JSON import and recovery, design context restored')
  await btn(left, 'Выбрать узел').click()
  await p.locator('.library input').fill('Новый NPC')
  await menu('＋ Создать')
  await menu('Пустой узел')
  await menu('Создать')
  assert.equal(await left.getByLabel('Имя', { exact: true }).inputValue(), 'Новый NPC')
  await left.getByLabel('Имя', { exact: true }).fill('Новый черновик')
  await waitWrite()
  await p.reload()
  assert.equal(await left.getByLabel('Имя', { exact: true }).inputValue(), 'Новый черновик')
  await btn(left, 'Команды черновика').click()
  await menu('Отменить изменения черновика')
  assert.equal(await left.getByLabel('Имя', { exact: true }).inputValue(), 'Новый NPC')
  assert.deepEqual(errors, [])
  console.log('✓ picker creation, tab draft recovery, cancel')
  // Recreate a database written before foundation metadata existed.
  await p.evaluate(async () => {
    const { classicSeed } = await import('/core.mjs')
    const data = classicSeed()
    const req = indexedDB.open('nexus-foundation')
    const db = await new Promise((res, rej) => {
      req.onsuccess = () => res(req.result)
      req.onerror = () => rej(req.error)
    })
    const tx = db.transaction([...db.objectStoreNames], 'readwrite')
    for (const key of ['categories', 'domains', 'nodes', 'templates']) {
      const table = tx.objectStore(key)
      table.clear()
      for (const item of Object.values(data[key])) table.put(item, item.id)
    }
    const { version, projectId, start } = data
    tx.objectStore('meta').put({ version, projectId, start, journal: [] }, 'project')
    await new Promise((res, rej) => {
      tx.oncomplete = res
      tx.onerror = () => rej(tx.error)
    })
    db.close()
  })
  await p.reload()
  await left.locator('.record').waitFor()
  assert.equal(await left.getByLabel('Игровое время').inputValue(), '0842-06-12')
  assert.equal(await left.locator('.record .chip:not(.tray .chip)').count(), 3)
  const migrated = await download()
  assert.equal(migrated.foundation, 26)
  const recordId = migrated.nodes[migrated.start[0]].blocks[3].records[0].id
  await p.reload()
  await left.locator('.record').waitFor()
  assert.equal(await left.locator('.record').getAttribute('data-record'), recordId)
  const invalid = structuredClone(migrated)
  invalid.nodes[invalid.start[0]].blocks.push(invalid.nodes[invalid.start[1]].blocks[1])
  await upload(invalid)
  await p
    .locator('#toast')
    .getByText(/занята/)
    .waitFor()
  assert.equal(await left.locator('.record').getAttribute('data-record'), recordId)
  assert.deepEqual(errors, [])
  console.log(
    '✓ IndexedDB upgrade and reload with all legacy links, invalid role import preserves project',
  )
} finally {
  await close()
}
