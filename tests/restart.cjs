const { _electron: electron } = require('playwright-core')
const assert = require('node:assert/strict')
const { mkdtempSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')

async function check() {
  const profile = mkdtempSync(path.join(tmpdir(), 'studio-restart-'))
  const launch = () => electron.launch({
    executablePath: process.env.ELECTRON_BIN || require('electron'),
    args: ['--disable-gpu', path.resolve('dist/studio')],
    env: { ...process.env, SHIRMA_TEST_PROFILE: profile },
    timeout: 20000,
  })
  let app = await launch()
  try {
    const page = await app.firstWindow()
    await page.getByTitle('−1 хит · Эйра').click()
    await page.locator('.composer textarea').fill('immediate close')
    const closed = app.waitForEvent('close', { timeout: 15000 })
    await (await app.browserWindow(page)).evaluate(win => win.close())
    await closed
    app = await launch()
    const reopened = await app.firstWindow()
    assert.equal(await reopened.locator('.composer textarea').inputValue(), 'immediate close')
    assert.match(await reopened.locator('.personRow').filter({ hasText: 'Эйра' }).innerText(), /23/)
    assert.equal(app.windows().length, 1)
    console.log('OK Electron · close without waiting for debounce, launch from the same profile')
  } finally {
    await app.close()
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
  }
}
check().catch(error => { console.error(error); process.exitCode = 1 })
