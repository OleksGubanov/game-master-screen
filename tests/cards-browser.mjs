import { launch } from './launch.mjs'
import { exportCheck } from './export-check.mjs'
import assert from 'node:assert/strict'
const { page: p, errors, close } = await launch()
const A = p.locator('#left'),
  B = p.locator('#right')
const click = (host, name) => host.getByRole('button', { name, exact: true }).first().click()
const menu = (name) =>
  p
    .locator('.popup:visible,.embedded.form:visible')
    .getByText(name, { exact: true })
    .first()
    .click()
const workspace = async (name) => {
  await click(p, 'Сценарий')
  await menu(name)
}
const pick = async (name) => {
  await click(A, 'Выбрать узел')
  await p.locator('.library input[type=search]').fill(name)
  await p.keyboard.press('Enter')
}
const wait = () =>
  p.waitForFunction(() => document.querySelector('.storage').textContent === 'Локальный проект')
try {
  await workspace('Предметы')
  assert.equal(await A.locator('h2').innerText(), 'Меч короля')
  assert.equal(await B.locator('h2').innerText(), 'Меч короля')
  await pick('Медальон')
  assert.equal(await B.locator('h2').innerText(), 'Медальон')
  assert.equal(await B.locator('.card').count(), 2)
  await pick('Меч короля')
  const saved = await exportCheck(p, A, '0', process.env.EXAMPLES && 'sword')
  for (const width of [180, 240, 320, 480, 768, 1200]) {
    await A.locator('.content').evaluate((x, w) => (x.style.width = w + 'px'), width)
    assert(
      await A.locator('.content').evaluate((x) => x.scrollWidth <= x.clientWidth + 1),
      'width ' + width,
    )
    if (width === 180 || width === 1200)
      assert(saved.equals(await exportCheck(p, A)), 'PNG mismatch')
  }
  await click(A, 'Масштаб')
  await A.locator('.zoom input').fill('125')
  assert(saved.equals(await exportCheck(p, A)))
  await exportCheck(p, A, '5')
  console.log('✓ 6 container widths, export invariant at 180/1200 and 125%, print size and pHYs')
  await workspace('Персонажи')
  await B.getByLabel('Представление', { exact: true }).selectOption({ label: 'Боевой лист' })
  const img = (d) => d.locator('.pictures img').first().getAttribute('src')
  const first = await img(B)
  await click(A, 'В бою')
  assert.notEqual(first, await img(A))
  assert.equal(first, await img(B))
  await click(A, 'Сохранить выбор')
  await wait()
  assert.equal(await img(A), await img(B))
  await p.reload()
  await A.locator('.pictures img').waitFor()
  assert.notEqual(first, await img(A))
  await exportCheck(p, A, '1', process.env.EXAMPLES && 'character')
  await A.getByLabel('Представление', { exact: true }).selectOption({ label: 'Портрет' })
  for (const preset of ['2', '3', '4'])
    await exportCheck(p, A, preset, preset === '3' && process.env.EXAMPLES && 'token')
  console.log('✓ follow, different views, saved vs local portrait, all PNG presets')
  await A.locator('.mode').selectOption('classification')
  await click(p, 'Граф')
  await click(p, 'Дерево')
  await click(p, 'Список')
  await click(p, 'Создать тег')
  await p.locator('.form').getByLabel('Имя', { exact: true }).fill('Проверка')
  await menu('Сохранить')
  await p.locator('.catalogue strong').getByText('Проверка').waitFor()
  await click(p, 'Наборы')
  await p.getByLabel('Набор', { exact: true }).selectOption('dnd')
  const start = p.locator('.catalogue .card').first().locator('.tag').first()
  const dest = p.locator('.catalogue .card').last()
  await start.dragTo(dest)
  await p.keyboard.press('Escape')
  await A.getByLabel('Инструмент').selectOption('editor')
  await click(A, '＋ Тег')
  await menu('Проверка')
  await click(A, '＋ Изображение')
  await p.locator('.form input[type=file]').setInputFiles('pwa/icon-192.png')
  await p.getByText('Изображение готово', { exact: true }).waitFor()
  await menu('Сохранить изображение')
  for (const mode of ['url', 'paste']) {
    await click(A, '＋ Изображение')
    const address = p.locator('.form').getByPlaceholder('Адрес картинки', { exact: false })
    if (mode === 'url') {
      await address.fill(new URL('/pwa/icon-192.png', p.url()).href)
      await menu('Загрузить по адресу')
    } else
      await address.evaluate(async (x) => {
        const data = new DataTransfer()
        data.items.add(
          new File([await (await fetch('/pwa/icon-192.png')).blob()], 'clip.png', {
            type: 'image/png',
          }),
        )
        x.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
      })
    await p.locator('.form [data-ready=true]').waitFor()
    await menu('Сохранить изображение')
  }
  await click(A, 'Сохранить')
  await wait()
  assert(
    await A.getByRole('button', { name: 'Сохранить', exact: true }).isDisabled(),
    await p.locator('#toast').textContent(),
  )
  await p.reload()
  await A.locator('.pictures img').first().waitFor()
  assert.equal(await A.locator('.pictures img').count(), 5)
  await A.locator('.tag').filter({ hasText: 'Проверка' }).waitFor()
  await A.locator('.mode').selectOption('design')
  await click(A, 'Меню конструктора')
  await menu('Новый пустой вид…')
  await p.locator('.form input').fill('Общий портрет')
  await menu('Применить')
  await click(A, '＋ Добавить в вид')
  await menu('Показать существующий…')
  await menu('Портреты')
  await click(A, 'Меню конструктора')
  await menu('Сделать вид общим…')
  await menu('Применить')
  await click(A, 'Сохранить')
  await wait()
  assert(
    await A.getByRole('button', { name: 'Сохранить', exact: true }).isDisabled(),
    await p.locator('#toast').textContent(),
  )
  await click(B, 'Библиотека видов')
  await menu('Все виды')
  await menu('Общий портрет')
  await B.locator('.pictures img').waitFor()
  await click(B, 'Выбрать узел')
  await p.locator('.library input[type=search]').fill('Марта')
  await p.keyboard.press('Enter')
  await B.locator('.pictures img').waitFor()
  assert.equal(await B.locator('.card').count(), 1)
  await click(A, 'Просмотр')
  await click(A, 'Другой объект…')
  await p.locator('.library input[type=search]').fill('Бильбо')
  await p.keyboard.press('Enter')
  await A.getByText('Пример · Бильбо').waitFor()
  await p.goto(new URL('/?lab', p.url()).href)
  await A.locator('.actions').waitFor()
  assert.equal(await A.locator('.pictures img').count(), 2)
  assert.deepEqual(errors, [])
  console.log(
    '✓ tags, packs, assignment, file, URL, paste, reload, shared portrait, preview and lab isolation',
  )
} finally {
  await close()
}
