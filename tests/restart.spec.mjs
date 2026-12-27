import { test, expect, chromium } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('S11 cold Chromium restart and transfer to another profile', async ({ baseURL }, info) => {
  const button = (page, name) => page.getByRole('button', { name, exact: true })
  const launch = async (profile, fn) => {
    const context = await chromium.launchPersistentContext(info.outputPath(profile), {
      ...info.project.use.launchOptions,
      viewport: { width: 1280, height: 800 },
    })
    try {
      const page = context.pages()[0] ?? (await context.newPage())
      await page.goto(baseURL)
      await expect(page.locator('.sc-app')).toBeVisible()
      return await fn(page)
    } finally {
      await context.close()
    }
  }
  const assertRestored = async (page) => {
    await expect(page.locator('.sc-title')).toHaveText('Остров чаек')
    await expect(button(page, 'Масштаб 100%')).toHaveText('110%')
    await expect(page.getByLabel('Черновик дока')).toHaveValue('Знак на скале')
  }
  const bytes = await launch('author', async (page) => {
    await button(page, 'Открыть полотно · Остров чаек').click()
    await button(page, 'Черновик').click()
    await page.getByLabel('Черновик дока').fill('Знак на скале')
    await button(page, 'Увеличить').click()
    await page.keyboard.press('Control+s')
    await expect(page.locator('.save-state')).toHaveText('Сохранено')
    await button(page, 'Проект').click()
    const file = page.waitForEvent('download')
    await button(page, 'Скачать проект').click()
    return readFile(await (await file).path())
  })
  await launch('author', assertRestored)
  await launch('other', async (page) => {
    await expect(page.locator('.sc-title')).toHaveText('Маяк в тумане')
    page.once('dialog', (d) => d.accept())
    await page
      .locator('#file')
      .setInputFiles({ name: 'campaign.json', mimeType: 'application/json', buffer: bytes })
    await assertRestored(page)
  })
})
