import { _electron as electron, expect } from '@playwright/test'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const profile = mkdtempSync(join(tmpdir(), 'gms-presentation-'))
const evidence = process.env.GMS_EVIDENCE
if (evidence) mkdirSync(evidence, { recursive: true })
const app = await electron.launch({
  args: ['--disable-gpu', resolve('dist/app')],
  executablePath: process.env.ELECTRON_BIN,
  env: { ...process.env, GMS_TEST_PROFILE: profile },
  timeout: 18000,
})
try {
  const page = await app.firstWindow()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(10000)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const status = (text) => expect(page.locator('.badge')).toHaveText(text, { timeout: 8000 })
  const copy = () => page.locator('.monitor img').getAttribute('src')
  const black = (w) =>
    w.evaluate(() => {
      const c = document.querySelector('canvas')
      if (!c) return false
      return c
        .getContext('2d')
        .getImageData(0, 0, c.width, c.height)
        .data.every((v, i) => (i % 4 === 3 ? v === 255 : v === 0))
    })
  async function connect() {
    const open = app.waitForEvent('window', { timeout: 8000 })
    await click('Подключить')
    const win = await open
    await status('Скрыто')
    assert.ok(await black(win))
    return win
  }
  await button('Подключить').waitFor()
  await status('Окно не подключено')
  assert.equal(app.windows().length, 1)
  assert.equal(await page.locator('select[aria-label="Монитор"]').inputValue(), 'test')
  let screen = await connect()
  const isolation = await app.evaluate(({ BrowserWindow }) => {
    const [a, b] = BrowserWindow.getAllWindows()
    const w = [a, b].find((w) => w.webContents.getURL() === 'gms://screen/screen.html')
    const { contextIsolation, nodeIntegration, sandbox } = w.webContents.getLastWebPreferences()
    return [
      a.webContents.session !== b.webContents.session,
      contextIsolation,
      nodeIntegration,
      sandbox,
    ]
  })
  assert.deepEqual(isolation, [true, true, false, true])
  assert.deepEqual(
    await screen.evaluate(() => [
      location.href,
      typeof presentationHost,
      typeof process,
      typeof require,
      !!opener,
      !!window.open('about:blank'),
    ]),
    ['gms://screen/screen.html', 'undefined', 'undefined', 'undefined', false, false],
  )
  const code = await (
    await app.browserWindow(screen)
  ).evaluate((w) => w.webContents.session.fetch('gms://master/master.js').then((r) => r.status))
  assert.equal(code, 404)
  console.log(
    'P01 P08 P13 · isolated sessions, distinct privileges, denied private asset and popups, black startup',
  )
  await click('Показать')
  await status('В эфире')
  assert.equal(await black(screen), false)
  async function matchesScreen() {
    const real = await (
      await app.browserWindow(screen)
    ).evaluate(async (w) => (await w.webContents.capturePage()).toDataURL())
    assert.ok((await copy()) === real, 'Control differs from independently captured player window')
  }
  await matchesScreen()
  if (evidence) await page.screenshot({ path: join(evidence, 'live.png') })
  const first = await copy()
  await click('Выбрать · Старый храм')
  await click('Рабочее место')
  await expect(page.getByRole('dialog')).toBeVisible()
  assert.equal(await screen.locator('dialog').count(), 0)
  await matchesScreen()
  await click('Закрыть')
  await click('Обновить')
  await status('В эфире')
  await expect.poll(async () => first !== (await copy())).toBe(true)
  await matchesScreen()
  await click('Скрыть')
  await status('Скрыто')
  assert.ok(await black(screen))
  console.log(
    'P02 P03 P04 P13 · independent capturePage matches control before and after scene replacement',
  )
  await click('Выбрать · Лисья бухта')
  await click('Показать')
  await status('В эфире')
  await matchesScreen()
  await click('Настройки источника')
  await click('Шаг Адель')
  await expect(page.locator('.monitor-bar')).toContainText('№2')
  await matchesScreen()
  await click('Закрыть')
  await click('Заморозить')
  await status('Заморожено')
  await click('Отозвать')
  await status('Доступ отозван')
  assert.ok(await black(screen))
  console.log('P06 P09 P16 · real Map and freeze revocation')
  await click('Выбрать · Адель')
  await click('Показать')
  await status('В эфире')
  await click('Настройки источника')
  await page.getByLabel('Открытое описание').fill('Видимый факт')
  await click('Изменить факт')
  await expect(page.locator('.monitor-bar')).toContainText('№2')
  await matchesScreen()
  await click('Выбрать · Послание')
  await click('Обновить')
  await expect(page.locator('.monitor-bar')).toContainText('№3')
  await matchesScreen()
  console.log('P16 · Object Cards fact and Scenario projection')
  await screen.keyboard.press('Escape')
  await status('Скрыто')
  await click('Показать')
  await status('В эфире')
  await (await app.browserWindow(screen)).evaluate((w) => w.webContents.forcefullyCrashRenderer())
  await status('Связь потеряна')
  await expect(page.locator('.monitor img')).toHaveCount(0)
  screen = await connect()
  await click('Показать')
  await status('В эфире')
  await app.evaluate(({ screen }) => {
    screen.emit('display-metrics-changed', {}, screen.getPrimaryDisplay(), ['scaleFactor'])
  })
  await status('Окно не подключено')
  screen = await connect()
  await screen.close()
  await status('Окно не подключено')
  screen = await connect()
  await click('Показать')
  await status('В эфире')
  await page.reload()
  await button('Подключить').waitFor()
  await status('Окно не подключено')
  assert.equal(app.windows().length, 1)
  assert.deepEqual(errors, [])
  console.log(
    'P11 P12 P14 · Escape, renderer crash, synthetic DPI event, close, reconnect and master reload',
  )
} finally {
  await app.close()
}
