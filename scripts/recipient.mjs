import assert from 'node:assert/strict'
import { build } from 'esbuild'
// Two isolated browser pages. The test harness carries only a frame between
// pages. This deliberately exercises no hardware or Presentation transport.
export async function verifyRecipient(page, browser) {
  const player = await browser.newPage({ viewport: { width: 480, height: 270 } })
  const { outputFiles } = await build({
    stdin: {
      contents:
        "import {consumer} from './modules/map/src/presentation.mjs'; window.receive=consumer(document.querySelector('canvas'))",
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'iife',
    write: false,
  })
  await player.setContent('<body style="margin:0"><canvas style="width:100%"></canvas></body>')
  await player.addScriptTag({ content: outputFiles[0].text })
  async function deliver(frame) {
    return player.evaluate((f) => {
      const p = f.pixels
      const pixels = p ? new ImageData(new Uint8ClampedArray(p.data), p.width, p.height) : null
      return window.receive({ seq: f.seq, pixels })
    }, frame)
  }
  try {
    const frames = await page.evaluate(() => {
      const { source, maps } = probe,
        d = maps.get('atlas')
      const list = [],
        previous = source.sink
      source.sink = (f) => {
        if (
          Object.keys(f).sort().join(',') !== 'pixels,seq' ||
          (f.pixels && !(f.pixels instanceof ImageData))
        )
          throw Error('Неверная проекция')
        const p = f.pixels
        list.push({
          seq: f.seq,
          pixels: p && { width: p.width, height: p.height, data: Array.from(p.data) },
        })
      }
      try {
        source.start(d.v.map, 'fixed', () => d.cam, 160, 90)
        const old = { ...d.cam }
        d.setCamera({ ...d.cam, x: d.cam.x + 2 })
        source.update()
        source.start(d.v.map, 'follow', () => d.cam, 160, 90)
        d.setCamera(old)
        source.clear()
        return list.filter((f) => f.pixels).concat(list.at(-1))
      } finally {
        source.sink = previous
      }
    })
    const [fixed, still, other, back, off] = frames
    assert.deepEqual(fixed.pixels, still.pixels)
    assert.notDeepEqual(fixed.pixels, other.pixels)
    assert.deepEqual(back.pixels, fixed.pixels)
    assert.equal(await deliver(back), true)
    assert.equal(await player.evaluate(() => typeof probe), 'undefined')
    assert.ok(await player.evaluate(() => document.querySelector('canvas').toDataURL().length > 1000))
    await player.screenshot({ path: 'artifacts/06-recipient.png' })
    assert.equal(await deliver(off), true)
    assert.equal(await deliver(back), false)
    assert.equal(await player.evaluate(() => document.querySelector('canvas').width), 1)
  } finally {
    await player.close()
  }
}
