// A repeatable, end-to-end latency sample. Includes the public window and
// the acknowledgement from capturePage. It is not a physical display test.
import { _electron as electron } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const profile = mkdtempSync(join(tmpdir(), 'gms-map-session-'))
const app = await electron.launch({
  args: [
    '--disable-gpu',
    ...(process.platform === 'linux' && !process.env.DISPLAY
      ? ['--ozone-platform=headless', '--screen-info={1460x960}{1280x720}']
      : []),
    resolve('dist/test-app'),
  ],
  env: { ...process.env, GMS_TEST_PROFILE: profile },
  executablePath: process.env.ELECTRON_BIN,
})
try {
  const page = await app.firstWindow()
  await page.waitForFunction(() => window.gmsTest?.maps?.size)
  await page.evaluate(async () => {
    const { providers, maps, world, capture, store, move, io } = gmsTest
    const d = maps.get('atlas')
    const c = document.createElement('canvas')
    c.width = 2048
    c.height = 1280
    const g = c.getContext('2d')
    g.fillStyle = '#74967d'
    g.fillRect(0, 0, c.width, c.height)
    let seed = 27
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    // Varying texture prevents a trivial one-colour PNG shortcut.
    for (let i = 0; i < 28000; i++) {
      g.fillStyle = i % 2 ? '#e3b69d90' : '#2b4d5980'
      g.fillRect(rand() * c.width, rand() * c.height, rand() * 36, rand() * 24)
    }
    const blob = await new Promise((r) => c.toBlob(r))
    const key = await providers.import(new File([blob], 'texture.png', { type: 'image/png' }))
    const n = world.edit(capture().first).newNode('Путник')
    n.secret = false
    store.dispatch('node.create', { node: n })
    move(store, d.map.id, [n.id], { x: 15, y: 12.5 }, { place: true })
    d.edit('setup', (m, w) => {
      m.image = key
      m.public = true
      m.tokens[n.id].public = true
      m.grid.public = true
      m.fog.strokes.push({ kind: 'brush', points: [{ x: 8, y: 4 }], radius: 3, cover: true })
      w.zones[m.zone].light.enabled = true
    })
    await io.flush()
  })
  const win = app.waitForEvent('window')
  await page.getByRole('button', { name: 'Подключить', exact: true }).click()
  const player = await win
  await page.waitForFunction(() => gmsTest.module.director.status === 'hidden')
  await page.locator('.pw-control').getByText('Показать', { exact: true }).click()
  await page.waitForFunction(() => gmsTest.module.director.status === 'live')
  await player.evaluate(() => {
    window.initialCanvas = document.querySelector('canvas')
  })
  const run = await page.evaluate(async () => {
    const {
      maps,
      move,
      store,
      module: { director: d },
    } = gmsTest
    const atlas = maps.get('atlas'),
      id = Object.keys(atlas.map.tokens)[0]
    const times = {},
      original = JSON.stringify(d.active),
      session = d.session
    const settled = async (rev) => {
      const start = performance.now()
      while (
        !d.confirmed ||
        d.pending ||
        d.busy ||
        d.dirty ||
        d.confirmed.rev <= rev ||
        d.rev !== d.confirmed.rev
      ) {
        if (performance.now() - start > 12000) throw Error('No confirmed frame · ' + d.status)
        await new Promise((r) => setTimeout(r, 2))
      }
      if (session !== d.session || original !== JSON.stringify(d.active))
        throw Error('Public camera or source changed')
    }
    for (const [action, count] of [
      ['move', 20],
      ['fog', 6],
      ['light', 6],
      ['grid', 6],
      ['burst', 1],
    ]) {
      const samples = []
      for (let i = 0; i < count; i++) {
        const rev = d.rev,
          t = performance.now()
        if (action === 'move') move(store, atlas.map.id, [id], { x: 15.5 + i / 2, y: 12.5 })
        if (action === 'fog')
          atlas.edit('cover', (m) =>
            m.fog.strokes.push({
              kind: 'brush',
              points: [{ x: 32, y: 8 + i }],
              radius: 0.8,
              cover: true,
            }),
          )
        if (action === 'light')
          atlas.edit('light', (m, w) => (w.zones[m.zone].light.ambient = 0.3 + i * 0.12))
        if (action === 'grid') atlas.edit('grid', (m) => (m.grid.x = i + 0.2))
        if (action === 'burst')
          for (let j = 0; j < 20; j++) move(store, atlas.map.id, [id], { x: 10 + j / 2, y: 16 })
        await settled(rev)
        samples.push(Math.round(performance.now() - t))
      }
      samples.sort((a, b) => a - b)
      times[action] = {
        ms: samples,
        median: samples[Math.ceil(count / 2) - 1],
        p95: samples[Math.ceil(count * 0.95) - 1],
      }
    }
    return { size: d.size, times, position: store.get('nodes', id).blocks[0].location.x }
  })
  const retained = await player.evaluate(
    () => document.querySelector('canvas') === window.initialCanvas,
  )
  console.log(JSON.stringify({ ...run, retained }))
  assert.equal(run.position, 19.5)
  if (process.env.GMS_BASELINE !== '1')
    assert.equal(retained, true, 'the player canvas was replaced')
} finally {
  await app.close()
}
