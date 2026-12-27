import { test, expect } from '@playwright/test'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const status = (page, label) => expect(page.locator('.badge')).toHaveText(label)
const click = (page, label) => button(page, label).click()
const select = (p, item) => click(p, 'Выбрать · ' + item)
const frame = (w) => w.evaluate(() => document.querySelector('canvas')?.toDataURL())
const ack = (p) => p.locator('.monitor img').getAttribute('src')
async function changed(p, previous) {
  await expect.poll(async () => !!(await ack(p)) && previous !== (await ack(p))).toBe(true)
}
async function open(p) {
  const opened = p.waitForEvent('popup')
  await click(p, 'Подключить')
  const w = await opened
  await status(p, 'Скрыто')
  expect(await w.evaluate(() => opener === null)).toBe(true)
  return w
}
async function publish(p) {
  await click(p, 'Показать')
  await status(p, 'В эфире')
}
const packets = (p) => p.evaluate(() => window.packets)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.packets = []
    const raw = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (data, ...args) {
      if (data?.scene) window.packets.push(data)
      return raw.call(this, data, ...args)
    }
  })
  await page.goto('/')
  await expect(page.locator('.picture canvas')).toBeVisible()
})
test('P01 P02 P03 P05 P08 layered projection, no user metadata or secrets on the wire', async ({
  page: p,
}) => {
  const w = await open(p)
  const start = await frame(w)
  await click(p, 'Добавить слой · Послание')
  await click(p, 'Добавить слой · Адель')
  await p.getByLabel('X, %', { exact: true }).fill('12')
  await p.getByLabel('X, %', { exact: true }).press('Tab')
  expect((await frame(w)) === start).toBe(true)
  await publish(p)
  const scene = (await packets(p))[0].scene
  expect(scene.layers.map((l) => l.type)).toEqual(['image', 'text', 'text'])
  expect(scene.layers[1].value).toContain('Дозорные')
  expect(scene.layers[2].value).toContain('Проводница')
  expect(scene.layers[2].x).toBe(12)
  // Inspect the envelope separately from compressed bytes. Random base64
  // substrings such as GPS are not EXIF records.
  const jpeg = Buffer.from(scene.layers[0].value.split(',')[1], 'base64')
  expect(jpeg.readUInt16BE(0)).toBe(0xffd8)
  for (let pos = 2; pos < jpeg.length; ) {
    const marker = jpeg.readUInt16BE(pos)
    if (marker === 0xffda) break
    expect([0xffe1, 0xffed, 0xfffe]).not.toContain(marker)
    pos += 2 + jpeg.readUInt16BE(pos + 2)
  }
  scene.layers[0].value = ''
  expect(
    /СЕКРЕТ|ТАЙНЫЙ|ПСЕВДОНИМ|ЗАКРЫТЫЙ|file:|DT82|gms-map-project|"id"|GPS|filename/.test(
      JSON.stringify(scene),
    ),
  ).toBe(false)
  expect((await frame(w)) === (await ack(p))).toBe(true)
  const shown = await frame(w)
  await p.locator('.layer').first().getByLabel('Ниже').click()
  await p.locator('.layer').first().getByLabel('Скрыть слой').click()
  await p.getByLabel('Фон', { exact: true }).evaluate((el) => {
    el.value = '#222233'
    el.dispatchEvent(new Event('change'))
  })
  expect((await frame(w)) === shown).toBe(true)
  await click(p, 'Обновить')
  await expect(p.locator('.monitor-bar')).toContainText('№2')
  expect((await packets(p)).at(-1).scene.layers).toHaveLength(2)
  expect((await frame(w)) !== shown).toBe(true)
  await click(p, 'Отменить подготовку')
  expect((await packets(p)).length).toBe(2)
  await click(p, 'Скрыть')
  await status(p, 'Скрыто')
  expect((await frame(w)) === start).toBe(true)
})
test('P06 P07 P09 P16 fit, follow, independent and fixed public cameras, light and fog', async ({
  page: p,
}) => {
  const w = await open(p)
  await select(p, 'Лисья бухта')
  await publish(p)
  let previous = await ack(p)
  const mode = (v) => p.getByLabel('Камера карты').selectOption(v)
  await mode('follow')
  await click(p, 'Обновить')
  await changed(p, previous)
  previous = await ack(p)
  await click(p, 'Влево')
  await changed(p, previous)
  previous = await ack(p)
  await mode('fixed')
  await click(p, 'Обновить')
  await expect(p.locator('.monitor-bar')).toContainText('№4')
  await mode('follow')
  await click(p, 'Вправо')
  await expect(p.locator('.monitor-bar')).toContainText('№5')
  expect((await ack(p)) === previous).toBe(true)
  await click(p, 'Настройки источника')
  await click(p, 'Шаг Адель')
  await changed(p, previous)
  previous = await ack(p)
  await click(p, 'Сменить свет')
  await changed(p, previous)
  await click(p, 'Закрыть')
  await mode('free')
  await click(p, 'Приблизить')
  await click(p, 'Вправо')
  previous = await ack(p)
  await click(p, 'Обновить')
  await changed(p, previous)
  await click(p, 'Заморозить')
  previous = await ack(p)
  await click(p, 'Настройки источника')
  await click(p, 'Шаг Адель')
  expect((await frame(w)) === previous).toBe(true)
  await click(p, 'Сменить туман')
  await status(p, 'Доступ отозван')
  await click(p, 'Закрыть')
  await publish(p)
  const rgb = await w.evaluate(() => {
    const c = document.querySelector('canvas')
    return [...c.getContext('2d').getImageData(c.width * 0.8, c.height * 0.5, 1, 1).data]
  })
  expect(rgb).toEqual([12, 16, 26, 255])
})
test('P07 P09 map snapshot survives world changes and expires with parent access', async ({
  page: p,
}) => {
  const w = await open(p)
  await select(p, 'Лисья бухта')
  await expect(p.locator('.picture canvas')).toBeVisible()
  await click(p, 'Снимок слоя')
  await select(p, 'Снимок · Лисья бухта')
  await publish(p)
  const still = await frame(w)
  await select(p, 'Лисья бухта')
  await click(p, 'Настройки источника')
  await click(p, 'Шаг Адель')
  expect((await frame(w)) === still).toBe(true)
  await click(p, 'Запретить источник')
  await status(p, 'Доступ отозван')
  await click(p, 'Настройки источника')
  await click(p, 'Разрешить источник')
  await select(p, 'Снимок · Лисья бухта')
  await expect(button(p, 'Показать')).toBeDisabled()
  await p.reload()
  await expect(p.locator('.picture')).toContainText('недоступен')
})
test('P10 P11 rapid blackout, reconnect and no replay on undo', async ({ page: p }) => {
  const w = await open(p)
  const start = await frame(w)
  await p.evaluate(() => {
    document.querySelector('[aria-label="Показать"]').click()
    for (let j = 0; j < 10; j++) document.querySelector('.blackout').click()
  })
  await status(p, 'Скрыто')
  await p.keyboard.press('Control+z')
  expect((await frame(w)) === start).toBe(true)
  await publish(p)
  await p.keyboard.press('Control+Shift+b')
  await status(p, 'Скрыто')
  await w.close()
  await status(p, 'Окно не подключено')
  expect((await frame(await open(p))) === start).toBe(true)
})
test('P14 real DockRenderer resize, close, undo, zoom, source persistence and safe restart', async ({
  page: p,
}) => {
  const w = await open(p)
  await publish(p)
  const previous = await frame(w)
  await click(p, 'Приблизить контроль')
  const area = p.locator('.sd-area').nth(1)
  const edge = area.locator('.sd-edge[data-edge=left]').first()
  const rect = await edge.boundingBox()
  await p.mouse.move(rect.x + 3, rect.y + 120)
  await p.mouse.down()
  await p.mouse.move(rect.x + 80, rect.y + 120, { steps: 8 })
  await p.mouse.up()
  await expect.poll(async () => (await edge.boundingBox()).x).toBeGreaterThan(rect.x + 40)
  await area.locator('[data-action=menu]').first().click()
  await p.getByRole('menuitem', { name: /Закрыть док/ }).click()
  await expect(p.locator('.pw-control')).toHaveCount(0)
  expect((await frame(w)) === previous).toBe(true)
  await p.keyboard.press('Control+Alt+z')
  await expect(p.locator('.monitor-bar')).toContainText('125%')
  expect((await frame(w)) === previous).toBe(true)
  await select(p, 'Старый храм')
  await click(p, 'Добавить слой · Послание')
  await p.reload()
  await status(p, 'Окно не подключено')
  await expect(p.locator('.layer')).toHaveCount(2)
  await expect(p.locator('.layerlist')).toContainText('Старый храм')
  await expect(p.locator('.monitor-bar')).toContainText('125%')
  await expect.poll(() => w.isClosed()).toBe(true)
  expect(await packets(p)).toHaveLength(0)
})
test('P15 live video, pause, continue and a separately running audio element', async ({
  page: p,
}) => {
  const w = await open(p)
  await select(p, 'Полярная ночь')
  await p.evaluate(async () => {
    const v = document.createElement('audio')
    v.src = document.querySelector('.source img').src
    const ctx = new AudioContext()
    const dest = ctx.createMediaStreamDestination()
    ctx.createConstantSource().connect(dest)
    v.srcObject = dest.stream
    v.muted = true
    window.unrelated = v
    await v.play()
  })
  await publish(p)
  await expect.poll(async () => (await packets(p)).length).toBeGreaterThan(2)
  await click(p, 'Пауза видео')
  await status(p, 'На паузе')
  const paused = await frame(w)
  await p.waitForTimeout(500)
  expect((await frame(w)) === paused).toBe(true)
  expect(await p.evaluate(() => unrelated.paused)).toBe(false)
  await click(p, 'Пуск видео')
  await expect.poll(async () => (await frame(w)) !== paused).toBe(true)
  await click(p, 'Затемнить · Ctrl+Shift+B')
  await status(p, 'Скрыто')
})
test('P08 P14 offline file adapter, original filename stays private, persists across reload', async ({
  page: p,
}) => {
  const w = await open(p)
  await p
    .locator('input[type=file]')
    .setInputFiles({
      name: 'private-name.png',
      mimeType: 'image/png',
      buffer: Buffer.from(await p.locator('.picture canvas').screenshot()),
    })
  await select(p, 'private-name.png')
  await publish(p)
  expect(JSON.stringify(await packets(p)).includes('private-name')).toBe(false)
  expect((await ack(p)) === (await frame(w))).toBe(true)
  await p.reload()
  await expect(p.locator('.picture canvas')).toBeVisible()
  await expect(p.locator('.layerlist')).toContainText('private-name')
})
test('P06 portable aspect ratio and DPI, review copy at own zoom', async ({ page: p }) => {
  const w = await open(p)
  await w.setViewportSize({ width: 500, height: 770 })
  await expect.poll(() => w.evaluate(() => document.querySelector('canvas')?.width)).toBe(500)
  await status(p, 'Скрыто')
  await select(p, 'Лисья бухта')
  await publish(p)
  await expect(p.locator('.monitor-bar')).toContainText('500 × 770')
  const original = await frame(w)
  await click(p, 'Отдалить контроль')
  expect((await frame(w)) === original).toBe(true)
  const session = await w.context().newCDPSession(w)
  await session.send('Emulation.setDeviceMetricsOverride', {
    width: 500,
    height: 770,
    deviceScaleFactor: 1.5,
    mobile: false,
  })
  await w.evaluate(() => dispatchEvent(new Event('resize')))
  await status(p, 'Скрыто')
  await publish(p)
  await expect(p.locator('.monitor-bar')).toContainText('750 × 1155')
  expect((await ack(p)) === (await frame(w))).toBe(true)
})
