import { launch } from './launch.mjs'
import {
  seed,
  Store,
  fork,
  byKey,
  identity,
  tagNode,
  directTags,
  upgradeCards,
  nodes,
  query,
} from '../core.mjs'
import { cpus } from 'node:os'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
function measure(count) {
  const data = upgradeCards(seed()),
    hero = data.nodes[data.start[0]]
  for (let i = 0; i < 500; i++)
    data.categories['c' + i] = {
      id: 'c' + i,
      name: 'Категория ' + i,
      group: 'Раздел ' + Math.floor(i / 20),
    }
  for (let i = 0; i < 1000; i++) {
    const id = 'tag' + i
    data.tags[id] = tagNode('Метка ' + i, i ? ['tag' + Math.floor((i - 1) / 10)] : [], id)
  }
  for (let i = 4; i < count; i++) {
    const n = fork(hero)
    byKey(identity(n), 'name').value = 'Следопыт ' + i
    directTags(n).push('tag' + (i % 1000))
    n.category = 'c' + (i % 500)
    data.nodes[n.id] = n
  }
  const t = performance.now()
  const store = new Store(data)
  const build = performance.now() - t
  const start = performance.now()
  const source = nodes(store)
  const index = performance.now() - start
  const times = (fn) => {
    const samples = []
    for (let i = 0; i < 105; i++) {
      const t = performance.now()
      fn(i)
      if (i >= 5) samples.push(performance.now() - t)
    }
    samples.sort((a, b) => a - b)
    return [samples[49], samples[94]].map((v) => +v.toFixed(3))
  }
  const search = times((i) => query(source, 'Следопыт ' + (i % 10)))
  let hits = 0
  const off = store.values('nodes').map((n) => store.subscribe(n.id, () => hits++))
  const command = times((i) =>
    store.dispatch('health', { id: hero.id, block: hero.blocks[1].id, delta: i % 2 ? 1 : -1 }),
  )
  off.forEach((fn) => fn())
  assert.equal(hits, 105)
  store.dispatch('health', { id: hero.id, block: hero.blocks[1].id, delta: 1 })
  assert.equal(hits, 105)
  assert.equal(store.reverse.get(data.start[1]).size, count - 3)
  console.log({
    count,
    tags: store.values('tags').length,
    tagFilter: times(() => query(source, '', '@tag0')),
    build: Math.round(build),
    index: +index.toFixed(2),
    search,
    command,
    peakRSSMiB: Math.round(process.resourceUsage().maxRSS / 1024),
  })
}
if (process.argv[2]) measure(Number(process.argv[2]))
else {
  console.log(process.version, cpus()[0].model)
  for (const count of [100, 1000, 10000]) {
    const result = spawnSync(process.execPath, [fileURLToPath(import.meta.url), String(count)], {
      stdio: 'inherit',
    })
    assert.equal(result.status, 0)
  }
  const { page, browser, errors, close } = await launch()
  try {
    console.log('Chromium', browser.version())
    await page.evaluate(async () => {
      const { picker } = await import('/src/picker.mjs')
      const { library } = await import('/core.mjs')
      const categories = Array.from({ length: 500 }, (_, i) => ({
        id: 'c' + i,
        name: 'Категория ' + i,
        group: 'Группа ' + Math.floor(i / 20),
      }))
      const items = Array.from({ length: 10000 }, (_, i) => ({
        id: 'n' + i,
        name: 'Мирон ' + i,
        category: 'c' + (i % 500),
        detail: 'Следопыт · ' + i,
      }))
      const source = library({ items, projectId: 'stress', kind: 'node' })
      window.show = () =>
        picker(document.querySelector('#left .target'), source, {
          categories,
          title: 'Тест',
          pick: (id) => (window.picked = id),
        })
      window.show()
    })
    const timings = await page.evaluate(async () => {
      const list = document.querySelector('.results'),
        frames = []
      let max = 0,
        prev
      for (let i = 0; i < 65; i++) {
        list.scrollTop = ((list.scrollHeight - list.clientHeight) * i) / 64
        const t = await new Promise(requestAnimationFrame)
        if (i >= 5) frames.push(t - prev)
        prev = t
        max = Math.max(max, list.querySelectorAll('.result').length)
      }
      frames.sort((a, b) => a - b)
      return { max, p50: +frames[29].toFixed(1), p95: +frames[56].toFixed(1) }
    })
    console.log('scroll', timings)
    assert(timings.max > 0 && timings.max < 60)
    await page.getByText('Мирон 9999', { exact: true }).waitFor()
    await page.getByLabel('Все категории').click()
    await page.getByPlaceholder('Поиск категорий').fill('Категория 499')
    await page.getByLabel('Закрепить', { exact: true }).click()
    await page.locator('.category-list').getByText('Категория 499', { exact: true }).click()
    await page.locator('.library input[type=search]').fill('Мирон 9999')
    await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(() => window.picked), 'n9999')
    await page.evaluate(() => window.show())
    assert.equal(await page.locator('.strip').getByText('Категория 499').count(), 1)
    await page.keyboard.press('Escape')
    assert.deepEqual(errors, [])
    console.log('✓ 10,000 results, 500 categories, scroll, query and pinned preference')
  } finally {
    await close()
  }
}
