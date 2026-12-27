import { _electron as electron, expect } from '@playwright/test'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
const profile = mkdtempSync(join(tmpdir(), 'gms-unified-'))
const evidence = process.env.GMS_EVIDENCE
if (evidence) mkdirSync(evidence, { recursive: true })
const errors = []
let app, page
async function launch(production = false) {
  app = await electron.launch({
    args: [
      '--disable-gpu',
      ...(process.platform === 'linux' && !process.env.DISPLAY
        ? ['--ozone-platform=headless', '--screen-info={1460x960}']
        : []),
      resolve(production ? 'dist/app' : 'dist/test-app'),
    ],
    executablePath: process.env.ELECTRON_BIN,
    env: { ...process.env, GMS_TEST_PROFILE: profile },
    timeout: 18000,
  })
  page = await app.firstWindow()
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.stack?.slice(0, 400))
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text().slice(0, 240))
      console.log(errors.at(-1))
    }
  })
  await page.locator('.pw-control').waitFor()
  if (!production) await page.waitForFunction(() => !!window.gmsTest)
}
const shot = async (name, p = page) => {
  if (evidence) await p.screenshot({ path: join(evidence, name + '.png') })
}
const button = (name) => page.getByRole('button', { name, exact: true })
const go = (fn) => page.evaluate(fn)
const status = (text) =>
  expect(page.locator('.pw-control .badge')).toHaveText(text, { timeout: 9000 })
const black = (w) =>
  w.evaluate(() => {
    const c = document.querySelector('canvas')
    return c
      ?.getContext('2d')
      .getImageData(0, 0, c.width, c.height)
      .data.every((x, i) => (i % 4 === 3 ? x === 255 : x === 0))
  })
async function connect() {
  const next = app.waitForEvent('window', { timeout: 8000 })
  await button('Подключить').click()
  const screen = await next
  await status('Скрыто')
  assert.equal(await black(screen), true)
  return screen
}
try {
  await launch()
  for (const selector of ['.mw', '.sc-app', '.dock', '.pw-prep', '.pw-control'])
    await expect(page.locator(selector).first()).toBeVisible()
  assert.equal(await go(() => gmsTest.world.list().some((n) => n.kind === 'node')), false)
  await shot('start')
  console.log('U01 Clean profile, five visible areas')
  const editor = page.getByRole('textbox', { name: 'Текст полотна' })
  await editor.locator('p').first().click()
  await page.keyboard.type('Keeper')
  await page.keyboard.press('Shift+Home')
  await button('Ссылка · Ctrl+K').click()
  await expect(page.getByLabel('Имя нового узла')).toHaveValue('Keeper')
  await button('Создать узел и ссылку').click()
  const link = editor.locator('.sc-link')
  await expect(link).toHaveText('Keeper')
  await link.locator('.sc-jump').click()
  const id = await go(() => gmsTest.world.list().find((i) => i.kind === 'node').id)
  assert.equal(await go(() => gmsTest.cards.get('cards').captureState().target), id)
  console.log('U02 Text selection creates reference and opens same card')
  await go(() => {
    const { maps, move, store, cards } = gmsTest,
      d = maps.get('atlas'),
      id = cards.get('cards').captureState().target
    move(store, d.map.id, [id], { x: 18, y: 12 }, { place: true })
    d.v.selection = [id]
    d.section('objects')
  })
  await button('Добавить ресурс').click()
  await page.locator('.mw-ask input').fill('Energy')
  await page.locator('.mw-ask button.primary').click()
  await page.locator('.mw-ask button.primary').click()
  await button('Уменьшить · Energy').click()
  await expect(link).toContainText('Energy 9/10')
  await shot('resource')
  await page.locator('.dock button[title="Урон · Energy"]').click()
  await expect(link).toContainText('Energy 8/10')
  await expect(page.locator('.mw-meter strong')).toHaveText('8 / 10')
  console.log('U03 Map ↔ Cards ↔ Scenario, single linked resource')
  await go(async () => {
    const { maps, store, io, providers } = gmsTest,
      d = maps.get('atlas')
    d.show = false
    d.refresh()
    providers.permission('map-' + d.map.id, true)
    await io.flush()
  })
  await app.close()
  await launch()
  await expect(page.locator('.sc-link')).toContainText('Energy 8/10')
  assert.equal(await go(() => gmsTest.cards.get('cards').captureState().target), id)
  assert.equal(await go(() => gmsTest.maps.get('atlas').map.public), true)
  console.log('U14 Project reopened in new process')
  let screen = await connect()
  console.log('U09 Black startup')
  await page.locator('.pw-control').getByText('Показать', { exact: true }).click()
  await status('В эфире')
  assert.equal(await black(screen), false)
  await shot('live', screen)
  await page.locator('#bar .blackout').click()
  await status('Скрыто')
  assert.equal(await black(screen), true)
  console.log('U10 Real player canvas, live map, black ACK')
  assert.deepEqual(errors, [])
} catch (e) {
  if (page && !page.isClosed()) {
    await shot('failure')
    console.error(await go(() => document.querySelector('#notice')?.textContent))
  }
  throw e
} finally {
  await app?.close().catch(() => {})
}
