import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const editor = (scope) => scope.getByRole('textbox', { name: 'Текст полотна' })
const waitSaved = async (page) => {
  await page.keyboard.press('Control+s')
  await expect(page.locator('.save-state')).toHaveText('Сохранено')
}
async function newCanvas(page, title = 'Новая глава') {
  await button(page, 'Новое полотно').click()
  await page.getByLabel('Название полотна', { exact: true }).fill(title)
  await button(page, 'Создать полотно').click()
  await expect(page.locator('.sc-title')).toHaveText(title)
  await editor(page).click()
}
async function download(page) {
  await button(page, 'Проект').click()
  const ready = page.waitForEvent('download')
  await button(page, 'Скачать проект').click()
  return JSON.parse(await readFile(await (await ready).path(), 'utf8'))
}
async function importFile(page, doc) {
  await button(page, 'Проект').click()
  const pick = page.waitForEvent('filechooser')
  await button(page, 'Открыть файл').click()
  await (
    await pick
  ).setFiles({
    name: 'test.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(doc)),
  })
}
const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const messages = []
  errors.set(page, messages)
  page.on('pageerror', (e) => messages.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') messages.push(m.text().slice(0, 300))
  })
  await page.goto('/')
  await expect(editor(page)).toBeVisible()
})
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]))

test('S02 S05 S07 S13 S15 selection → real Cards edit → live view → targeted undo → reload', async ({
  page,
}) => {
  await newCanvas(page)
  await page.keyboard.type('Keeper')
  await page.keyboard.press('Shift+Home')
  await button(page, 'Ссылка · Ctrl+K').click()
  await expect(page.getByLabel('Имя нового узла')).toHaveValue('Keeper')
  await button(page, 'Создать узел и ссылку').click()
  const link = editor(page).locator('.sc-link')
  await expect(link).toHaveText('Keeper')
  await page.keyboard.press('Control+z')
  await expect(link).toHaveCount(0)
  await expect(editor(page)).toHaveText('Keeper')
  await page.keyboard.press('Control+y')
  await expect(link).toHaveText('Keeper')
  await link.locator('.sc-more').click()
  await page.getByLabel('Вид', { exact: true }).selectOption('wide')
  await button(page, 'Применить').click()
  await link.locator('.sc-jump').click()
  const dialog = page.locator('dialog')
  const name = dialog.getByLabel('Имя', { exact: true })
  await name.fill('Смотритель')
  const summary = dialog.getByLabel('Описание', { exact: true })
  await summary.fill('Хранит ключ от маяка')
  await summary.press('Control+s')
  await expect(link).toContainText('Хранит ключ от маяка')
  await expect(link).toContainText('Смотритель')
  await button(page, 'Закрыть окно').click()
  await expect(dialog).toHaveCount(0)
  await button(page, 'Отменить · Ctrl+Z').click()
  await expect(link).toHaveText('Смотритель')
  await button(page, 'Отменить · Ctrl+Z').click()
  await expect(editor(page)).toHaveText('Keeper')
  await button(page, 'Мир').click()
  await expect(button(page, 'Вставить · Смотритель')).toBeVisible()
  await waitSaved(page)
  await page.reload()
  await expect(editor(page)).toHaveText('Keeper')
  await button(page, 'Вставить · Смотритель').click()
  await expect(link).toHaveText('Смотритель')
})

test('S01 long paste is plain text, headings, list, bold, search, section moves and reload', async ({
  page,
}) => {
  await newCanvas(page)
  const ed = editor(page)
  await ed.pressSequentially('Intro')
  await page.keyboard.press('Shift+Home')
  await page.keyboard.press('Control+b')
  await page.getByLabel('Стиль текста').selectOption('h2')
  await expect(ed.locator('h2 strong')).toHaveText('Intro')
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.insertText('Первая подсказка')
  await button(page, 'Маркированный список').click()
  await expect(ed.locator('ul li')).toContainText('Первая подсказка')
  await button(page, 'Добавить фрагмент').click()
  await button(page, 'Добавить · Заметка').click()
  await ed.evaluate((node) => {
    const data = new DataTransfer()
    data.setData('text/html', '<img src=x onerror=alert(1)><script>throw 1</script>')
    data.setData(
      'text/plain',
      ('Старый маяк ' + 'Волна '.repeat(18) + '\n').repeat(550) + 'Последний фрагмент',
    )
    node.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    )
  })
  await expect(ed.locator('p')).toHaveCount(552)
  await expect(ed.locator('img,script')).toHaveCount(0)
  await page.keyboard.press('Control+f')
  await page.getByRole('textbox', { name: 'Найти на полотне', exact: true }).fill('последний')
  await expect(page.locator('.sc-popup')).toContainText('1 из 1')
  await page.keyboard.press('Escape')
  const note = ed.locator('[data-kind=note]')
  await note.locator('button.sc-handle').click()
  await page.getByLabel('Группа', { exact: true }).fill('Пристань')
  await button(page, 'Применить').click()
  await note.locator('button.sc-handle').click()
  await button(page, 'Фрагмент выше').click()
  await waitSaved(page)
  await page.reload()
  await expect(ed.locator('section').first()).toHaveAttribute('data-kind', 'note')
  await expect(ed.locator('p')).toHaveCount(552)
  await expect(ed.locator('.sc-kind').first()).toContainText('Пристань')
})

test('S03 S04 S06 S08 S09 context menu, existing link, author label, rename and missing target repair', async ({
  page,
}) => {
  const ed = editor(page)
  await ed.locator('.sc-link[data-kind=node]').first().click({ button: 'right' })
  const alias = page.getByLabel('Подпись', { exact: true })
  await alias.fill('Капитан')
  await button(page, 'Применить').click()
  await expect(ed.locator('.sc-link[data-kind=node]').first()).toHaveText('Капитан')
  await ed.locator('.sc-link[data-kind=node] .sc-more').first().click()
  await button(page, 'Убрать ссылку').click()
  await expect(ed).toContainText('Капитан')
  await button(page, 'Мир').click()
  await button(page, 'Вставить · Мара Вест').click()
  await button(page, 'Вставить · Вид на маяк').click()
  await button(page, 'Вставить · Бухта Трёх Скал').click()
  await expect(ed.locator('[data-kind=media]')).toHaveCount(2)
  await expect(ed.locator('[data-kind=map]')).toHaveCount(2)
  const before = await download(page)
  await ed.locator('[data-kind=scene] .sc-jump').click()
  await expect(page.locator('.sc-title')).toHaveText('Затонувшая часовня')
  expect((await download(page)).world).toEqual(before.world)
  const item = Object.values(before.world.nodes).find(
    (n) => n.blocks[0].fields[0].value === 'Мара Вест',
  )
  delete before.world.nodes[item.id]
  page.once('dialog', (d) => d.accept())
  await importFile(page, before)
  const lost = ed.locator('.sc-link[data-kind=missing]')
  await expect(lost).toHaveText('Цель недоступна')
  await lost.locator('.sc-more').click()
  await page.getByLabel('Цель', { exact: true }).selectOption({ label: 'Карточка · Оррин' })
  await button(page, 'Применить').click()
  await expect(lost).toHaveCount(0)
  await expect(ed.locator('[data-kind=node]')).toHaveCount(2)
})

test('S10 S11 S15 real DockRenderer resize, editor replacement, independent pages, draft, close and restart', async ({
  page,
}) => {
  await button(page, 'Черновик').click()
  await page.getByLabel('Черновик дока').fill('Север')
  await button(page, 'Увеличить').click()
  await button(page, 'Второй док').click()
  const slots = page.locator('.scenario-slot')
  await expect(slots).toHaveCount(2)
  const left = slots.nth(0),
    right = slots.nth(1)
  const sc = left.locator('.sc-scroll')
  await sc.evaluate((n) => (n.scrollTop = 270))
  await button(right, 'Панель навигации').click()
  await button(right, 'Открыть полотно · Остров чаек').click()
  await button(right, 'Панель навигации').click()
  await button(right, 'Черновик').click()
  await right.getByLabel('Черновик дока').fill('Юг')
  await button(right, 'Скрыть панель').click()
  await button(right, 'Читать').click()
  await button(right, 'Уменьшить').click()
  await button(right, 'Редактировать').click()
  await expect(button(right, 'Масштаб 100%')).toHaveText('100%')
  await expect(button(left, 'Масштаб 100%')).toHaveText('110%')
  const area = page.locator('.sd-area').nth(1)
  const edge = area.locator('.sd-edge[data-edge=left]').first()
  const initial = await edge.boundingBox()
  await page.mouse.move(initial.x + 3, initial.y + 125)
  await page.mouse.down()
  await page.mouse.move(initial.x + 85, initial.y + 125, { steps: 8 })
  await page.mouse.up()
  await expect.poll(async () => (await edge.boundingBox()).x).toBeGreaterThan(initial.x + 50)
  await expect(right.locator('.sc-title')).toHaveText('Остров чаек')
  await area.locator('[data-action=selector]').first().click()
  await page.locator('.sd-popup [data-content="gms.scenario.catalog"]').click()
  await expect(page.locator('.host-catalog')).toBeVisible()
  await area.locator('[data-action=selector]').first().click()
  await page.locator('.sd-popup [data-content="gms.scenario"]').click()
  await expect(right.locator('.sc-title')).toHaveText('Остров чаек')
  await area.locator('[data-action=menu]').first().click()
  await page.getByRole('menuitem', { name: /Закрыть док/ }).click({ timeout: 3000 })
  await expect(slots).toHaveCount(1)
  await button(page, 'Отменить раскладку · Ctrl+Alt+Z').click()
  await expect(slots).toHaveCount(2)
  await waitSaved(page)
  await page.reload()
  await expect(slots).toHaveCount(2)
  await expect(left.locator('.sc-title')).toHaveText('Маяк в тумане')
  await expect(right.locator('.sc-title')).toHaveText('Остров чаек')
  await expect.poll(() => sc.evaluate((n) => n.scrollTop)).toBeGreaterThan(200)
  for (const [slot, draft] of [
    [left, 'Север'],
    [right, 'Юг'],
  ]) {
    if (!(await slot.getByLabel('Черновик дока').isVisible()))
      await button(slot, 'Панель навигации').click()
    await expect(slot.getByLabel('Черновик дока')).toHaveValue(draft)
  }
})
test('S11 S12 reject invalid import, persist drafts on quota failure and retry', async ({
  page,
}) => {
  await waitSaved(page)
  await page.evaluate(() => {
    const orig = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      const request = orig.apply(this, args)
      if (this.name === 'projects') this.transaction.abort()
      return request
    }
    window.restoreStorage = () => {
      IDBObjectStore.prototype.put = orig
    }
  })
  await newCanvas(page, 'Спасение')
  await page.keyboard.insertText('Содержимое не теряется')
  await expect(page.locator('.save-state')).toHaveText('Повторить запись')
  await expect(editor(page)).toHaveText('Содержимое не теряется')
  await page.evaluate(() => window.restoreStorage())
  await waitSaved(page)
  await importFile(page, { version: 45 })
  await expect(page.locator('#notice')).toContainText('Проект не открыт')
  await waitSaved(page)
  await page.reload()
  await expect(editor(page)).toHaveText('Содержимое не теряется')
})
test('S14 projection excludes all non-granted text and labels even across an open preview', async ({
  page,
}) => {
  await page.locator('button.sc-handle').first().click()
  await page.getByLabel('Доступ к тексту').selectOption('players')
  await button(page, 'Применить').click()
  await button(page, 'Проект').click()
  await button(page, 'Текст для игроков').click()
  const read = page.locator('dialog pre')
  await expect(read).toContainText('Прибытие в бухту')
  await expect(read).not.toContainText('Дом смотрителя')
  await expect(read).not.toContainText('бухту Трёх Скал')
  await expect(read).not.toContainText('Мара Вест')
  await expect(read).not.toContainText('линзу')
})
test('S10 shared Tiptap steps preserve remote cursor in repeated text, no duplicate input', async ({
  page,
}) => {
  await newCanvas(page)
  await page.keyboard.type('abc abc abc')
  await page.keyboard.press('Control+ArrowLeft')
  await page.keyboard.press('Control+ArrowLeft')
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => page.evaluate(() => getSelection().anchorOffset)).toBe(5)
  await button(page, 'Второй док').click()
  const scopes = page.locator('.scenario-slot')
  const target = scopes.last()
  await button(target, 'Панель навигации').click()
  await button(target, 'Открыть полотно · Новая глава').click()
  await editor(target).click()
  await page.keyboard.press('Control+ArrowLeft')
  await page.keyboard.press('Control+ArrowLeft')
  await expect.poll(() => page.evaluate(() => getSelection().anchorOffset)).toBe(4)
  // Let the native selectionchange reach ProseMirror before the next input task.
  await page.evaluate(
    () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
  await page.keyboard.insertText('abc ')
  const left = scopes.first()
  await expect(editor(left)).toHaveText('abc abc abc abc')
  const doc = await download(page)
  const c = doc.contexts.main
  expect(c.pages[c.target].write.selection.anchor).toBe(11)
  await button(target, 'Отменить · Ctrl+Z').click()
  await expect(editor(left)).toHaveText('abc abc abc')
})
test('S10 S11 closed instance can be restored even after history is gone', async ({ page }) => {
  await button(page, 'Черновик').click()
  await page.getByLabel('Черновик дока').fill('На потом')
  await button(page, 'Второй док').click()
  await page.locator('.sd-area').first().locator('[data-action=menu]').first().click()
  await page.getByRole('menuitem', { name: /Закрыть док/ }).click()
  await expect(editor(page)).toHaveCount(1)
  await waitSaved(page)
  await page.reload()
  await button(page, 'Проект').click()
  await button(page, 'Вернуть закрытый док').click()
  await page.locator('dialog').getByRole('button', { name: 'Маяк в тумане' }).click()
  await expect(editor(page)).toHaveCount(2)
  const slot = page.locator('[data-area=main]')
  await button(slot, 'Панель навигации').click()
  await expect(slot.getByLabel('Черновик дока')).toHaveValue('На потом')
})
test('S03 S08 drag from library, native text context menu and keyboard insertion', async ({
  page,
}) => {
  await newCanvas(page, 'Мост')
  await page.keyboard.insertText('В пути ')
  await button(page, 'Мир').click()
  const ed = editor(page)
  await button(page, 'Вставить · Бухта Трёх Скал').dragTo(ed.locator('p'), {
    targetPosition: { x: 120, y: 12 },
  })
  await expect(ed.locator('[data-kind=map]')).toHaveCount(1)
  await ed.locator('p').click({ position: { x: 18, y: 12 }, button: 'right' })
  await expect(page.getByRole('dialog', { name: 'Вставить ссылку' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+k')
  await page.locator('.sc-popup').getByRole('button', { name: 'Вставить · Оррин' }).click()
  await expect(ed.locator('[data-kind=node]')).toHaveCount(1)
})

test('S11 stalled file read cannot displace newer import, backup reverses replacement', async ({
  page,
}) => {
  const first = await download(page)
  await newCanvas(page, 'Последний проект')
  const second = await download(page)
  await newCanvas(page, 'Редактируемый проект')
  await waitSaved(page)
  await page.evaluate(() => {
    const read = File.prototype.text
    let hold = true
    File.prototype.text = async function () {
      const json = await read.call(this)
      if (hold) {
        hold = false
        await new Promise((resolve) => (window.finishRead = resolve))
      }
      return json
    }
  })
  await importFile(page, first)
  await page.waitForFunction(() => !!window.finishRead)
  await importFile(page, {})
  await expect(page.locator('#notice')).toContainText('Проект не открыт')
  await page.evaluate(() => window.finishRead())
  await expect(page.locator('.sc-title')).toHaveText('Редактируемый проект')
  page.on('dialog', (d) => d.accept())
  await importFile(page, second)
  await expect(page.locator('.sc-title')).toHaveText('Последний проект')
  await button(page, 'Проект').click()
  await button(page, 'Вернуть резервную копию').click()
  await expect(page.locator('.sc-title')).toHaveText('Редактируемый проект')
})
test('S12 another tab cannot silently overwrite newer project revision', async ({
  page,
  context,
}) => {
  await waitSaved(page)
  const second = await context.newPage()
  await second.goto('/')
  await expect(editor(second)).toBeVisible()
  await newCanvas(page, 'Первое окно')
  await waitSaved(page)
  await newCanvas(second, 'Второе окно')
  await second.keyboard.insertText('Моя копия')
  await expect(second.locator('#notice')).toContainText('другой вкладке')
  const copy = await download(second)
  expect(JSON.stringify(copy)).toContain('Моя копия')
  await second.close()
  await page.reload()
  await expect(page.locator('.sc-title')).toHaveText('Первое окно')
})
test('S01 S03 S05 keyboard, custom label, select-all recovery and author text in real Cards', async ({
  page,
}) => {
  await newCanvas(page, 'Свидетель')
  await page.keyboard.insertText('Хозяйка')
  await page.keyboard.press('Shift+Home')
  await page.keyboard.press('Control+k')
  await page.locator('.sc-popup').getByRole('button', { name: 'Вставить · Мара Вест' }).click()
  const ed = editor(page)
  const ref = ed.locator('.sc-link')
  await expect(ref).toHaveText('Хозяйка')
  await ref.locator('.sc-jump').click()
  const field = page.locator('dialog').getByLabel('Имя', { exact: true })
  await field.fill('Марта')
  await field.press('Control+s')
  await button(page, 'Закрыть окно').click()
  await expect(ref).toHaveText('Хозяйка')
  await ref.locator('.sc-more').click()
  await button(page, 'Автоматическая подпись').click()
  await button(page, 'Применить').click()
  await expect(ref).toHaveText('Марта')
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
  await expect(ref).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(ref).toHaveText('Марта')
})
test('S15 nested renderer, narrow dock and cancelled seam gesture', async ({ page }) => {
  await button(page, 'Второй док').click()
  const edge = page.locator('.sd-edge[data-edge=left]').first()
  const start = await edge.boundingBox()
  await page.mouse.move(start.x + 3, start.y + 100)
  await page.mouse.down()
  await page.mouse.move(start.x - 105, start.y + 100, { steps: 5 })
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect
    .poll(async () => Math.round((await edge.boundingBox()).x))
    .toEqual(Math.round(start.x))
  await button(page, 'Проект').click()
  await button(page, 'Вложить док').click()
  await expect(page.locator('.sd-root .sd-root .sc-app')).toHaveCount(1)
  await waitSaved(page)
  await page.reload()
  await expect(page.locator('.sd-root .sd-root .sc-app')).toHaveCount(1)
  await expect(editor(page)).toHaveCount(2)
})
test('S01 S11 logical reading anchor and position survive width change', async ({ page }) => {
  const scroll = page.locator('.sc-scroll')
  await button(page, 'Перейти · Дом смотрителя').click()
  const y = () =>
    page
      .getByRole('heading', { name: 'Дом смотрителя' })
      .evaluate((el) => el.getBoundingClientRect().top)
  await waitSaved(page)
  const before = await y()
  await page.setViewportSize({ width: 560, height: 900 })
  await expect.poll(async () => Math.abs((await y()) - before)).toBeLessThan(80)
  await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(260)
  await page.setViewportSize({ width: 390, height: 790 })
  await expect
    .poll(() =>
      page.evaluate(() =>
        ['.sc-scroll', '.sc-format', '.sc-toolbar', '#top'].every((q) => {
          const n = document.querySelector(q)
          return n.scrollWidth <= n.clientWidth + 1
        }),
      ),
    )
    .toBe(true)
})
