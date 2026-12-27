import { build } from 'esbuild'
import { test, expect } from '@playwright/test'
test('P08 P16 private field, hidden token and layer edits do not change a single output pixel', async ({
  page,
}) => {
  const bundle = await build({
    entryPoints: ['tests/visibility.mjs'],
    bundle: true,
    write: false,
    globalName: 'fixture',
    platform: 'browser',
  })
  await page.route('**/empty', (route) =>
    route.fulfill({ body: '<!doctype html>', contentType: 'text/html' }),
  )
  await page.goto('/empty')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const result = await page.evaluate(() => fixture.compare())
  expect(result).toEqual({
    same: true,
    different: true,
    card: 'Guide\n',
    text: 'Public',
    access: false,
    shared: true,
  })
})
