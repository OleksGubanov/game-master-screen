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
    await page.locator('#root > *').first().waitFor({ state: 'visible', timeout: 10000 })
    assert.equal(instance.windows().length, 1)
    assert.ok(await page.evaluate(async () => (await window.gmsHost.list()).displays.length))
    const profiles = await instance.evaluate(({ app }) => [app.getPath('userData'), app.getPath('sessionData')])
    assert.deepEqual(profiles, [path.join(root, name), path.join(root, name)])
    console.log('OK · Electron ·', name, '· окно, мониторы и профиль')
  } finally {
    if (instance) await instance.close()
    rmSync(root, { recursive: true, force: true, maxRetries: 3 })
  }
}

smoke().catch(error => {
  console.error(error)
  process.exitCode = 1
})
