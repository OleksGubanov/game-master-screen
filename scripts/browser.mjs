import { verifyDesk } from './desk.mjs'
import { verifyRecipient } from './recipient.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
await mkdir('artifacts', { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const errors = [],
  report = { chromium: browser.version(), checks: [] }
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
page.setDefaultTimeout(5000)
let test = true
const origin = 'http://localhost:3217/'
await page.route('**/*', (r) =>
  r.request().url() === origin
    ? r.fulfill({
        path: resolve(test ? 'dist/check.html' : 'dist/GMS-Map-26.2.0.html'),
        contentType: 'text/html;charset=utf-8',
      })
    : r.abort(),
)
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text().slice(0, 300))
})
page.on('pageerror', (e) => errors.push(e.stack?.slice(0, 450)))
page.on('dialog', (d) => d.accept())
function ok(note) {
  report.checks.push(note)
  console.log('✓', note)
}
const label = (name, root = page) => root.getByLabel(name, { exact: true })
const click = (name, root) => label(name, root).click()
const shot = (name) => page.screenshot({ path: 'artifacts/' + name + '.png' })
const evaluate = (fn, args) => page.evaluate(fn, args)
async function sync() {
  await page.waitForFunction(() => document.querySelector('.status')?.textContent === 'Сохранено')
}
async function stage() {
  await page.waitForSelector('.mw-stage canvas')
  await sync()
}
async function stroke(x1, y1, x2, y2) {
  const b = await page.locator('.mw-stage canvas').first().boundingBox()
  const pt = (x, y) => [b.x + x * b.width, b.y + y * b.height]
  await page.mouse.move(...pt(x1, y1))
  await page.mouse.down()
  await page.mouse.move(...pt(x2, y2), { steps: 6 })
  await page.mouse.up()
}
const map = () => evaluate(() => [...probe.maps.values()][0].map)
const frame = () => evaluate(() => document.querySelector('#output canvas').toDataURL())
async function change(name, value) {
  const f = label(name)
  await f.fill(String(value))
  await f.press('Enter')
  if (await f.count()) await f.blur()
}
try {
  await page.goto(origin)
  await stage()
  await shot('01-atlas')
  await verifyDesk(browser)
  ok('Tooltips, shortcuts, context actions, layer drag, isometric snap, sky pad and light radius')
  await verifyRecipient(page, browser)
  ok('Isolated second Chromium page • only RGBA + seq, fixed and follow, revoke and late packet')
  report.benchmark = await evaluate(() => {
    const d = probe.maps.get('atlas')
    const start = performance.now()
    for (let i = 0; i < 12; i++) {
      d.v.cameras[d.v.map].x += i % 2 ? -0.2 : 0.2
      d.draw()
    }
    d.canvas.getContext('2d').getImageData(0, 0, 1, 1)
    return {
      width: d.canvas.width,
      height: d.canvas.height,
      frames: 12,
      drawAndFinalReadMs: Math.round(performance.now() - start),
    }
  })
  await click('Объекты')
  await click('Выбрать · Мира')
  await click('Открыть карточку')
  await page.locator('.dock .health').waitFor()
  await page.locator('.dock [title="Урон · Стойкость"]').click()
  assert.equal(await page.locator('.mw-meter strong').innerText(), '8 / 12')
  await click('Увеличить · Стойкость')
  assert.equal(await page.locator('.dock .health strong').innerText(), '9 / 12')
  await shot('02-cards')
  ok('Object Cards ↔ Map • реальные кнопки, одно значение')
  await evaluate(() => {
    const a = probe.core.layout.areas.find((a) => a.id !== 'atlas')
    const r = probe.core.execute({ type: 'close', id: a.id, replacement: 'vacant' })
    if (!r.ok) throw Error(r.reason)
  })
  await page.locator('.dock').waitFor({ state: 'detached' })
  await click('Второй док карты')
  const docks = page.locator('.mw')
  await docks.nth(1).waitFor()
  await click('Приблизить', docks.first())
  const zoom = await page.locator('.mw-foot [aria-label="Вписать карту"]').allTextContents()
  assert.deepEqual(zoom, ['120%', '100%'])
  await label('Карта', docks.nth(1)).selectOption({ label: 'Каменные своды' })
  const before = await docks.first().boundingBox()
  await evaluate(() => {
    const c = probe.core,
      a = c.layout.areas[0]
    const r = c.execute({ type: 'resize', id: a.id, side: 'right', at: a.rect.right + 60 })
    if (!r.ok) throw Error(r.reason)
  })
  await page.waitForTimeout(100)
  assert.notEqual((await docks.first().boundingBox()).width, before.width)
  await shot('03-docks')
  await sync()
  await page.reload()
  await stage()
  assert.deepEqual(await page.locator('.mw-foot [aria-label="Вписать карту"]').allTextContents(), zoom)
  assert.equal(await docks.nth(1).locator('.mw-map-select option:checked').innerText(), 'Каменные своды')
  const close = () =>
    evaluate(() => {
      const a = probe.core.layout.areas.find((a) => a.id !== 'atlas')
      const r = probe.core.execute({ type: 'close', id: a.id, replacement: 'vacant' })
      if (!r.ok) throw Error(r.reason)
    })
  await close()
  await click('Вернуть раскладку')
  await docks.nth(1).waitFor()
  assert.equal(await docks.nth(1).locator('.mw-map-select option:checked').innerText(), 'Каменные своды')
  await close()
  await click('Вся карта')
  await click('Панель инструментов')
  if (!(await page.locator('.mw-panel').isVisible())) await click('Панель инструментов')
  ok('SpatialDock • split, resize, close, restore, reload, independent cameras')
  const positions = () =>
    evaluate(() => {
      const d = probe.maps.get('atlas')
      return d.v.selection.map(
        (id) => probe.store.get('nodes', id).blocks.find((b) => b.kind === 'identification').location,
      )
    })
  await click('Партии и переходы')
  await click('Северный отряд · 2/2')
  const start = await positions()
  const anchor = await evaluate((p) => {
    const d = probe.maps.get('atlas'),
      point = d.transform().screen(p)
    return [point.x / d.stage.clientWidth, point.y / d.stage.clientHeight]
  }, start[0])
  await stroke(...anchor, anchor[0] + 0.06, anchor[1] + 0.02)
  const shifted = await positions()
  assert.ok(shifted[0].x > start[0].x)
  assert.ok(Math.abs(shifted[0].x - start[0].x - (shifted[1].x - start[1].x)) < 1e-5)
  await click('Отменить действие')
  assert.deepEqual(await positions(), start)
  ok('Pointer drag • formation offsets and single group undo')
  await click('Показ игрокам')
  await click('Показать кадр')
  const beforeFrame = await frame()
  assert.ok(beforeFrame.length > 10000)
  await click('Объекты')
  await click('Выбрать · Мира')
  assert.equal(await frame(), beforeFrame)
  await click('Уменьшить · Стойкость')
  assert.equal(await frame(), beforeFrame, 'private field must not affect the image')
  await click('Высоты')
  await click('Свойства инструмента')
  await click('Править высоты')
  const count = await evaluate(() => probe.store.journal.length)
  await stroke(0.38, 0.4, 0.6, 0.6)
  assert.equal(await evaluate(() => probe.store.journal.length), count)
  assert.equal(await frame(), beforeFrame)
  await click('Свет зоны')
  await label('Освещение зоны').check()
  await click('Поставить свет')
  await stroke(0.45, 0.48, 0.45, 0.48)
  await page.waitForFunction(() => probe.maps.get('atlas').layer.worker === true)
  const lampX = () => evaluate(() => probe.maps.get('atlas').v.draft.light.lamps[0].x)
  const firstLampX = await lampX()
  await stroke(0.45, 0.48, 0.52, 0.5)
  assert.ok((await lampX()) > firstLampX)
  await page.waitForFunction(() => !probe.maps.get('atlas').lightBusy)

  assert.equal(await frame(), beforeFrame)
  await shot('04-light')
  await sync()
  await page.reload()
  await stage()
  assert.equal(await page.locator('#output').isVisible(), false)
  await click('Применить')
  assert.equal((await map()).terrain.edits.length, 1)
  await click('Отменить действие')
  assert.equal((await map()).terrain.edits.length, 0)
  await click('Повторить действие')
  assert.equal((await map()).terrain.edits.length, 1)
  ok('Draft relief and lighting • no event or viewer changes, reload, apply and undo')
  await click('Показ игрокам')
  await label('Камера').selectOption('snapshot')
  await click('Показать кадр')
  const frozen = await frame()
  await click('Приблизить')
  await click('Объекты')
  await click('Выбрать · Мира')
  await click('Увеличить · Стойкость')
  assert.equal(await frame(), frozen)
  await click('Скрыть · Мира')
  assert.equal(await page.locator('#output').isVisible(), false)
  await click('Отменить действие')
  assert.equal(await page.locator('#output').isVisible(), false)
  await click('Вся карта')
  await click('Показ игрокам')
  await label('Камера').selectOption('free')
  await click('Показать кадр')
  const normal = await frame()
  await click('→')
  assert.notEqual(await frame(), normal)
  await click('Туман и обзор')
  await click('Свойства инструмента')
  await click('Скрыть всё')
  assert.ok(
    await evaluate(() => {
      const g = document.querySelector('#output canvas').getContext('2d')
      const data = g.getImageData(0, 0, 960, 540).data
      return !data.some((v, i) => i % 4 !== 3 && v > 28)
    }),
    'A fully covered frame must not contain bright pixels',
  )
  await click('Раскрыть', page.locator('.mw-panel'))
  await stroke(0.35, 0.31, 0.57, 0.33)
  assert.ok((await frame()).length > 10000)
  await click('Поставить наблюдателя')
  await stroke(0.5, 0.45, 0.5, 0.45)
  assert.ok((await map()).fog.los)
  await click('Убрать наблюдателя')
  await click('Открыть всё')
  await page.keyboard.press('Alt+h')
  assert.ok(await page.locator('#output').isHidden())
  ok('Public image • private fields, snapshot revocation, free camera, opaque mask, LOS, blackout')
  await click('Рисование')
  const history = await evaluate(() => probe.store.journal.length)
  for (const [i, k] of ['Перо', 'Линия', 'Рамка', 'Эллипс', 'Текст'].entries()) {
    await click(k, page.locator('.mw-strip'))
    if (k === 'Текст' || k === 'Перо') {
      await click('Свойства инструмента')
      if (k === 'Текст') await change('Заметка', 'Секретный вход')
      else await change('Диаметр пера, м', '0.9')
    }
    await stroke(0.32, 0.32 + i * 0.06, 0.57, 0.52 + i * 0.05)
  }
  assert.equal((await map()).marks.length, 5)
  assert.equal((await map()).marks.find((mark) => mark.kind === 'brush').diameter, 0.9)
  assert.equal(await evaluate(() => probe.store.journal.length), history + 5)
  await click('В токен')
  assert.equal((await map()).marks.length, 4)
  await click('Отменить действие')
  assert.equal((await map()).marks.length, 5)
  ok('Five annotation tools, one step per gesture, conversion, undo')
  await click('Партии и переходы')
  await click('Северный отряд · 2/2')
  await click('Перейти · Каменные своды')
  assert.equal((await map()).title, 'Каменные своды')
  await click('Перейти · Старая крепость')
  assert.equal((await map()).marks.length, 5)
  ok('Confirmed party travel and return retain edits')
  await click('Карта и сетка')
  await click('Гекс · грань')
  await label('Привязка к центрам').check()
  await change('Шаг, м', '1.5')
  assert.equal((await map()).grid.size, 1.5)
  await click('Гекс · вершина')
  await click('Измерить')
  await stroke(0.25, 0.38, 0.54, 0.52)
  assert.equal(await evaluate(() => [...probe.maps.values()][0].measure.length), 2)
  const png = Buffer.from(
    await evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 1200
      c.height = 750
      const g = c.getContext('2d')
      g.fillStyle = '#808080'
      g.fillRect(0, 0, 1200, 750)
      return c.toDataURL().split(',')[1]
    }),
    'base64',
  )
  const upload = () =>
    page
      .locator('.mw-panel input[type=file]')
      .setInputFiles({ name: 'Dungeon.png', mimeType: 'image/png', buffer: png })
  await click('Карта и сетка')
  await upload()
  await page.waitForFunction(() => [...probe.maps.values()][0].map.title === 'Dungeon')
  await change('Ширина, м', '60')
  await click('Добавить объект')
  await stroke(0.5, 0.5, 0.5, 0.5)
  assert.equal(Object.keys((await map()).tokens).length, 1)
  await change('Имя объекта', 'Безымянный путник')
  await click('Добавить ресурс')
  await label('Название нового ресурса').fill('Решимость')
  await page.locator('.mw-ask button.primary').click()
  await label('Начальное значение и предел').fill('15')
  await page.locator('.mw-ask button.primary').click()
  await click('Уменьшить · Решимость')
  assert.equal(await page.locator('.mw-meter strong').innerText(), '14 / 15')
  await click('Токены')
  await click('Сохранить как шаблон')
  await label('Имя шаблона').fill('Разведчик')
  await page.locator('.mw-ask button.primary').click()
  await label('Рамка').selectOption('diamond')
  assert.equal(Object.values((await map()).tokens)[0].override.frame, 'diamond')
  await click('Сбросить свои настройки')
  assert.equal(Object.values((await map()).tokens)[0].override.frame, undefined)
  ok('User resource and reusable style via UI • creation, overrides and reset')
  await click('Высоты')
  await click('Свойства инструмента')
  await upload()
  await click('Применить')
  assert.ok((await map()).terrain.source)
  await sync()
  await page.reload()
  await stage()
  assert.equal((await map()).width, 60)
  assert.ok((await map()).terrain.source)
  const z = await evaluate(() => [...probe.maps.values()][0].layer.r.z[200])
  assert.ok(Math.abs(z - 1280 / 255) < 1e-4)
  ok('Import map and gray heights, both hexes, distance, calibration, anonymous node, restart')
  await click('Проект и файлы')
  const downloading = page.waitForEvent('download')
  await click('Скачать проект JSON')
  const file = await downloading
  const archive = JSON.parse(await readFile(await file.path(), 'utf8'))
  assert.equal(archive.format, 2)
  assert.ok(JSON.stringify(archive).includes('"diameter":0.9'))
  await click('Закрыть', page.locator('#files'))
  await sync()
  const result = await evaluate(async () => {
    const { save, db, load, capture } = probe,
      rev = (await load(db)).revision
    try {
      await save(db, capture(), rev - 1)
      return false
    } catch {
      return (await load(db)).revision === rev
    }
  })
  assert.ok(result)
  ok('JSON with media and workspace, actual IndexedDB compare-and-swap rollback')
  await click('Проект и файлы')
  await click('Новый чистый проект')
  await page.waitForFunction(() => window.probe?.maps.get('atlas')?.map.title === 'Новая карта')
  await stage()
  const hasBackup = await evaluate(async () => !!(await probe.load(probe.db, 'backup'))?.data)
  assert.equal(hasBackup, true)
  await click('Проект и файлы')
  await page.locator('#files input[type=file]').setInputFiles({
    name: 'restore.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(archive)),
  })
  await page.waitForFunction(() => window.probe?.maps.get('atlas')?.map.title === 'Dungeon')
  await stage()
  assert.equal((await map()).width, 60)
  ok('Project replacement • clean project, backup, full JSON restore and restart')
  test = false
  await page.reload()
  await stage()
  assert.equal(await evaluate(() => typeof window.probe), 'undefined')
  await page.locator('.mw-map-select select').selectOption({ label: 'Старая крепость' })
  await click('Объекты')
  for (const [width, height] of [
    [1024, 680],
    [390, 844],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(150)
    assert.ok(
      await evaluate(
        () =>
          document.documentElement.scrollWidth === innerWidth &&
          document.querySelector('.mw canvas').width > 100,
      ),
    )
    if (width === 390) await shot('05-narrow')
  }
  ok('Standalone release entry • no test API, 390 / 1024 / 1366 px')
  assert.deepEqual(errors, [])
  await writeFile('artifacts/verification.json', JSON.stringify(report, null, 2))
} catch (e) {
  console.error(errors)
  console.error((await page.locator('body').innerText()).slice(-800))
  await shot('failure')
  throw e
} finally {
  await browser.close()
}
