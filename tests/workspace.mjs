import assert from 'node:assert/strict'
import { launch } from './launch.mjs'
import { mkdir } from 'node:fs/promises'
const { page: p, errors, close } = await launch()
const d = p.locator('#left'),
  other = p.locator('#right')
const button = (host, name) => host.getByRole('button', { name, exact: true }).first()
const tool = (key) => d.locator('.mode').selectOption(key)
const menu = (name) => p.locator('.popup').getByText(name, { exact: true }).first().click()
async function pick(name) {
  await button(d, 'Выбрать узел').click()
  await p.locator('.library input[type=search]').fill(name)
  await p.keyboard.press('Enter')
}
const shots = process.env.SHOTS
async function measure(label) {
  for (const [w, h] of [
    [960, 780],
    [310, 780],
    [525, 240],
    [180, 200],
    [680, 360],
    [400, 500],
  ]) {
    await d.evaluate(
      (x, [w, h]) => {
        x.parentElement.style.gridTemplateColumns = w + 'px minmax(0,1fr)'
        x.style.height = h + 'px'
      },
      [w, h],
    )
    await p.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    )
    const problems = await d.evaluate((x) => {
      const host = x.getBoundingClientRect()
      const controls = [
        ...x.querySelectorAll(
          ':scope>.dockhead>:is(.mode,.context-pair,.context-actions),:scope>.palette,:scope>.zoom,:scope>.body>.output>.zoom',
        ),
      ].filter((y) => y.offsetWidth)
      const bad = []
      for (const [i, y] of controls.entries()) {
        const a = y.getBoundingClientRect()
        if (
          a.left < host.left - 1 ||
          a.right > host.right + 1 ||
          a.bottom > host.bottom + 1 ||
          a.top < host.top - 1
        )
          bad.push(y.className + ' outside')
        for (const z of controls.slice(i + 1)) {
          const b = z.getBoundingClientRect()
          if (
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
          )
            bad.push(y.className + ' overlaps ' + z.className)
        }
      }
      return bad
    })
    assert.deepEqual(problems, [], label + ' ' + w + '×' + h + ' ' + problems)
    if (shots && h === 780) await d.screenshot({ path: shots + '/' + label + '-' + w + '.png' })
  }
  await d.evaluate((x) => {
    x.style.height = ''
    x.parentElement.style.gridTemplateColumns = ''
  })
}
async function pixelHash(source) {
  return p.evaluate(async (source) => {
    const blob =
      source === 'clipboard'
        ? await (await navigator.clipboard.read())[0].getType('image/png')
        : await (await fetch(document.querySelector('#left .stage img').src)).blob()
    const i = await createImageBitmap(blob)
    const c = document.createElement('canvas')
    c.width = i.width
    c.height = i.height
    const ctx = c.getContext('2d')
    ctx.drawImage(i, 0, 0)
    const data = ctx.getImageData(0, 0, c.width, c.height)
    return [c.width, c.height, ...new Uint8Array(await crypto.subtle.digest('SHA-256', data.data))]
  }, source)
}
try {
  if (shots) await mkdir(shots, { recursive: true })
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await p.goto(new URL('/?lab', p.url()).href)
  await button(p, 'Сценарий').click()
  await menu('Персонажи')
  const modeB = await other.locator('.mode').inputValue()
  await button(d, 'Копировать PNG').click()
  await p.getByText('PNG скопирован', { exact: true }).waitFor()
  assert.equal((await pixelHash('clipboard'))[0], 800)
  await tool('exporter')
  await d.getByLabel('Размер полотна').selectOption('manual')
  await d.getByLabel('Формат', { exact: true }).selectOption('2')
  await d.getByLabel('Плотность ×').fill('1')
  await d.locator('.download-icon:enabled').waitFor()
  await button(d, 'Сохранить для вида').click()
  const expected = await pixelHash('preview')
  assert.deepEqual(expected.slice(0, 2), [512, 512])
  await button(d, 'Копировать PNG').click()
  await p.getByText('PNG скопирован', { exact: true }).waitFor()
  assert.deepEqual(await pixelHash('clipboard'), expected)
  await button(d, 'Пресеты').click()
  await menu('Сохранить формат…')
  await p.getByPlaceholder('Название пресета').fill('Аватар')
  await menu('Применить')
  await button(d, 'Пресеты').click()
  await menu('Сохранить все настройки…')
  await p.getByPlaceholder('Название пресета').fill('Портрет')
  await menu('Применить')
  await tool('viewer')
  await button(d, 'Копировать PNG').click()
  await p.getByText('PNG скопирован', { exact: true }).waitFor()
  assert.deepEqual(await pixelHash('clipboard'), expected)
  await pick('Марта')
  await tool('exporter')
  await d.locator('.download-icon:enabled').waitFor()
  assert.deepEqual((await pixelHash('preview')).slice(0, 2), [512, 512])
  await p.reload()
  await d.locator('.download-icon:enabled').waitFor()
  assert.deepEqual((await pixelHash('preview')).slice(0, 2), [512, 512])
  assert.equal(await other.locator('.mode').inputValue(), modeB)
  console.log('✓ actual clipboard pixels, shared view output, reload, presets')
  await pick('Мирон')
  await tool('editor')
  await d.getByLabel('Имя', { exact: true }).fill('Имя в черновике')
  await pick('Марта')
  await tool('viewer')
  await pick('Мирон')
  await tool('editor')
  assert.equal(await d.getByLabel('Имя', { exact: true }).inputValue(), 'Имя в черновике')
  await button(d, 'Команды черновика').click()
  await menu('Отменить изменения черновика')
  await tool('viewer')
  await button(d, 'Переключить просмотр').click()
  assert.equal(await d.locator('.pencil,.amount,.inline-form').count(), 0)
  await button(d, 'Переключить просмотр').click()
  await button(d, '− Урон').click()
  await tool('journal')
  assert.match(await d.locator('.timeline').innerText(), /→/)
  await d.locator('.timeline').dispatchEvent('wheel', { deltaY: -1, ctrlKey: true })
  assert.equal(await d.locator('.percent').textContent(), '110%')
  await tool('editor')
  const name = d.getByLabel('Имя', { exact: true })
  await name.focus()
  await d.evaluate(async (x) => {
    for (let width = 860; width >= 180; width -= 20) {
      x.parentElement.style.gridTemplateColumns = width + 'px 1fr'
      await new Promise(requestAnimationFrame)
    }
    x.parentElement.style.gridTemplateColumns = ''
  })
  assert(await name.evaluate((x) => document.activeElement === x))
  console.log('✓ separate drafts, read-only card, object history, wheel and focus during resize')
  for (const mode of ['viewer', 'editor', 'design', 'journal', 'exporter']) {
    await tool(mode)
    if (mode === 'exporter') await d.locator('.download-icon:enabled').waitFor()
    await d.locator('.body').evaluate((x) => (x.scrollTop = 0))
    await measure(mode)
  }
  await tool('viewer')
  await d.locator('.mode').focus()
  for (const [key, label] of Object.entries({
    nodes: 'Объекты',
    views: 'Виды карточек',
    definitions: 'Блоки',
    templates: 'Шаблоны объектов',
    images: 'Изображения',
    presets: 'Пресеты',
    tags: 'Теги',
    packs: 'Наборы тегов',
  })) {
    if (key === 'images') {
      await tool('editor')
      await button(d, '＋ Изображение').click()
      await button(d, 'Из каталога хоста').click()
      await p.locator('.popup button').first().waitFor()
      await p.keyboard.press('Escape')
      await button(d, 'Закрыть').click()
      await tool('viewer')
      continue
    }
    await tool(
      key === 'tags' || key === 'packs' ? 'classification' : key === 'nodes' ? 'nodes' : 'library',
    )
    if (key === 'packs') await button(d, 'Наборы').click()
    if (!['tags', 'packs', 'nodes', 'views'].includes(key))
      await d.getByLabel('Каталог', { exact: true }).selectOption(key)
    await d.locator('.embedded:visible').first().waitFor()
    if (key === 'tags') await d.getByPlaceholder('Поиск тегов').fill('зачарованное')
    if (key === 'presets') assert.equal(await d.locator('.resource-row').count(), 2)
    await measure(key)
    if (key === 'definitions') {
      await d.locator('.resource-row').first().click()
      await measure('schema')
      await button(d, 'Закрыть').click()
    }
    if (key === 'tags') {
      await button(d, 'Дерево').click()
      await measure('hierarchy')
    }
    await d.locator('.embedded:visible button').first().focus()
    await p.keyboard.press('Escape')
    await d.locator('.mode').waitFor()
  }
  assert.deepEqual(errors, [])
  console.log('✓ 5 modes, 6 catalogs, tags, hierarchy, definitions and packs at six dock sizes')
} finally {
  await close()
}
