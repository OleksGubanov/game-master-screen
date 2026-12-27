import assert from 'node:assert/strict'
import { resolve } from 'node:path'

export async function verifyDesk(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route('**/*', (r) =>
    r.request().url() === 'http://localhost:3218/'
      ? r.fulfill({ path: resolve('dist/check.html'), contentType: 'text/html;charset=utf-8' })
      : r.abort(),
  )
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const menu = page.locator('sl-menu')
  async function world(p) {
    return page.evaluate((p) => {
      const d = probe.maps.get('atlas'),
        r = d.canvas.getBoundingClientRect(),
        q = d.transform().screen(p)
      return { x: q.x + r.x, y: q.y + r.y }
    }, p)
  }
  async function clickWorld(p, button = 'left') {
    const at = await world(p)
    await page.mouse.click(at.x, at.y, { button })
  }
  try {
    await page.goto('http://localhost:3218/')
    await page.locator('.mw canvas[aria-label]').waitFor()
    assert.ok(await page.locator('.mw-panel').isHidden())
    await btn('Рисование').hover()
    await page.getByRole('tooltip').waitFor()
    assert.match(await page.getByRole('tooltip').innerText(), /Толщина пера/)
    await page.locator('.mw-stage canvas').focus()
    await page.keyboard.press('b')
    assert.equal(await page.locator('.mw-stage canvas').getAttribute('data-tool'), 'brush')
    await page.keyboard.press('v')
    const location = await page.evaluate(() => {
      const d = probe.maps.get('atlas')
      const id = Object.keys(d.map.tokens)[0]
      return {
        id,
        p: probe.store.get('nodes', id).blocks.find((b) => b.kind === 'identification').location,
      }
    })
    const fixed = () => page.evaluate((id) => probe.maps.get('atlas').map.tokens[id].locked, location.id)
    await clickWorld(location.p, 'right')
    await menu.getByRole('menuitem', { name: 'Закрепить на месте' }).click()
    assert.equal(await fixed(), true)
    await btn('Отменить действие').click()
    assert.equal(await fixed(), false)
    await page.locator('.mw-stage canvas').focus()
    await page.keyboard.press('Shift+F10')
    await menu.waitFor()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await page.getByLabel('Имя объекта', { exact: true }).waitFor()
    await btn('Закрыть панель').click()
    await clickWorld({ x: 3, y: 2 }, 'right')
    await page.keyboard.press('Escape')
    assert.equal(await menu.count(), 0)

    await btn('Слои').click()
    await btn('Новый слой').click()
    await page.getByLabel('Название слоя').fill('Маршрут')
    await btn('Готово').click()
    let rows = page.locator('.mw-layer-row')
    assert.match(await rows.nth(0).innerText(), /Маршрут/)
    const first = await rows.nth(0).locator('.mw-grip').boundingBox()
    const second = await rows.nth(1).boundingBox()
    await page.mouse.move(first.x + 6, first.y + 7)
    await page.mouse.down()
    await page.mouse.move(first.x + 6, first.y + 18, { steps: 4 })
    await page.mouse.move(first.x + 6, second.y + second.height - 2, { steps: 8 })
    await page.mouse.up()
    assert.match(await rows.nth(1).innerText(), /Маршрут/)
    await btn('Отменить действие').click()
    assert.match(await rows.nth(0).innerText(), /Маршрут/)

    await btn('Карта и сетка').click()
    for (const name of ['Ромб 1:1', 'Изометрия 30°', 'Изометрия 2:1']) {
      await btn(name).click()
      assert.equal(await btn(name).getAttribute('aria-pressed'), 'true')
    }
    await page.getByLabel('Привязка к центрам', { exact: true }).check()
    await page.screenshot({ path: 'artifacts/06-grid.png' })
    await btn('Закрыть панель').click()
    await clickWorld({ x: 2.75, y: 1.48 }, 'right')
    await menu.getByRole('menuitem', { name: 'Создать объект здесь' }).click()
    const pos = await page.evaluate(() => {
      const d = probe.maps.get('atlas')
      return probe.store.get('nodes', d.v.selection[0]).blocks.find((b) => b.kind === 'identification')
        .location
    })
    // The point is inside the diamond centred on (2,1.5) on the 2 m grid.
    assert.ok(Math.abs(pos.x - 2) < 1e-9 && Math.abs(pos.y - 1.5) < 1e-9)

    await btn('Освещение').click()
    await clickWorld({ x: 10, y: 8 })
    const at = await world({ x: 19, y: 8 }),
      next = await world({ x: 16, y: 8 })
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    await page.mouse.move(next.x, next.y, { steps: 8 })
    await page.mouse.up()
    const radius = await page.evaluate(() => probe.maps.get('atlas').v.draft.light.lamps[0].range)
    assert.ok(Math.abs(radius - 6) < 0.06)
    await btn('Свойства инструмента').click()
    const pad = page.locator('.mw-sky .tp-p2dpv_p')
    await pad.click({ position: { x: 40, y: 38 } })
    const azimuth = await page.evaluate(() => probe.maps.get('atlas').v.draft.light.sun.angle)
    assert.notEqual(azimuth, 315)
    await btn('Применить').click()
    const committed = await page.evaluate(() => probe.maps.get('atlas').zone.light)
    assert.equal(committed.sun.angle, azimuth)
    assert.equal(committed.lamps[0].range, radius)
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}
