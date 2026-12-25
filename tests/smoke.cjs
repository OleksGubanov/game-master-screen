const { _electron: electron } = require('playwright-core')
const assert = require('node:assert/strict')
const { mkdtempSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
const { name } = require('../dist/app/package.json')

async function smoke() {
  const root = mkdtempSync(path.join(tmpdir(), 'gms-next-'))
  let instance
  try {
    const headless = process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY
    instance = await electron.launch({
      executablePath: require('electron'),
      args: [...(headless ? ['--ozone-platform=headless', '--disable-gpu'] : []), path.resolve('dist/app')],
      env: { ...process.env, GMS_PROFILE_ROOT: root },
      timeout: 20000,
    })
    const page = await instance.firstWindow({ timeout: 15000 })
    // Headless Ozone can report a zero-sized primary work area.
    if (headless)
      await instance.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0].setContentSize(1366, 768)
      })
    await page.locator('#root > *').first().waitFor({ state: 'visible', timeout: 10000 })
    assert.equal(instance.windows().length, 1)
    assert.ok(await page.evaluate(async () => (await window.gmsHost.list()).displays.length))
    const profiles = await instance.evaluate(({ app }) => [
      app.getPath('userData'),
      app.getPath('sessionData'),
    ])
    assert.deepEqual(profiles, [path.join(root, name), path.join(root, name)])
    page.setDefaultTimeout(8000)
    await page.getByPlaceholder('Название мира').fill('Учебный мир')
    await page.getByRole('button', { name: 'Создать мир' }).click()
    const left = page.locator('[data-area=a]')
    const right = page.locator('[data-area=d]')
    await left.getByLabel('Первая запись').fill('Первая встреча')
    await left.getByRole('button', { name: 'Существо', exact: true }).click()
    await left.getByLabel('Имя', { exact: true }).fill('Страж')
    await left.getByLabel('Имя', { exact: true }).press('Tab')
    await right.getByRole('button', { name: 'Урон' }).click()
    await page.getByText('Сохранено', { exact: true }).waitFor()
    await page.reload()
    await right.locator('input[title="Здоровье"]').waitFor()
    assert.equal(await right.locator('input[title="Здоровье"]').inputValue(), '9')
    assert.equal(await left.locator('input[title="Имя"]').inputValue(), 'Страж')
    assert.equal(await left.locator('.note').first().textContent(), 'Первая встреча')
    console.log('OK · Electron ·', name, '· профиль, мост, Полотно, Свойства и возврат')
  } finally {
    if (instance) await instance.close()
    rmSync(root, { recursive: true, force: true, maxRetries: 3 })
  }
}

smoke().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
