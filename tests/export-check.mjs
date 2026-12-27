import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'

export async function exportCheck(page, scope, format = '0', save) {
  const mode = scope.locator('.mode')
  const previous = await mode.inputValue()
  await mode.selectOption('exporter')
  const panel = scope
  await panel.getByLabel('Размер полотна').selectOption('manual')
  await panel.getByLabel('Формат').selectOption(format)
  await panel.getByLabel('Фон', { exact: true }).selectOption('transparent')
  await panel.locator('.download-icon:enabled').waitFor()
  const preview = panel.locator('.stage img')
  await preview.waitFor()
  const info = await preview.evaluate(async (img) => {
    await img.decode()
    const c = document.createElement('canvas')
    const w = (c.width = img.naturalWidth),
      h = (c.height = img.naturalHeight)
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, w, h).data
    let opaque = 0,
      bright = 0,
      colors = new Set()
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 200) opaque++
      if (data[i] > 160) bright++
      if (colors.size < 1000) colors.add(data[i] * 65536 + data[i + 1] * 256 + data[i + 2])
    }
    return { w, h, opaque, bright, colors: colors.size, corner: data[3] }
  })
  assert.equal(info.corner, 0)
  assert(info.bright > 100 && info.opaque > 1000 && info.colors > 100, JSON.stringify(info))
  const pending = page.waitForEvent('download')
  await panel.getByLabel('Скачать PNG').click()
  const download = await pending
  const bytes = await readFile(await download.path())
  assert.equal(bytes.toString('ascii', 1, 4), 'PNG')
  assert.deepEqual(
    [bytes.readUInt32BE(16), bytes.readUInt32BE(20)],
    [
      [800, 1200],
      [900, 1200],
      [1024, 1024],
      [512, 512],
      [1920, 1080],
      [744, 1039],
    ][+format],
  )
  if (format === '5') {
    assert.equal(bytes.toString('ascii', 37, 41), 'pHYs')
    assert.equal(bytes.readUInt32BE(41), 11811)
  }
  if (save) {
    await mkdir('docs/examples', { recursive: true })
    await download.saveAs('docs/examples/' + save + '.png')
  }
  await mode.selectOption(previous)
  return bytes
}
