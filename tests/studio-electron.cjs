const { _electron: electron } = require('playwright-core')
const path = require('node:path')
const assert = require('node:assert/strict')
const { mkdtempSync } = require('node:fs')
const { tmpdir } = require('node:os')
;(async () => {
  const app = await electron.launch({
    executablePath: process.env.ELECTRON_BIN || require('electron'),
    args: [
      '--disable-dev-shm-usage',
      '--disable-gpu',
      ...(process.env.ELECTRON_BIN?.endsWith('Studio.exe') ? [] : [path.resolve('dist/studio')]),
    ],
    env: { ...process.env, SHIRMA_TEST_PROFILE: mkdtempSync(path.join(tmpdir(), 'studio-')) },
    timeout: 18000,
  })
  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', (err) => errors.push(String(err)))
    const monitors = await page.evaluate(() => window.studioOutput.list())
    assert.ok(monitors.displays.length >= 1)
    assert.equal(await page.evaluate(() => window.studioOutput.move(0)), true)
    const childReady = app.waitForEvent('window', { timeout: 7000 })
    await page.getByText('Открыть экран', { exact: true }).click()
    const player = await childReady
    player.setDefaultTimeout(5000)
    await page.getByTitle('Показать этот вид на экране игроков').click()
    await player.waitForSelector('.publicToken')
    for (const [p, k, full] of [
      [page, 'F11', true],
      [page, 'Alt+Enter', false],
      [player, 'Alt+Enter', true],
      [player, 'F11', false],
    ]) {
      await p.bringToFront()
      await (
        await app.browserWindow(p)
      ).evaluate((w, k) => {
        w.focus()
        w.webContents.focus()
        const keyCode = k === 'F11' ? 'F11' : 'Enter'
        for (const type of ['keyDown', 'keyUp'])
          w.webContents.sendInputEvent({ type, keyCode, modifiers: k === 'F11' ? [] : ['alt'] })
      }, k)
      await page.waitForTimeout(550)
      const win = await app.browserWindow(p)
      assert.equal(await win.evaluate((w) => w.isFullScreen()), full)
      console.log(p === page ? 'master' : 'players', k, full)
    }
    await player.keyboard.press('Alt+h')
    await player.waitForSelector('.surface', { state: 'detached' })
    await page.bringToFront()
    await page.locator('.project').click()
    await app.evaluate(({ app, session }) =>
      session.defaultSession.once('will-download', (_e, item) => {
        item.setSavePath(app.getPath('userData') + '/copy.gmsdesk')
        item.on('done', (_e, state) => (global.saved = state))
      }),
    )
    await page.getByText('Скачать проект').click()
    await page.waitForTimeout(800)
    assert.equal(await app.evaluate(() => global.saved), 'completed')
    console.log('OK export')
    assert.deepEqual(errors, [])
  } finally {
    await app.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
