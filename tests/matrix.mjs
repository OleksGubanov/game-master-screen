import { launch } from './launch.mjs'
import { button, choose, scenario, scenes, ready, recorder } from './evidence.mjs'
import assert from 'node:assert/strict'
const { page: p, errors, close } = await launch(),
  shot = recorder(p, 'matrix')
const d = p.locator('#left')
const sizes = [
  [180, 200],
  [240, 600],
  [310, 780],
  [400, 500],
  [525, 240],
  [960, 780],
]
try {
  const issues = []
  for (const [index, name] of scenes.entries()) {
    await scenario(p, name)
    for (const [w, h] of [
      [1920, 1080],
      [1366, 768],
      [1024, 768],
      [768, 1024],
      [390, 844],
    ]) {
      await p.setViewportSize({ width: w, height: h })
      await ready(p)
      await p.waitForFunction(
        () =>
          document.querySelectorAll('.dock[data-mode=exporter] .download-icon:disabled').length ===
          0,
      )
      const entry = await p.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        count: document.querySelectorAll('main>.dock').length,
        visible: [...document.querySelectorAll('main>.dock')].filter((x) => x.offsetWidth).length,
      }))
      assert.ok(entry.count && entry.visible)
      if (entry.width > w + 1) issues.push({ name, w, h, entry })
      await shot(
        'host-' + (index + 1),
        name + ' · ' + entry.visible + ' из ' + entry.count + ' доков',
      )
    }
  }
  await p.setViewportSize({ width: 1366, height: 920 })
  await ready(p)
  const tool = (key) => d.locator('.mode').selectOption(key)
  await button(d, '− Урон').click()
  const inventory = {
    viewer: 'Карточка',
    editor: 'Данные',
    design: 'Конструктор',
    exporter: 'Экспортёр',
    journal: 'Журнал',
    views: 'Виды',
    templates: 'Шаблоны объектов',
    definitions: 'Определения',
    presets: 'Пресеты',
    graph: 'Граф',
    tree: 'Дерево',
    list: 'Список',
    packs: 'Наборы',
  }
  for (const [i, [mode, label]] of Object.entries(inventory).entries()) {
    if (i < 5) await tool(mode)
    if (i === 5) await tool('library')
    if (i > 5 && i < 9) await d.getByLabel('Каталог', { exact: true }).selectOption(mode)
    if (i === 9) {
      await button(d, 'Закрыть каталог').click()
      await tool('classification')
    }
    if (i > 9) await button(d, label).click()
    if (mode === 'exporter') await d.locator('.download-icon:enabled').waitFor()
    for (const [w, h] of sizes) {
      await d.evaluate(
        (x, [w, h]) =>
          Object.assign(x.style, {
            width: w + 'px',
            height: h + 'px',
            position: 'fixed',
            right: '10px',
            top: '80px',
          }),
        [w, h],
      )
      await ready(p)
      const dim = await d.boundingBox()
      assert.equal(dim.width, w)
      assert.equal(dim.height, h)
      const defects = await d.evaluate((x) => {
        const a = x.getBoundingClientRect()
        const issues = []
        for (const y of x.querySelectorAll(
          ':scope>.dockhead>*, :scope>.palette, :scope>.zoom,.embedded.resources>.line,.embedded>.tag-nav,.zoom>.percent',
        )) {
          if (!y.offsetWidth) continue
          const b = y.getBoundingClientRect()
          if (b.left < a.left - 1 || b.right > a.right + 1) issues.push(y.className + ' horizontal')
          if (
            y.matches('.percent') &&
            y.closest('.graph-wrap,.output') === null &&
            (b.top < a.top - 1 || b.bottom > a.bottom + 1)
          )
            issues.push('zoom vertical')
        }
        return issues
      })
      if (defects.length) issues.push({ mode, w, h, defects })
      await shot('dock-' + mode, label + ' · ' + w + ' × ' + h, d, label)
    }
    console.log('✓', label)
  }
  console.log('Matrix', JSON.stringify(issues))
  assert.deepEqual(issues, [])
  assert.deepEqual(errors, [])
} finally {
  await close()
}
