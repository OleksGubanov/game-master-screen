import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { readFile } from 'node:fs/promises'
import { scenes, scenario, button } from './evidence.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(7000)
  const errors = [],
    requests = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (r.url().startsWith('http')) requests.push(r.url())
  })
  const { version } = JSON.parse(await readFile('package.json', 'utf8'))
  const file = process.argv[2] || 'dist/GMS-Object-Cards-' + version + '.html'
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(resolve(file)).href)
  await page.locator('.spatial-host .dock').first().waitFor()
  assert.equal(await page.locator('.spatial-host .dock').count(), 2)
  await button(page, 'Сценарии').click()
  for (const name of scenes) {
    await scenario(page, name)
    assert.equal((await page.locator('.scenario').innerText()).replace(' ▾', ''), name)
    assert.ok(await page.locator('main>.dock').count())
  }
  const dock = page.locator('main>.dock')
  assert.equal(await dock.count(), 1)
  await dock.locator('.mode').selectOption('exporter')
  await dock.locator('.download-icon:enabled').waitFor()
  const wait = page.waitForEvent('download')
  await button(dock, 'Скачать PNG').click()
  const fileBytes = await readFile(await (await wait).path())
  assert.equal(fileBytes.toString('ascii', 1, 4), 'PNG')
  await page.reload()
  await dock.locator('.download-icon:enabled').waitFor()
  assert.deepEqual(errors, [])
  assert.deepEqual(requests, [])
  console.log('✓ file:// offline • 9 scenarios • PNG • reload • no network')
} finally {
  await browser.close()
}
