const { _electron: electron } = require('playwright-core')
const path = require('node:path')
const assert = require('node:assert/strict')
const { mkdtempSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
;(async () => {
  const packaged = process.env.GMS_PACKAGED === '1'
  const profile = packaged ? undefined : mkdtempSync(path.join(tmpdir(), 'studio-'))
  const env = { ...process.env }
  if (profile) env.SHIRMA_TEST_PROFILE = profile
  else delete env.SHIRMA_TEST_PROFILE
  const app = await electron.launch({
    executablePath: process.env.ELECTRON_BIN || require('electron'),
    args: [
      '--disable-dev-shm-usage',
      '--disable-gpu',
      ...(packaged ? [] : [path.resolve('dist/studio')]),
    ],
    env,
    timeout: 18000,
  })
  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(12000)
    const version = require('../package.json').version
    assert.equal(await app.evaluate(({ app }) => app.getVersion()), version)
    assert.equal(await app.evaluate(({ app }) => app.isPackaged), packaged)
    if (packaged) {
      const actual = await app.evaluate(({ app }) => [app.getPath('userData'), app.getPath('sessionData')])
      for (const dir of actual) assert.equal(path.resolve(dir).toLowerCase(), path.resolve(env.GMS_PROFILE).toLowerCase())
    }
    await page.locator('.project').waitFor()
    assert.ok((await page.title()).includes(version))
    await page.keyboard.press('F1')
    await page.getByText('Ширма · ' + version, { exact: true }).waitFor()
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'detached' })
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
    await player.keyboard.press('Alt+h')
    await page.bringToFront()
    await page.locator('.liveSwitch').click()
    await player.waitForSelector('.publicToken')
    await page.keyboard.press('F1')
    await page.locator('dialog').waitFor()
    await page.keyboard.press('Alt+h')
    await player.waitForSelector('.surface', { state: 'detached' })
    assert.ok(await page.locator('dialog').isVisible())
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'detached' })
    await page.locator('.project').click()
    await app.evaluate(({ app, session }) =>
      session.defaultSession.once('will-download', (_e, item) => {
        item.setSavePath(app.getPath('userData') + '/copy.gmsdesk')
        item.on('done', (_e, state) => (global.saved = state))
      }),
    )
    await page.getByText('Скачать проект').click()
    for (let n = 0; n < 100 && !await app.evaluate(() => global.saved); n++)
      await page.waitForTimeout(100)
    assert.equal(await app.evaluate(() => global.saved), 'completed')
    console.log('OK export')
    assert.deepEqual(errors, [])
  } finally {
    await app.close()
    if (profile) rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
