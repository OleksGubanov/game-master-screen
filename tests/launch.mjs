import { chromium } from 'playwright'
import { serve } from '../serve.mjs'
import { once } from 'node:events'
export async function launch() {
  const server = serve(0)
  await once(server, 'listening')
  let browser
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || undefined,
      args: ['--no-sandbox'],
    })
    const page = await browser.newPage({ viewport: { width: 1380, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => {
      console.error(e)
      errors.push(e.message)
    })
    page.on('console', (e) => {
      if (e.type() === 'error') console.error(e.text())
    })
    page.setDefaultTimeout(8000)
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForSelector('#left')
    return {
      browser,
      page,
      errors,
      close: async () => {
        await browser.close()
        server.close()
      },
    }
  } catch (error) {
    await browser?.close()
    server.close()
    throw error
  }
}
