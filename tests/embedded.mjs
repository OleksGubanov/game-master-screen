import assert from 'node:assert/strict'
import { launch } from './launch.mjs'
import { recorder, button } from './evidence.mjs'
const { page: p, errors, close } = await launch()
const shot = recorder(p, 'embedded')
try {
  const url = new URL(p.url())
  await p.route('**/independent.html', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ru" data-theme="dark"><meta charset="utf-8"><link href="/style.css" rel="stylesheet"><body style="background:#101419"><aside style="width:310px;height:780px;margin-left:auto"></aside></body></html>',
    }),
  )
  await p.goto(new URL('/independent.html', url).href)
  await p.evaluate(async () => {
    const { Store, seed, tagNode, contentRegistry, nameOf, identity, byKey } =
      await import('/core.mjs')
    const { spatialContents } = await import('/src/workspace.mjs')
    const base = new Store(seed()),
      s = base.snapshot()
    const hero = base.values('nodes')[0],
      foreign = base.values('nodes')[1]
    for (let i = 0; i < 1000; i++) {
      const t = tagNode(
        'Ветка каталога ' + i,
        i ? ['case-' + Math.floor((i - 1) / 4)] : [],
        'case-' + i,
      )
      s.tags[t.id] = t
    }
    const store = new Store(s)
    for (let i = 0; i < 203; i++)
      store.transact(
        'node.save',
        (tx) =>
          (byKey(identity(tx.edit('nodes', hero.id)), 'name').value =
            'Длинное имя героя из большого проекта ' + i),
      )
    const host = {
      docks: [],
      tools: contentRegistry(),
      workspace: 'embedded-test',
      allowed: (x) => x.id !== foreign.id,
    }
    const options = { store, host, initial: () => ({ target: hero.id }) }
    const bridge = spatialContents(options)
    let rejected = false
    try {
      spatialContents({ ...options, surface: 'player' })
    } catch {
      rejected = true
    }
    if (!rejected) throw Error('private registration')
    const area = document.querySelector('aside')
    const create = (index) => {
      const entry = bridge.contents[index]
      const node = entry.create({ doc: document, areaId: 'side', instanceId: 'unit-' + index })
      area.replaceChildren(node)
      const api = bridge.handle(node)
      window.fixture = {
        api,
        dispose() {
          entry.dispose(node)
          entry.dispose(node)
          if (host.docks.length) throw Error('leaked dock')
        },
        create,
      }
    }
    create(0)
    const { api } = window.fixture
    const ctx = api.captureState()
    if (ctx.view || ctx.shared || api.updateContext({ ...ctx, target: foreign.id }))
      throw Error('automatic view or denied context')
    window.fixture.forbidden = nameOf(foreign)
  })
  const d = p.locator('.dock')
  assert.equal(await d.locator('.mode').inputValue(), 'viewer')
  await shot('external', 'Хост не выбрал вид', d, 'Боковая область')
  await button(d, 'Выбрать узел').click()
  const forbidden = await p.evaluate(() => window.fixture.forbidden)
  await p.locator('.popup input[type=search]').fill(forbidden)
  assert.equal(await p.locator('.node-result').count(), 0)
  await p.keyboard.press('Escape')
  await d.locator('.mode').selectOption('journal')
  assert.equal(await d.locator('.timeline .card').count(), 200)
  await shot('external', 'Журнал после 203 операций', d, 'Боковая область')
  await d.locator('.mode').selectOption('editor')
  await d.getByLabel('Имя', { exact: true }).fill('Черновик')
  assert.equal(await p.evaluate(() => window.fixture.api.canClose()), false)
  await d.locator('.mode').selectOption('library')
  await button(d, 'Закрыть каталог').click()
  await d.getByLabel('Имя', { exact: true }).press('Control+s')
  assert.equal(await p.evaluate(() => window.fixture.api.canClose()), true)
  for (const idx of [1, 2]) {
    await p.evaluate((i) => {
      const { dispose, create } = window.fixture
      dispose()
      create(i)
    }, idx)
    if (idx === 1) {
      await d.getByPlaceholder('Поиск в каталоге').fill('Пустая выборка')
      await shot('external', 'Библиотека без дока-получателя', d, 'Внешнее монтирование')
    } else {
      await d.getByPlaceholder('Поиск тегов').fill('Ветка каталога 1')
      await d.locator('.tag-list button').first().click()
      await shot('external', 'Граф из 1000 дополнительных тегов', d, 'Внешнее монтирование')
      await button(d, 'Дерево').click()
      assert.ok((await d.locator('.tag-list button').count()) >= 1000)
      await shot('external', 'Большое дерево', d, 'Внешнее монтирование')
    }
    assert(
      await p.evaluate(() => window.fixture.api.restoreState(window.fixture.api.captureState())),
    )
  }
  await p.evaluate(() => window.fixture.dispose())
  await p.evaluate(async () => {
    const W = await import('/core.mjs')
    const { spatialContents } = await import('/src/workspace.mjs')
    const store = new W.Store(W.empty())
    const sample = W.node()
    const t = W.sheet('Без потребителя', sample, sample.views[0])
    store.transact(
      'template.create',
      (tx) => {
        tx.put('definitions', W.definition(W.identity(sample)))
        tx.put('templates', t)
      },
      { lane: 'layout' },
    )
    const bridge = spatialContents({ store, host: { docks: [], tools: W.contentRegistry() } })
    const library = bridge.contents.find((c) => c.id === 'gms.cards.library')
    const dock = library.create({ doc: document, areaId: 'side', instanceId: 'solo' })
    document.querySelector('aside').replaceChildren(dock)
    window.solo = { store, id: t.id, close: () => library.dispose(dock) }
  })
  await d.locator('.resource-row').first().click()
  await p.locator('.popup').getByText('Конструктор по схеме', { exact: true }).click()
  const form = d.locator('.schema-designer')
  await form.getByPlaceholder('Название вида').fill('Без объекта')
  await button(form, '＋ Элемент').click()
  await p.locator('.popup').getByText('Пустая группа', { exact: true }).click()
  assert.equal(await form.locator('.handle').count(), 2)
  await button(form, 'Отменить в виде').click()
  assert.equal(await form.locator('.handle').count(), 1)
  await button(form, 'Повторить в виде').click()
  await button(form, 'Просмотр').click()
  await form.locator('h2').getByText('Образец', { exact: true }).waitFor()
  await shot('external', 'Конструктор без узлов', d, 'Автономная библиотека')
  await button(form, 'Сохранить вид').click()
  const result = await p.evaluate(() => {
    const t = solo.store.get('templates', solo.id)
    solo.close()
    return [t.name, t.version, t.layout.root.children.length, solo.store.values('nodes').length]
  })
  assert.deepEqual(result, ['Без объекта', 2, 2, 0])
  console.log('✓ recompose, undo and preview a view with zero objects and no recipient')
  assert.deepEqual(errors, [])
  console.log(
    '✓ isolated GM mount, denied target, no automatic view, close guard, 200 events, 1000 tags, dispose',
  )
} finally {
  await close()
}
