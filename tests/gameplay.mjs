import { _electron as electron, expect } from '@playwright/test'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const profile = mkdtempSync(join(tmpdir(), 'gms-game-'))
const evidence = process.env.GMS_EVIDENCE
if (evidence) mkdirSync(evidence, { recursive: true })
const virtual = process.platform === 'linux' && !process.env.DISPLAY
let app, page
const errors = []
async function launch() {
  app = await electron.launch({
    args: [
      '--disable-gpu',
      ...(virtual ? ['--ozone-platform=headless', '--screen-info={1460x960}{1280x720}'] : []),
      resolve('dist/test-app'),
    ],
    executablePath: process.env.ELECTRON_BIN,
    env: { ...process.env, GMS_TEST_PROFILE: profile },
    timeout: 25000,
  })
  page = await app.firstWindow()
  page.setDefaultTimeout(6500)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack?.slice(0, 500))
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 300))
  })
  await page.waitForFunction(() => !!window.gmsTest)
}
const shot = async (name, w = page) => {
  if (evidence) await w.screenshot({ path: join(evidence, name + '.png') })
}
const button = (name, root = page) => root.getByRole('button', { name, exact: true })
const click = async (name, root = page) => button(name, root).click()
const go = (fn) => page.evaluate(fn)
const ask = async (name) => {
  await page.locator('.mw-ask input').fill(name)
  await page.locator('.mw-ask button.primary').click()
}
const closeDock = async (id) => {
  const dock = page.locator('.sd-area[data-id="' + id + '"]')
  await dock.locator('[data-action="menu"]').click()
  await page.locator('.sd-menu [title="Закрыть док"]').click()
  await expect(dock).toHaveCount(0)
}
const status = (text) =>
  expect(page.locator('.pw-control .badge')).toHaveText(text, { timeout: 10000 })
try {
  await launch()
  const displays = await go(async () => (await presentationHost.list()).displays)
  console.log('Displays', displays)
  await click('Библиотека')
  await click('Создать в библиотеке')
  await click('Карточка объекта')
  await ask('Мира')
  await shot('card-edit')
  const card = page.locator('.dock[data-type="workspace"]').first()
  await expect(card).toHaveAttribute('data-mode', 'editor')
  const name = card.getByLabel('Имя', { exact: true })
  await name.fill('Мираэль')
  await closeDock('cards')
  await click('Доки')
  await click('Вернуть карточку · Мира')
  await expect(card).toHaveAttribute('data-mode', 'editor')
  await click('Применить изменения карточки')
  await expect(page.locator('.material-list')).toContainText('Мираэль')
  await shot('library')
  const lib = page.locator('.material-list')
  await click('Копия · Мираэль', card)
  await expect(lib).toContainText('Мираэль · копия')
  await click('Просмотр карточки', card)
  await expect(card).toHaveAttribute('data-mode', 'viewer')
  await click('Изменить карточку', card)
  await click('Удалить · Мираэль · копия', card)
  await click('Удалить', page.locator('dialog'))
  await expect(lib).not.toContainText('копия')
  await click('Открыть · Мираэль', lib)
  console.log('G01 Duplicate, select view, return to editor, delete, original still present')
  console.log('G01 Library creation, edited draft, close and reopen dock, apply')
  await click('Создать узел сценария')
  await page.getByLabel('Имя нового узла').fill('Маяк')
  await click('Создать узел и ссылку')
  await page.locator('.sc-more').click()
  await click('Свойства узла')
  await page.getByLabel('Имя узла', { exact: true }).fill('Старый маяк')
  await page.getByLabel('Описание узла').fill('PRIVATE_NOTE')
  await click('Применить свойства')
  await expect(page.locator('.sc-link')).toHaveText('Старый маяк')
  await click('Дублировать полотно')
  await expect(page.locator('.sc-title')).toContainText('копия')
  await expect(page.locator('.sc-link')).toHaveText('Старый маяк')
  await click('Удалить полотно')
  await click('Удалить', page.locator('dialog'))
  await expect(page.locator('.sc-title')).not.toContainText('копия')
  await expect(page.locator('.sc-link')).toHaveText('Старый маяк')
  console.log('G02 Scenario link creation, node properties, duplication and removal')

  const png = await go(() => {
    const c = document.createElement('canvas')
    c.width = 400
    c.height = 250
    const g = c.getContext('2d')
    g.fillStyle = '#9b4b32'
    g.fillRect(0, 0, 400, 250)
    return c.toDataURL().split(',')[1]
  })
  await click('Создать в библиотеке')
  const chooser = page.waitForEvent('filechooser')
  await click('Карта из файла')
  await (
    await chooser
  ).setFiles({ name: 'Перевал.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await expect(page.locator('.material-list')).toContainText('Перевал.png')
  await click('К показу · Перевал')
  await click('Доступ к материалу')
  await click('Разрешить источник')
  await page.getByLabel('Камера карты', { exact: true }).selectOption('free')
  await click('Предпросмотр')
  await expect(page.locator('.prepared canvas')).toBeVisible()
  const connected = app.waitForEvent('window')
  await click('Подключить')
  const player = await connected
  const playerWin = await app.browserWindow(player)
  await status('Скрыто')
  if (virtual) {
    assert.equal(displays[0].bounds.x, 1460)
    await expect.poll(() => playerWin.evaluate((w) => w.getBounds().x)).toBeGreaterThanOrEqual(1460)
  }
  await click('Показать')
  await status('В эфире')
  const session = await go(() => gmsTest.module.director.session)
  const camera = () => go(() => gmsTest.module.director.active.layers[0].camera)
  const originalCamera = await camera()
  const settled = () =>
    page.waitForFunction(
      (id) => {
        const d = gmsTest.module.director
        return (
          d.session === id &&
          d.status === 'live' &&
          !d.dirty &&
          !d.busy &&
          !d.pending &&
          d.confirmed?.rev === d.rev
        )
      },
      session,
      { timeout: 10000 },
    )
  const pixel = () =>
    player.evaluate(() => {
      const c = document.querySelector('canvas')
      return [
        ...c.getContext('2d').getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1)
          .data,
      ]
    })
  const background = [155, 75, 50, 255]
  assert.deepEqual(await pixel(), background)
  await shot('game-live')
  console.log('G03 File chooser to map, preview, automatic display placement and live pixels')
  if (virtual) {
    // Ozone headless has virtual displays but no native fullscreen window manager.
    const fullscreen = await playerWin.evaluate((w) => w.isFullScreen())
    if (fullscreen) await click('В оконный режим')
    await expect.poll(() => playerWin.evaluate((w) => w.isFullScreen())).toBe(false)
    await playerWin.evaluate((w) => w.setBounds({ x: 1490, y: 45, width: 860, height: 580 }))
    await page.waitForFunction(() => gmsTest.module.director.size.width < 900)
    await settled()
    if (fullscreen) await click('На весь экран')

    await app.evaluate(({ screen }) => {
      screen.emit('display-metrics-changed', {}, screen.getPrimaryDisplay(), ['workArea'])
      screen.emit('display-added', {}, screen.getPrimaryDisplay())
    })
    await settled()
    assert.deepEqual(await pixel(), background)
    console.log(
      'G04 Two virtual displays, windowed mode, manual position, resize, metrics change. Native fullscreen:',
      fullscreen,
    )
  }
  const atlas = page.locator('.mw')
  const canvas = page.getByLabel('Полотно карты')
  const box = await canvas.boundingBox()
  const center = { x: box.width / 2, y: box.height / 2 }
  await click('На карту · Мираэль', card)
  await canvas.click({ position: center })
  await click('Показ игрокам', atlas)
  await click('Закрыть панель', atlas)
  await click('Объекты', atlas)
  await shot('game-token')
  await settled()
  assert.deepEqual(await pixel(), background)
  await click('Показать · Мираэль', atlas)
  const beforeReveal = await go(() => gmsTest.module.director.confirmed.rev)
  await click('Открыть и показать')
  // The modal's close event commits the change on a later task. A still-idle
  // director may be reporting the previous frame when the button returns.
  await expect(button('Скрыть · Мираэль', atlas)).toBeVisible()
  await settled()
  assert.ok((await go(() => gmsTest.module.director.confirmed.rev)) > beforeReveal)
  assert.notDeepEqual(await pixel(), background)
  await click('Скрыть · Мираэль', atlas)
  await settled()
  assert.deepEqual(await pixel(), background)
  await click('Показать · Мираэль', atlas)
  await settled()
  assert.notDeepEqual(await pixel(), background)
  await click('Закрыть панель', atlas)
  const readImage = () => player.evaluate(() => document.querySelector('canvas').toDataURL())
  const noName = await readImage()
  await go(() => {
    const d = gmsTest.maps.get('atlas')
    d.edit('grant', (m) => {
      m.tokens[d.v.selection[0]].fields = ['identification/name']
    })
  })
  await settled()
  const visibleName = await readImage()
  assert.notEqual(noName, visibleName)
  await go(() => {
    const d = gmsTest.maps.get('atlas')
    gmsTest.world.update(d.v.selection[0], { name: 'Хранитель' })
  })
  await settled()
  const changedName = await readImage()
  assert.notEqual(changedName, visibleName)
  assert.notEqual(changedName, noName)
  await click('Заморозить')
  await status('Заморожено')
  await go(() => {
    const d = gmsTest.maps.get('atlas')
    d.edit('hide', (m) => {
      m.tokens[d.v.selection[0]].fields = []
    })
  })
  await status('Заморожено')
  assert.deepEqual(await pixel(), [0, 0, 0, 255])
  await click('Продолжить')
  await settled()
  assert.ok(
    (await readImage()) === noName,
    'Resumed frame must match the original token without a name',
  )
  console.log('G05 Allowed name, live property edit, freeze + field removal, safe resume')
  await go(() => {
    const d = gmsTest.maps.get('atlas')
    gmsTest.world.update(d.v.selection[0], { name: 'Мираэль' })
  })
  await settled()
  const at = await canvas.boundingBox()
  const x = at.x + at.width / 2,
    y = at.y + at.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 80, y - 10, { steps: 4 })
  await settled()
  assert.deepEqual(await pixel(), background)
  await page.mouse.up()
  await settled()
  const actor = await go(() => gmsTest.maps.get('atlas').v.selection[0])
  assert.ok(
    await page.evaluate((id) => gmsTest.store.get('nodes', id).blocks[0].location.x > 24, actor),
  )
  console.log(
    'G05 Placement, protected first reveal, hide/show, intermediate and final drag pixels',
  )
  await click('Туман и обзор', atlas)
  await click('Скрыть', atlas)
  await canvas.click({ position: center })
  await settled()
  const fog = [12, 16, 26, 255]
  assert.deepEqual(await pixel(), fog)
  await click('Раскрыть', atlas)
  await canvas.click({ position: center })
  await settled()
  assert.deepEqual(await pixel(), background)
  await click('Отменить · Ctrl+Z', page.locator('#bar'))
  await settled()
  assert.deepEqual(await pixel(), fog)
  await click('Вернуть · Ctrl+Y', page.locator('#bar'))
  await settled()
  assert.deepEqual(await pixel(), background)
  const mapId = await go(() => gmsTest.maps.get('atlas').map.id)
  await go(() => {
    const { maps } = gmsTest,
      d = maps.get('atlas')
    d.edit('point', (m) => {
      m.layers[0].public = true
      m.marks.push({
        id: crypto.randomUUID(),
        layer: m.layers[0].id,
        kind: 'text',
        text: 'X',
        points: [{ x: 20, y: 12.5 }],
        color: '#ffce77',
        public: true,
      })
    })
  })
  await settled()
  assert.notDeepEqual(await pixel(), background)
  await go(() => {
    const d = gmsTest.maps.get('atlas')
    for (let i = 0; i < 12; i++)
      d.edit('burst', (m) => {
        m.marks[0].public = i % 2 === 0
        m.fog.cover = i % 2 === 0
      })
  })
  await settled()
  assert.deepEqual(await pixel(), background)
  await go(() => gmsTest.maps.get('atlas').setCamera({ x: 4, y: 3, zoom: 2.1 }))
  await atlas.getByLabel('Карта', { exact: true }).selectOption({ label: 'Новая карта' })
  await click('Читать')
  await closeDock('atlas')
  await settled()
  assert.deepEqual(await camera(), originalCamera)
  assert.equal(await go(() => gmsTest.module.director.active.layers[0].mode), 'free')
  assert.equal(await go(() => gmsTest.module.director.active.layers[0].id), 'map-' + mapId)
  assert.deepEqual(await pixel(), background)
  await click('Доки')
  await click('Отменить раскладку · Ctrl+Alt+Z')
  await expect(canvas).toBeVisible()
  await settled()
  console.log(
    'G06 Fog brush, undo/redo, public mark, rapid edits, map change, reading, close/reopen while live',
  )
  await click('К показу · Перевал.png')
  await click('Доступ к материалу')
  await click('Разрешить источник')
  await click('Обновить', page.locator('.pw-control'))
  await settled()
  assert.ok(await go(() => gmsTest.module.director.active.layers[0].id.startsWith('file-')))
  await click('К показу · Перевал')
  await click('Обновить', page.locator('.pw-control'))
  await settled()
  await page.keyboard.press('Control+Shift+b')
  await status('Скрыто')
  assert.deepEqual(await pixel(), [0, 0, 0, 255])
  await click('Показать')
  await status('В эфире')
  assert.deepEqual(await pixel(), background)
  if (virtual) {
    // Drive the Electron handlers. No physical connector is present in CI.
    await app.evaluate(({ screen }) => {
      screen.emit('display-removed', {}, screen.getPrimaryDisplay())
    })
    await status('В эфире')
    assert.equal(player.isClosed(), false)
    await app.evaluate(({ screen }) => {
      const other = screen.getAllDisplays().find((d) => d.id !== screen.getPrimaryDisplay().id)
      screen.emit('display-removed', {}, other)
    })
    await status('Монитор отключён')
    await expect.poll(() => app.windows().length).toBe(1)
    console.log('G04 Simulated removal of another display and of the selected display')
  }
  await click('Проект')
  await click('Сохранить · Ctrl+S', page.locator('dialog'))
  await expect(page.locator('#info .saved')).toHaveText('Сохранено локально')
  await app.close()
  await launch()
  await status('Окно не подключено')
  assert.equal(app.windows().length, 1)
  await expect(page.locator('.material-list')).toContainText('Мираэль')
  assert.ok(
    await page.evaluate(
      ({ id, map }) => {
        const { store, capture } = gmsTest
        return (
          store.get('nodes', id).blocks[0].location.x > 24 &&
          capture().map.world.nodes['gms-map-project'].workspace.maps[map].tokens[id].public
        )
      },
      { id: actor, map: mapId },
    ),
  )
  console.log('G07 Switch image and map, emergency shortcut, recovery, save, new process offline')

  assert.deepEqual(errors, [])
} catch (e) {
  if (page && !page.isClosed()) {
    await shot('game-failure')
    console.error(
      await go(() => [
        document.querySelector('#notice')?.textContent,
        document.querySelector('#toast')?.textContent,
      ]),
    )
  }
  throw e
} finally {
  await app?.close().catch(() => {})
}
