import { exportCheck } from './export-check.mjs'
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFile, readdir } from 'node:fs/promises'
import { extname, relative } from 'node:path'
import assert from 'node:assert/strict'
// Playwright 1.58 treats a Promise from waitForFunction as truthy.
// Poll the actual result of each worker/CacheStorage query.
async function waitForWorker(page, predicate, arg) {
  const deadline = Date.now() + 18000
  while (!(await page.evaluate(predicate, arg))) {
    assert(Date.now() < deadline, 'Service worker transition timed out')
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}
const root = 'dist/nexus/'
const files = await readdir(root, { recursive: true, withFileTypes: true })
const entries = new Map()
for (const file of files)
  if (file.isFile()) {
    const path = relative(root, file.parentPath + '/' + file.name).replaceAll('\\', '/')
    entries.set(path, await readFile(root + path))
  }
const base = '/game-master-screen/nexus/'
const live = process.env.NEXUS_URL
const id = entries
  .get('index.html')
  .toString()
  .match(/name="nexus-build" content="(\w+)"/)[1]
let previous = live ? null : 'previous0000'
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  if (path === '/activation-probe')
    return res
      .writeHead(200, { 'Content-Type': 'text/html' })
      .end('<title>Service worker activation</title>')
  const file = path.slice(base.length) || 'index.html'
  if (!path.startsWith(base) || !entries.has(file)) return res.writeHead(404).end()
  const mime = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.webmanifest': 'application/manifest+json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
  }
  let bytes = entries.get(file)
  if (previous && ['sw.js', 'index.html'].includes(file))
    bytes = bytes.toString().replace(id, previous)
  res
    .writeHead(200, { 'Content-Type': mime[extname(file)], 'Cache-Control': 'no-cache' })
    .end(bytes)
})
if (!live) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
}
const url = live || 'http://127.0.0.1:' + server.address().port + base
const context = await chromium.launchPersistentContext('', {
  executablePath: process.env.CHROMIUM || undefined,
  viewport: { width: 1380, height: 900 },
})
try {
  const errors = []
  const newPage = async () => {
    const p = await context.newPage()
    p.setDefaultTimeout(18000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url() + ' ' + r.status())
    })
    const response = await p.goto(url)
    assert.equal(response.status(), 200)
    await p.waitForSelector('#left .actions')
    await p.waitForFunction(() => navigator.serviceWorker?.controller)
    return p
  }
  let page = await newPage()
  const button = (scope, label) => scope.getByRole('button', { name: label, exact: true }).first()
  const left = () => page.locator('#left')
  const right = () => page.locator('#right')
  const name = () => left().getByLabel('Имя', { exact: true })
  const waitWrite = () =>
    page.waitForFunction(
      () => document.querySelector('.storage').textContent === 'Локальный проект',
    )
  const build = () => page.locator('meta[name=nexus-build]').getAttribute('content')
  assert.equal(await build(), previous ? 'previous0000' : id)
  assert.equal(await name().inputValue(), 'Мирон')
  assert.equal(await right().locator('h2').innerText(), 'Отец-пикт')
  assert.equal(await page.locator('.version').innerText(), '26.7.0')
  await right().locator('.amount').last().fill('2')
  await button(right(), '− Стресс').click()
  assert.equal(await right().locator('.health strong').last().textContent(), '5 / 10')
  await button(right(), 'Изменить · Имя').click()
  await right().locator('.inline-form input').press('Escape')
  await button(right(), '＋ Запись').click()
  await right().locator('.inline-form').getByLabel('Игровое время').fill('Ночью')
  await right().locator('.inline-form .run').fill('Проверка')
  await button(right(), 'Применить').click()
  await waitWrite()
  await page.reload()
  await right().getByText('Ночью', { exact: true }).waitFor()
  assert.equal(await right().locator('.health strong').last().textContent(), '5 / 10')
  await button(right(), 'Выбрать узел').click()
  await page.locator('.library input[type=search]').fill('Мирон')
  await page.keyboard.press('Enter')
  await button(right(), '− Урон').click()
  await waitWrite()
  assert.equal(await left().getByText('17 / 24', { exact: true }).count(), 1)
  await name().fill('Мирон · проверка')
  await button(left(), 'Сохранить').click()
  await waitWrite()
  await page.reload()
  assert.equal(await name().inputValue(), 'Мирон · проверка')
  assert.equal(await right().locator('h2').innerText(), 'Мирон · проверка')
  await left().locator('.mode').selectOption('design')
  assert((await left().locator('.handle').count()) > 2)
  await left().locator('.mode').selectOption('editor')
  await exportCheck(page, right())
  console.log('OK PNG, alpha, nonempty pixels, download')
  console.log('OK', url, 'editor, viewer, health, composition, persistence')
  if (previous) {
    previous = 'previous0001'
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update()
    })
    await waitForWorker(page, async () => !!(await navigator.serviceWorker.ready).waiting)
    assert.equal(await build(), 'previous0000')
    const second = await newPage()
    await button(page, 'Обновить').click()
    await page
      .locator('#toast')
      .getByText(/Закройте другие окна/)
      .waitFor()
    assert.equal(await build(), 'previous0000')
    await second.close()
    await name().fill('Незавершённый ввод')
    await button(page, 'Обновить').click()
    await page
      .locator('#toast')
      .getByText(/Завершите ввод/)
      .waitFor()
    assert.equal(await build(), 'previous0000')
    await button(left(), 'Команды черновика').click()
    await page.getByText('Отменить изменения черновика', { exact: true }).click()
    await waitWrite()
    const refreshed = page.waitForEvent('load')
    await button(page, 'Обновить').click()
    await refreshed
    assert.equal(await build(), 'previous0001')
    assert.equal(await name().inputValue(), 'Мирон · проверка')
    console.log('OK update blocked by second window or draft, explicit update in place')
    await waitForWorker(page, async () => {
      const reg = await navigator.serviceWorker.ready
      return !reg.installing && !reg.waiting && reg.active === navigator.serviceWorker.controller
    })
    previous = null
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => true))
    await waitForWorker(page, async () => !!(await navigator.serviceWorker.ready).waiting)
    await page.close()
    // Wait outside the scope. A fixed delay can reload the old shell under CPU pressure.
    const probe = await context.newPage()
    await probe.goto(new URL('/activation-probe', url).href)
    await waitForWorker(
      probe,
      async ({ scope, id }) => {
        const reg = await navigator.serviceWorker.getRegistration(scope)
        const expected = 'nexus-shell:' + scope + ':' + id
        const shells = (await caches.keys()).filter((x) =>
          x.startsWith('nexus-shell:' + scope + ':'),
        )
        return (
          reg?.active?.state === 'activated' &&
          !reg.waiting &&
          !reg.installing &&
          shells.length === 1 &&
          shells[0] === expected
        )
      },
      { scope: url, id },
    )
    await probe.close()
    page = await newPage()
    assert.equal(await build(), id)
    assert.equal(await name().inputValue(), 'Мирон · проверка')
    console.log('OK update while running, activate after close, retained project')
  }
  const manifest = await page.evaluate(async () => await (await fetch('./app.webmanifest')).json())
  assert.equal(manifest.display, 'standalone')
  for (const size of [192, 512]) assert(manifest.icons.some((i) => i.sizes === size + 'x' + size))
  const session = await context.newCDPSession(page)
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors')
  assert.deepEqual(installabilityErrors, [])
  for (const [path, bytes] of entries) {
    const result = await context.request.get(url + path)
    assert.equal(result.status(), 200, path)
    assert((await result.body()).equals(bytes), path + ' differs from build')
  }
  console.log('OK', id, entries.size, 'resources match, manifest, installability')
  await page.goto(url + '?lab')
  await page.waitForSelector('#left .actions')
  assert.equal(await name().inputValue(), 'Мирон')
  await button(page, 'Сценарий').click()
  await page.locator('.popup').getByText('Предметы', { exact: true }).first().click()
  await left().locator('.pictures img').waitFor()
  assert.equal(await right().locator('h2').innerText(), 'Меч короля')
  await exportCheck(page, left(), '5')
  console.log('OK isolated lab, sword, print PNG and density')
  await page.goto(url + '?lab&dock')
  await page.locator('#sd-first-workspace').waitFor()
  await page.getByLabel('Раскладка SpatialDock').selectOption('vessel')
  const vessel = page.locator('#sd-second-workspace')
  await vessel.getByRole('button', { name: '− Урон', exact: true }).nth(1).click()
  assert.deepEqual(await vessel.locator('.health strong').allTextContents(), [
    '12 / 12',
    '11 / 12',
    '12 / 12',
  ])
  await waitWrite()
  console.log('OK deployed SDK and repeated resource address')
  await page.goto(url)
  await page.waitForSelector('#left .actions')
  await context.setOffline(true)
  await page.reload()
  assert.equal(await name().inputValue(), 'Мирон · проверка')
  await button(page, 'Проект ···').click()
  await page.getByText('Справка и сборка', { exact: true }).click()
  await page
    .locator('.guide')
    .getByText('Сборка ' + id, { exact: true })
    .waitFor()
  await page.keyboard.press('Escape')
  for (const confirm of [false, true]) {
    page.once('dialog', (d) => (confirm ? d.accept() : d.dismiss()))
    await button(page, 'Проект ···').click()
    const loaded = confirm ? page.waitForEvent('load') : null
    await page.getByText('Сбросить демоданные', { exact: true }).click()
    if (loaded) await loaded
    assert.equal(await name().inputValue(), confirm ? 'Мирон' : 'Мирон · проверка')
  }
  assert.deepEqual(errors, [])
  console.log('OK offline reload, guide, cancel and reset, zero JS errors')
} finally {
  await context.close()
  server.close()
}
