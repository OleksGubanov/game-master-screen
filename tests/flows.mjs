import { launch } from './launch.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const { page: p, errors, close } = await launch()
const left = p.locator('#left'),
  right = p.locator('#right')
const btn = (x, label) => x.getByRole('button', { name: label, exact: true }).first()
const menu = (label) => p.locator('.popup').getByText(label, { exact: true }).first().click()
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
  await btn(left, 'Создать узел').click()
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
  await btn(left, 'Меню конструктора').click()
  await menu('Новый пустой вид…')
  await p.getByPlaceholder('Название вида').fill('Сводка')
  await menu('Применить')
  await btn(left, '＋ Добавить блок').click()
  await menu('Показать существующий…')
  await menu('Репутация')
  await save()
  await btn(left, 'Просмотр').click()
  assert.equal(await left.locator('.card').count(), 1)
  assert.match(await left.locator('.card').innerText(), /Север/)
  await btn(left, 'Схема').click()
  await btn(left, 'Действия элемента').click()
  await menu('Дублировать вид элемента')
  assert.equal(await left.locator('.card').count(), 2)
  await btn(left, 'Действия элемента').click()
  await menu('Создать копию данных')
  assert.equal(await left.locator('.card').count(), 3)
  await save()
  const saved = await download()
  const n = Object.values(saved.nodes).find((n) => n.blocks[0].fields[0].value === 'Ингвар')
  assert.equal(n.blocks.length, 3)
  assert.equal(n.views[1].root.children[0].target, n.views[1].root.children[1].target)
  assert.notEqual(n.views[1].root.children[0].target, n.views[1].root.children[2].target)
  console.log('✓ scratch node, custom block, dictionary, value, custom view, duplicate view vs data')
  await btn(left, 'Создать узел').click()
  await menu('Из шаблона…')
  await menu('D&D · Герой')
  await p.getByPlaceholder('Имя или название').fill('Лея')
  await menu('Создать')
  await left.getByLabel('Сила', { exact: true }).fill('17')
  await left.getByLabel('Имя', { exact: true }).fill('')
  await btn(left, 'Сохранить').click()
  assert.match(await p.locator('#toast').textContent(), /имя/)
  assert(!(await btn(left, 'Сохранить').isDisabled()))
  await left.getByLabel('Имя', { exact: true }).fill('Лея')
  await save()
  await btn(left, '＋ Событие').click()
  await left.getByLabel('Игровая дата').fill('0999-10-14')
  await btn(left, '＋ Событие').click()
  await left.getByLabel('Игровая дата').last().fill('0800-10-14')
  await btn(left, 'Меню конструктора').click()
  await menu('Вид коллекции…')
  await menu('Хронология')
  await save()
  assert.deepEqual(await left.locator('.timeline .eyebrow').allTextContents(), [
    '0800-10-14',
    '0999-10-14',
    'Без даты',
  ])
  const exported = await download()
  assert.deepEqual(
    Object.values(exported.nodes)
      .find((n) => n.blocks[0].fields[0].value === 'Лея')
      .blocks.filter((b) => b.kind === 'event')
      .map((b) => b.fields[0].value),
    ['0999-10-14', '0800-10-14'],
  )
  console.log('✓ D&D template, invalid save keeps draft, event chronology preserves canonical order')
  await upload({ version: 1 })
  await p
    .locator('#toast')
    .getByText(/Ожидается/)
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
  console.log('✓ validated JSON import and recovery')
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
  await btn(left, 'Отменить').click()
  assert.equal(await left.getByLabel('Имя', { exact: true }).inputValue(), 'Новый NPC')
  assert.deepEqual(errors, [])
  console.log('✓ picker creation, tab draft recovery, cancel')
} finally {
  await close()
}
