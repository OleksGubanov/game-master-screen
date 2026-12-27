// Exercise only packaged code. No dev profile or renderer test bridge.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { _electron as electron, expect } from '@playwright/test'

const folder = resolve('dist/portable')
const profile = join(folder, 'GMSData')
assert.equal(process.platform, 'win32')
assert.equal(existsSync(profile), false, 'Extract in a clean directory')
for (const pass of [1, 2]) {
  const app = await electron.launch({
    executablePath: join(folder, 'GMS-Unified.exe'),
    args: ['--disable-gpu'],
    timeout: 30000,
  })
  try {
    const page = await app.firstWindow()
    await page.locator('.pw-control').waitFor({ timeout: 20000 })
    assert.deepEqual(await app.evaluate(({app}) => [app.isPackaged, app.getPath('userData')]),
      [true,profile])
    assert.equal(await page.evaluate(()=>typeof window.gmsTest), 'undefined')
    assert.equal(app.windows().length, 1)
    const text = page.getByRole('textbox', {name:'Текст полотна'})
    if(pass===1){
      await text.locator('p').first().click()
      await page.keyboard.type('Portable check')
      await page.keyboard.press('Control+s')
      await expect(page.locator('#info .saved')).toHaveText('Сохранено локально')
    }
    await expect(text).toContainText('Portable check')
    const win = app.waitForEvent('window', {timeout:10000})
    await page.getByRole('button', {name:'Подключить', exact:true}).click()
    const player = await win
    await expect(page.locator('.pw-control .badge')).toHaveText('Скрыто',{timeout:12000})
    assert.equal(await player.evaluate(()=>{
      const c=document.querySelector('canvas')
      return c.getContext('2d').getImageData(0,0,c.width,c.height).data.every((x,i)=>x===(i%4===3?255:0))
    }),true)
    console.log('U15 Windows runner, packaged EXE, profile, persisted text, black test window, pass',pass)
  } finally {
    await app.close()
  }
}
