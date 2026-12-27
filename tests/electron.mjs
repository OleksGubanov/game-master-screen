import {_electron as electron} from '@playwright/test'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {expect} from '@playwright/test'
const profile=mkdtempSync(join(tmpdir(),'gms-presentation-'))
const app=await electron.launch({args:['--disable-gpu',resolve('dist/app')],executablePath:process.env.ELECTRON_BIN,env:{...process.env,GMS_TEST_PROFILE:profile},timeout:15000})
try{
 const page=await app.firstWindow()
 page.on('pageerror',e=>console.log(e.message))
 page.on('console',e=>console.log(e.text().slice(0,160)))
 page.setDefaultTimeout(5000)
 for(let i=0;i<2;i++){
 const open=app.waitForEvent('window',{timeout:5000})
 await page.getByText('Connect',{exact:true}).click()
 const screen=await open
 screen.on('console',e=>console.log('player',e.text().slice(0,180)))
 await expect(page.locator('footer')).toHaveText('hidden')
 await page.getByText('Show').click()
 await expect(page.locator('footer')).toHaveText('live')
 await expect(screen.locator('canvas')).toBeVisible()
 await page.getByText('Black').click()
 await expect(page.locator('footer')).toHaveText('hidden')
 await screen.close()
 await expect(page.locator('footer')).toHaveText('offline')
 console.log('OK · connect, capture, black, close',i)
 }
}finally{await app.close()}
