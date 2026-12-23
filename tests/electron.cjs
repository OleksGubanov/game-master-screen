'use strict'
// Дополнительный тест на машине с дисплеем. Использует отдельный профиль.
const { _electron: electron } = require('playwright-core')
const { mkdtempSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
const assert = require('node:assert/strict')

async function run(profile) {
  const app = await electron.launch({
    executablePath: process.env.ELECTRON_BIN || require('electron'),
    args: ['--user-data-dir=' + profile, path.join(__dirname, '..')]
  })
  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(12000)
    await page.getByText('Сыграть · Таверна', {exact: true}).click()
    await page.waitForSelector('.outline12')
    const created = app.waitForEvent('window')
    await page.locator('#sendMap').click()
    const player = await created
    await player.waitForSelector('#slot')
    const state = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map(w => ({
      title: w.getTitle(), full: w.isFullScreen()
    })))
    for (const [target, key, full] of [
      [page, 'F11', true], [player, 'Alt+Enter', false],
      [page, 'Alt+Enter', true], [player, 'F11', false],
      [page, 'button', true], [player, 'Escape', false]
    ]) {
      await target.bringToFront()
      if (key === 'button') await page.locator('#expand13').click()
      else await target.keyboard.press(key)
      const deadline = Date.now() + 4000
      let windows
      do {
        await page.waitForTimeout(200)
        windows = await state()
      } while (windows.find(w => w.title === 'Экран игроков')?.full !== full && Date.now() < deadline)
      assert.equal(windows.find(w => w.title === 'Экран игроков')?.full, full, key)
      assert.equal(windows.find(w => w.title !== 'Экран игроков')?.full, false, key)
      console.log('OK', target === page ? 'Мастер' : 'Игроки', key, full)
    }
    await page.bringToFront()
    for (const full of [true, false]) {
      if (full) await page.keyboard.press('Shift+F11')
      else await page.locator('#full15').click()
      const deadline = Date.now() + 4000
      let windows
      do {
        await page.waitForTimeout(150)
        windows = await state()
      } while (windows.find(w => w.title !== 'Экран игроков')?.full !== full && Date.now() < deadline)
      assert.equal(windows.find(w => w.title !== 'Экран игроков')?.full, full)
      assert.equal(windows.find(w => w.title === 'Экран игроков')?.full, false)
      console.log('OK Мастер · свой экран', full)
    }
    await player.keyboard.press('Alt+h')
    await page.waitForFunction(() => curtained18())
    await page.keyboard.press('Alt+h')
    assert.equal(await player.evaluate(() => getComputedStyle(document.body).opacity), '0')
    await page.locator('#curtain18').click()
    assert.equal(await player.evaluate(() => getComputedStyle(document.body).opacity), '1')
    await page.evaluate(() => { closeScreen(); return tavernDemo(true) })
    await page.waitForFunction(() => d?.a.lantern18 && mixer?.ready && mixer.items.length === 7)
    assert.equal(await page.evaluate(() => playlist().length), 3)
    console.log('OK Затемнение из двух окон, автономный Фонарь, музыка сцены')
  } finally {
    await app.close()
  }
}
const profile = mkdtempSync(path.join(tmpdir(), 'gms-native-'))
run(profile).catch(err => {console.error(err); process.exitCode = 1}).finally(() =>
  rmSync(profile, {recursive: true, force: true, maxRetries: 3}))
