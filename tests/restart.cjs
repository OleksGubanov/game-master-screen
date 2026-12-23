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
    const open = async () => {
      const ready = app.waitForEvent('window', { timeout: 10000 })
      await reopened.getByText('Открыть экран', { exact: true }).click()
      const player = await ready
      assert.equal(await player.locator('.publicToken').count(), 0)
      return player
    }
    await reopened.getByTitle('Показать этот вид на экране игроков').click()
    const player = await open()
    await reopened.locator('.liveSwitch').click()
    await player.waitForSelector('.publicToken')
    await reopened.locator('.liveSwitch.onAir').waitFor()
    await (await app.browserWindow(player)).evaluate(w => w.destroy())
    await reopened.getByText('Без второго экрана', { exact: true }).waitFor({ timeout: 5000 })
    const replacement = await open()
    await reopened.locator('.liveSwitch').click()
    await replacement.waitForSelector('.publicToken')
    await replacement.keyboard.press('Alt+h')
    await replacement.waitForSelector('.surface', { state: 'detached' })
    assert.equal(await reopened.locator('.composer textarea').inputValue(), 'immediate close')
    console.log('OK Electron · loss, manual reconnect, player blackout')
  } finally {
    await app.close()
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
  }
}
check().catch(error => { console.error(error); process.exitCode = 1 })
