// c873105a676793ea000607c29bbf2b8a4fd5d28c · npm run build && node docs/audit/replay.cjs <новый каталог>
// Диагностика поведения. Значения в observations.json не являются эталоном корректности.
const { buildSync } = require('esbuild')
const { zipSync, unzipSync, strToU8, strFromU8 } = require('fflate')
const { _electron } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const { tmpdir } = require('node:os')
const output = path.resolve(process.argv[2] || 'audit-output')
fs.mkdirSync(output)
const root = fs.mkdtempSync(path.join(tmpdir(), 'astra-review-'))
const unit = {}
new Function(
  'module',
  buildSync({
    stdin: {
      contents: ['model', 'history', 'commands', 'queries', 'space', 'frame']
        .map((n) => "export * from './src/world/" + n + "'")
        .join('\n'),
      resolveDir: process.cwd(),
    },
    bundle: true,
    platform: 'node',
    write: false,
    format: 'cjs',
  }).outputFiles[0].text,
)(unit)
const g = unit.exports
const stats = {
  node: process.version,
  os: process.platform,
  electron: require('electron/package.json').version,
  errors: [],
}
function record(key, value) {
  stats[key] = value
  console.log(key, JSON.stringify(value))
  fs.writeFileSync(path.join(output, 'observations.json'), JSON.stringify(stats, null, 2) + '\n')
}
let book = g.newBook(g.emptyWorld('Дозор маяка'))
const op = (cmd, mode = 'plan') => (book = g.execute(book, cmd, mode))
function add(k, title, options) {
  const id = g.uid()
  op(g.create(id, k, title, options))
  return id
}
function tie(x, y, role, mutual = false, planned = false) {
  const id = g.uid()
  op(g.link(x, y, id, { role, planned, mutual }))
  return id
}
const put = (id, to, x, y) => op(g.move(id, { to, point: x === undefined ? undefined : { x, y } }))
function pack({ world, ops, shots }) {
  const json = (x) => strToU8(JSON.stringify(x))
  return Buffer.from(
    zipSync({
      'manifest.json': json({ version: 1, world: world.id, seq: ops.length }),
      'world.json': json(world),
      'history.json': json({ ops, shots }),
    }),
  )
}
const camp = add('campaign', 'Устье'),
  adv = add('adventure', 'Последняя смена')
const [quay, hill, pit] = ['Пирс', 'Башня', 'Колодец'].map((n) => add('map', n))
const [west, east, lower] = [quay, hill, pit].map((id) => book.world.nodes[id].zone)
op(g.geography(west, { cols: 16, rows: 10 }))
op(g.geography(east, { cols: 8, rows: 12, snap: false }))
op(g.geography(lower, { cols: 50, rows: 42 }))
const roll = add('canvas', 'Допрос'),
  alt = add('canvas', 'План обхода'),
  long = add('canvas', 'Архив')
const story = add('material', 'У причала', { canvas: roll, body: 'Кто погасил свет в бухте?' }),
  card = add('material', 'Знак', { canvas: alt, body: 'GM_ONLY' })
op(g.edit(card, { publicText: 'Три белых огня', privateText: 'PRIVATE_77' }))
const anon = add('material', '', {
  body: 'В полночь дозорный спрятал ключ от маяка под старой лодкой в камышах и вернулся в караул.',
})
const guard = add('creature', 'Дозорная', { canvas: roll, role: 'Свидетель' }),
  giant = add('creature', 'Краб'),
  secret = add('creature', 'HIDDEN_33')
const team = add('group', 'Шхуна'),
  cog = add('item', 'Шестерня'),
  lamp = add('item', 'Фонарь'),
  hero = add('creature', 'Рыбак'),
  bag = add('item', 'Сумка'),
  sword = add('item', 'Клинок')
op(g.edit(bag, { bag: true }))
put(bag, hero)
put(sword, bag)
op(g.edit(guard, { tags: 'причал' }))
put(guard, west, 7.5, 4.5)
put(giant, west, 0.5, 0.5)
put(secret, west, 12, 7)
put(lamp, east, 1.23, 3.45)
put(team, east, 3, 4)
for (const [id, size] of [
  [guard, 1],
  [giant, 4],
  [secret, 0.5],
])
  op(g.tokenStyle(quay, id, { size, public: id !== secret }))
const mark = g.uid()
op(
  g.markAt(quay, mark, {
    id: mark,
    x: 3.5,
    y: 7.5,
    ref: card,
    title: 'Звонок',
    hint: 'GM_ONLY',
    seen: false,
  }),
)
const gate = g.uid()
op(
  g.gate(gate, {
    id: gate,
    kind: 'gate',
    a: west,
    b: east,
    from: { x: 12.5, y: 2.5 },
    to: { x: 3, y: 5 },
    show: true,
    open: false,
    discovered: true,
  }),
)
const hidden = g.uid()
op(
  g.gate(hidden, {
    id: hidden,
    kind: 'gate',
    a: east,
    b: lower,
    from: { x: 3, y: 7 },
    to: { x: 2, y: 2 },
    show: false,
    open: true,
    discovered: false,
  }),
)
tie(camp, adv, 'Включает')
tie(adv, west, 'Начало')
tie(card, story, 'Улика', true)
tie(story, guard, 'Будет вызвана', false, true)
const groups = () => g.islands(book.world).map((a) => a.nodes.length)
const before = groups()
const branches = [g.uid(), g.uid()]
branches.forEach((id, i) => {
  op(g.treeAdd({ id, title: ['Команда', 'На берегу'][i] }))
  for (const target of [guard, hero]) op(g.treeAdd({ id: g.uid(), parent: id, title: '', target }))
})
const afterTree = groups(),
  bridge = tie(guard, hero, 'Братство', true),
  joined = groups()
op(g.unlink(bridge))
record('islands', {
  before,
  afterTree,
  joined,
  afterCut: groups(),
  trio: g.islands(book.world).find((a) => a.nodes.includes(hero)).count,
})
const branch = g.execute(book, g.gate(gate, { ...book.world.edges[gate], open: true }), 'play')
const crossed = g.execute(branch, g.traverse(gate, west, [guard]), 'play')
let rejected = false
try {
  g.execute(branch, g.traverse(gate, west, [guard, hero]), 'play')
} catch {
  rejected = true
}
record('passage', {
  moved: g.address(crossed.world, guard).b === east,
  remains: g.address(crossed.world, giant).b === west,
  rejected,
  original: g.address(branch.world, guard).b === west,
})
const masked = g.execute(book, g.fog(quay, { x: 2, y: 2, w: 1, h: 1, cover: true }), 'play')
record(
  'fogCorner',
  g.frame(masked.world, quay, {}).pieces.map((t) => t.label),
)
op(g.sessionChange('active', 'Разведка'))
op(g.edit(guard, { hp: 9 }), 'play')
op(g.sessionChange('ended'))
book = g.seal(book, 'Ночь')
g.validate(book.world)
g.validateHistory(book)
record('seed', {
  nodes: Object.keys(book.world.nodes).length,
  edges: Object.keys(book.world.edges).length,
  ops: book.ops.length,
  shots: book.shots.length,
  title: g.nameOf(book.world.nodes[anon]),
})
let app, page
const pane = (id) => page.locator('[data-area=' + id + ']')
const hit = (name, scope = page) => scope.getByRole('button', { name, exact: true }).first().click()
const dlg = () => page.locator('dialog[open]').last()
const edit = (area, name) => area.locator('.editor-select select').selectOption(name)
const choose = (area, id) => area.locator('.bar select').first().selectOption(id)
const search = (area) => area.locator('.search input').first()
const listed = (area, title) => area.locator('.listed button[title="' + title + '"]').first()
const token = (area, title) => area.locator('.map-token[title="' + title + '"]')
const save = async () => {
  await page.keyboard.press('Control+s')
  await page.getByText('Сохранено', { exact: true }).first().waitFor()
  await page.waitForTimeout(100)
}
async function launch() {
  const headless = process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY
  app = await _electron.launch({
    executablePath: require('electron'),
    args: [...(headless ? ['--ozone-platform=headless', '--disable-gpu'] : []), path.resolve('dist/app')],
    env: { ...process.env, GMS_PROFILE_ROOT: root },
  })
  page = await app.firstWindow()
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => stats.errors.push(e.message))
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1366, 768))
  await page.locator('#root > *').first().waitFor()
}
async function file(action, scope, name, mimeType, buffer) {
  const [pick] = await Promise.all([page.waitForEvent('filechooser'), hit(action, scope)])
  await pick.setFiles({ name, mimeType, buffer })
}
const load = async (buffer, first = false) => {
  if (!first) await hit('Управление мирами')
  await file('Открыть ZIP как копию', page, 'port.zip', 'application/zip', buffer)
  await page.waitForTimeout(350)
}
const shot = async (name, p = page) => {
  await p.screenshot({ path: path.join(output, name + '.jpg'), quality: 62, type: 'jpeg' })
}
async function db(store = 'current') {
  await save()
  return page.evaluate(async (k) => {
    const read = (r) =>
      new Promise((ok, fail) => {
        r.onsuccess = () => ok(r.result)
        r.onerror = () => fail(r.error)
      })
    const d = await read(indexedDB.open('gms-next-worlds-1'))
    try {
      return await read(d.transaction(k).objectStore(k).getAll())
    } finally {
      d.close()
    }
  }, store)
}
const head = async () => (await db())[0]
async function background(b, id, w, h, mime) {
  await choose(b, id)
  await hit('Настройки карты', b)
  const bytes = await page.evaluate(
    ([w, h, mime]) => {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#21435b'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#407972'
      ctx.fillRect(0, 0, w * 0.55, h)
      ctx.fillStyle = '#bc8452'
      ctx.fillRect(0, h * 0.3, w * 0.7, h * 0.16)
      return c.toDataURL(mime).split(',')[1]
    },
    [w, h, mime],
  )
  await file('Загрузить изображение', dlg(), 'plan.' + mime.split('/')[1], mime, Buffer.from(bytes, 'base64'))
  await dlg().locator('img.preview').waitFor()
  await dlg()
    .locator('img.preview')
    .evaluate((im) => im.decode())
  record(
    'image' + w,
    await dlg().evaluate((el) => {
      const r = el.getBoundingClientRect(),
        im = el.querySelector('img.preview'),
        btn = el.querySelector('[title="Готово"]').getBoundingClientRect()
      return {
        dialog: [el.clientWidth, el.clientHeight],
        scroll: [el.scrollWidth, el.scrollHeight],
        image: [im.width, im.height],
        doneVisible: btn.bottom <= r.bottom && btn.right <= r.right,
      }
    }),
  )
  if (w !== 256) await shot('image-' + w)
  await page.keyboard.press('Escape')
}
async function main() {
  await launch()
  await load(pack(book), true)
  let [a, b, c, d] = ['a', 'b', 'c', 'd'].map(pane)
  await choose(a, roll)
  await background(b, quay, 2400, 600, 'image/png')
  await background(b, hill, 512, 2048, 'image/jpeg')
  await background(b, pit, 256, 256, 'image/webp')
  await choose(b, quay)
  const note = a.locator('.note').first()
  await note.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.press('Enter')
  await page.keyboard.insertText('На воде остался след.')
  await token(b, 'Дозорная').dragTo(note)
  const count = await note.locator('[data-edge]').count()
  if (count) await hit('Вставить в текст', a)
  const chips = await note.locator('[data-edge]').evaluateAll((els) => els.map((e) => e.dataset.edge))
  record('links', { count, chips: chips.length, edges: new Set(chips).size, text: await note.innerText() })
  await shot('desk')
  const now = () => page.locator('header [title="Сейчас"]').innerText()
  await note.locator('[data-edge]').first().click({ button: 'right' })
  const inline = await now()
  const rel = a.locator('.relation .chip').first()
  await rel.click({ button: 'right' })
  record('rightClick', { inline, palette: await now(), menu: await page.locator('[role=menu]').count() })
  await rel.click({ button: 'right' })
  await token(b, 'Дозорная').click()
  await hit('В архив', d)
  record('archive', {
    chips: await note.locator('[data-edge]').count(),
    label: await note.locator('[data-edge]').first().innerText(),
    token: await token(b, 'Дозорная').count(),
    public: g.frame((await head()).world, quay, {}).pieces.map((t) => t.label),
  })
  await hit('Вернуть из архива', d)
  await edit(a, 'web')
  await hit('Острова текущих связей', a)
  record('web', {
    groups: await a.locator('.slice').count(),
    surfaces: await a.locator('canvas,svg:not(.lucide)').count(),
  })
  await shot('web')
  await edit(a, 'tree')
  await a.locator('.branch .listed').first().hover()
  await hit('Убрать ветвь со ссылками', a)
  const t = (await head()).world
  record('tree', {
    links: t.tree.filter((e) => e.target === guard).length,
    stillExists: !!t.nodes[guard],
    sameZone: g.address(t, guard).b === west,
  })
  await edit(a, 'canvas')
  await choose(a, alt)
  await edit(d, 'canvas')
  await choose(d, roll)
  record('canvases', [
    await a.locator('.note').first().innerText(),
    await d.locator('.note').first().innerText(),
  ])
  await edit(d, 'library')
  await search(c).fill('причал')
  await search(d).fill('Рыбак')
  const queries = async () => [await search(c).inputValue(), await search(d).inputValue()]
  const separate = await queries()
  await hit('Свернуть Библиотека', c)
  await hit('Восстановить Библиотека', c)
  const collapse = await queries()
  await hit('Объединить правую колонку', c)
  await hit('Разделить правую колонку', c)
  record('libraries', { separate, collapse, merge: await queries() })
  await edit(d, 'properties')
  await search(c).fill('')
  await edit(a, 'map')
  await choose(a, hill)
  await hit('Увеличить', a)
  const camera = async (p) => p.locator('svg.viewport > g').first().getAttribute('transform')
  await hit('Показать эту карту', b)
  await page.waitForTimeout(350)
  const player = app.windows().find((p) => p !== page)
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((w) => w.getTitle() === 'GMS · Игроки')
      ?.setContentSize(960, 600),
  )
  await player.waitForTimeout(150)
  record('publicSize', await player.evaluate(() => [innerWidth, innerHeight]))
  const publicView = () =>
    player.evaluate(() => ({
      titles: Array.from(document.querySelectorAll('title')).map((e) => e.textContent),
      doors: document.querySelectorAll('[stroke="#84e2c3"]').length,
      leak: /GM_ONLY|HIDDEN_33|PRIVATE_77/.test(document.body.innerHTML),
      text: document.body.innerText.slice(0, 90),
    }))
  record('player', {
    gmClosed: await b.locator('[stroke="#de896d"]').count(),
    view: await publicView(),
    cams: [await camera(a), await camera(b)],
  })
  await shot('public', player)
  await choose(b, pit)
  record('otherMap', await publicView())
  await choose(b, quay)
  await hit('Закрыть всю карту', b)
  record('covered', await publicView())
  await hit('Раскрыть всю карту', b)
  await hit('Закрыть туманом', b)
  const svg = b.locator('svg.viewport')
  await svg.hover()
  await page.keyboard.down('Shift')
  await svg.click()
  await page.keyboard.up('Shift')
  const fog = (await head()).world.nodes[quay].fog
  record('shift', { fog, tool: await svg.getAttribute('class') })
  await hit('Раскрыть всю карту', b)
  await hit('Выбор', b)
  await svg.hover()
  await page.keyboard.press('t')
  await page.keyboard.press('n')
  record('panels', [
    await a.locator('.maptools').count(),
    await b.locator('.maptools').count(),
    await b.locator('.map-bottom').count(),
  ])
  await page.keyboard.press('t')
  await page.keyboard.press('n')
  await hit('Поставить из Библиотеки', b)
  await search(dlg()).fill('Фонарь')
  record(
    'oneChoice',
    await dlg().evaluate((el) => ({
      rows: el.querySelectorAll('.listed').length,
      w: el.clientWidth,
      h: el.clientHeight,
    })),
  )
  record('picker', await dlg().getAttribute('aria-label'))
  await listed(dlg(), 'Фонарь').click()
  record('moveDialog', await dlg().getAttribute('aria-label'))
  await hit('Перенести', dlg())
  await search(c).fill('Шестерня')
  const p = await svg.evaluate((el) => {
    const r = el.getBoundingClientRect(),
      q = new DOMPoint(5.17, 6.78).matrixTransform(el.getScreenCTM())
    return { x: q.x - r.left, y: q.y - r.top }
  })
  await svg.hover()
  await page.keyboard.press('t')
  await page.keyboard.press('n')
  record('typing', {
    query: await search(c).inputValue(),
    tools: await b.locator('.maptools').count(),
    params: await b.locator('.map-bottom').count(),
  })
  await search(c).fill('Шестерня')
  const start = (await head()).seq
  await listed(c, 'Шестерня').dragTo(svg, { targetPosition: p })
  const moved = await head()
  record('placement', {
    lamp: g.address(moved.world, lamp)?.point,
    count: Object.values(moved.world.edges).filter((e) => e.kind === 'located' && e.a === lamp).length,
    delta: moved.seq - start,
    cog: g.address(moved.world, cog)?.point,
  })
  await token(b, 'Дозорная').click()
  await hit('Закрепить', d)
  await listed(c, 'Шестерня').click()
  record('pin', await d.locator('[title="Здоровье"]').inputValue())
  await hit('Открепить', d)
  await hit('Передать или положить', d)
  await listed(dlg(), 'Сумка').click()
  record('inventory', g.where((await head()).world, cog))
  await search(c).fill('Знак')
  await listed(c, 'Знак').click()
  await hit('Показать общую сторону', d)
  record('card', await publicView())
  await page.keyboard.press('Control+Shift+h')
  record('black', await publicView())
  await edit(a, 'deck')
  await listed(c, 'Знак').dragTo(a.locator('.slot').first())
  await hit('Показать', a)
  record('deck', await publicView())
  await hit('Скрыть экран')
  if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
    const control = await app.evaluate(({ clipboard }) => {
      clipboard.writeText('CONTROL')
      return clipboard.readText() === 'CONTROL'
    })
    await hit('Копировать личный текст', d)
    await page.waitForTimeout(250)
    record('clipboard', {
      control,
      match: await app.evaluate(({ clipboard }) => clipboard.readText() === 'PRIVATE_77'),
      toast: await page.locator('.toast').allTextContents(),
      focus: await page.evaluate(() => document.hasFocus()),
    })
  }
  const header = () => page.locator('header')
  const begin = async () => {
    await hit('Начать сессию', header())
    await hit('Начать', dlg())
  }
  await begin()
  await hit('Пауза', header())
  await hit('Продолжить', header())
  await edit(a, 'session')
  await a.locator('textarea').fill('Маяк молчал до рассвета.')
  await hit('Записать разговор', a)
  await a.locator('textarea').fill('Незавершённая запись')
  await save()
  await edit(a, 'library')
  await edit(a, 'session')
  record('draftAfterSwitch', await a.locator('textarea').inputValue())
  await edit(a, 'history')
  await hit('Создать слепок', a)
  await dlg().locator('input').fill('После разговора')
  await hit('Сохранить', dlg())
  await token(b, 'Дозорная').click()
  await hit('Урон', b)
  const preMode = await head()
  const prev = preMode.shots.length
  await hit('Сменить характер действия')
  const changed = (await head()).shots.length
  await hit('Сменить характер действия')
  await token(b, 'Дозорная').click()
  await hit('В «Сейчас»', d)
  await b.locator('g.hot path').first().click()
  await dlg().locator('input[type=checkbox]').check()
  await hit('Сохранить точку', dlg())
  await b.locator('g.hot path').first().click()
  await hit('Сохранить точку', dlg())
  await edit(a, 'map')
  await choose(a, hill)
  await hit('Показать эту карту', b)
  const large = token(b, 'Краб')
  const size = await large.evaluate((el) => {
    const r = el.getBoundingClientRect(),
      parent = el.parentNode,
      clip = el.closest('.viewport').getBoundingClientRect()
    return {
      x: parent.getAttribute('x'),
      width: parent.getAttribute('width'),
      outLeft: Math.round(clip.left - r.left),
      hitAtCorner: !!document.elementFromPoint(r.right - 3, r.bottom - 3)?.closest('.map-token'),
    }
  })
  const from = (await head()).seq
  const q = await svg.evaluate((el) => {
    const r = el.getBoundingClientRect(),
      p = new DOMPoint(10.3, 7.1).matrixTransform(el.getScreenCTM())
    return { x: p.x - r.left, y: p.y - r.top }
  })
  await large.dragTo(svg, { targetPosition: q })
  const pre = await head()
  record('large', {
    size,
    at: g.address(pre.world, giant).point,
    delta: pre.seq - from,
    projection: await player
      .locator('g:has(> title)')
      .evaluateAll((gs) => gs.map((e) => e.getAttribute('transform'))),
  })
  const ops = await db('log')
  record('sessions', {
    pendingAtToggle: preMode.seq - preMode.shots.at(-1).last,
    prev,
    changed,
    shots: pre.shots.length,
    ops: pre.seq,
    last: pre.shots.at(-1).last,
    seen: pre.world.nodes[quay].marks[0].seen,
    visits: ops.filter((o) => o.label.startsWith('Осмотр')).length,
    hp: pre.world.nodes[guard].hp,
  })
  await app.close()
  await launch()
  ;[a, b, c, d] = ['a', 'b', 'c', 'd'].map(pane)
  await b.locator('svg.viewport').waitFor()
  const restarted = await head()
  record('restart', {
    windows: app.windows().length,
    blank: await page.locator('[title="Скрыть экран"]').isDisabled(),
    hp: restarted.world.nodes[guard].hp,
    sessions: restarted.world.sessions.map((s) => [s.number, s.status]),
    cams: [await camera(a), await camera(b)],
    search: await search(c).inputValue(),
    now: await header().locator('[title="Сейчас"]').innerText(),
    seq: restarted.seq,
  })
  await hit('Закрыть сессию', header())
  await hit('Отменить сессию', dlg())
  await begin()
  await edit(a, 'canvas')
  await choose(a, roll)
  await hit('Удалить Полотно', a)
  await hit('Удалить композицию', dlg())
  const orig = await head()
  record('cancel', {
    sessions: orig.world.sessions.map((s) => [s.number, s.status]),
    hp: orig.world.nodes[guard].hp,
    roll: !!orig.world.nodes[roll],
    story: !!orig.world.nodes[story],
    conversation: Object.values(orig.world.nodes).some((n) => n.note.includes('Маяк молчал до рассвета.')),
    deleteNature: (await db('log')).at(-1).nature,
  })
  const dest = path.join(root, 'export.zip')
  await app.evaluate(({ session }, filename) => {
    session.defaultSession.once('will-download', (_, item) => item.setSavePath(filename))
  }, dest)
  await hit('Управление мирами')
  await hit('Экспорт в ZIP', dlg())
  for (let i = 0; i < 40 && !fs.existsSync(dest); i++) await page.waitForTimeout(100)
  await page.waitForTimeout(200)
  if (await dlg().isVisible()) await page.keyboard.press('Escape')
  const bytes = fs.readFileSync(dest),
    entries = unzipSync(bytes),
    log = JSON.parse(strFromU8(entries['history.json']))
  await load(bytes)
  await choose(pane('b'), quay)
  await token(pane('b'), 'Дозорная').click()
  await hit('Урон', pane('b'))
  const copies = await db()
  record('zip', {
    assets: Object.keys(entries).filter((n) => n.startsWith('assets/')).length,
    ops: log.ops.length,
    shots: log.shots.length,
    hp: copies.map((row) => row.world.nodes[guard].hp).sort(),
    bags: copies.map((row) => g.where(row.world, cog)),
  })
  await load(Buffer.from('invalid'))
  record('badFile', {
    copies: (await db()).length,
    open: await pane('b').locator('svg.viewport').count(),
    error: await page.locator('.toast').first().textContent(),
  })
  if (await dlg().isVisible()) await page.keyboard.press('Escape')
  const clone = structuredClone(book)
  clone.world.nodes[guard].hp = 70
  clone.ops[1].id = clone.ops[0].id
  clone.ops[2].prev = clone.ops[1].id
  const separateMismatch = structuredClone(book)
  separateMismatch.world.nodes[guard].hp = 70
  await load(pack(separateMismatch))
  record('wrongHead', (await db()).map((row) => row.world.nodes[guard].hp).sort())
  clone.world.nodes[guard].hp = 9
  await load(pack(clone))
  record('mismatch', {
    copies: (await db()).length,
    hp: (await db()).map((row) => row.world.nodes[guard].hp).sort(),
    recorded: clone.ops.find((o) => o.label.startsWith('HP')).label,
  })
  if (await dlg().isVisible()) await page.keyboard.press('Escape')
  for (let i = 0; i < 500; i++)
    add('material', 'Запись ' + i, {
      body: 'Длинное описание бухты. '.repeat(32),
      canvas: i < 60 ? long : undefined,
    })
  await load(pack(book))
  await pane('c').locator('.listed').first().waitFor()
  const startOpen = performance.now()
  await choose(pane('a'), long)
  const after = () =>
    page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(0)))),
    )
  await after()
  const largeMs = Math.round(performance.now() - startOpen)
  const nodes = await page.locator('*').count(),
    rows = await pane('c').locator('.listed').count()
  const startSearch = performance.now()
  await search(pane('c')).fill('Запись 497')
  await after()
  record('scale', {
    rows,
    nodes,
    blocks: await pane('a').locator('.note').count(),
    openMs: largeMs,
    searchMs: Math.round(performance.now() - startSearch),
    matches: await pane('c').locator('.listed').count(),
  })
}
const run = process.argv[3] === '--cross' ? cross : main
run()
  .catch(async (err) => {
    console.error(err)
    if (page && !page.isClosed()) {
      console.log((await page.locator('body').innerText()).slice(0, 600))
      await shot('error')
    }
    process.exitCode = 1
  })
  .finally(async () => {
    if (app) await app.close()
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 4 })
  })
async function cross() {
  const above = g.uid()
  op(
    g.markAt(quay, above, { id: above, x: 8, y: 1, ref: east, title: 'Дозор', hint: 'GM_ONLY', seen: false }),
  )
  await launch()
  await load(pack(book), true)
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(pane)
  await edit(a, 'map')
  await choose(a, hill)
  await choose(b, quay)
  const width = async () => Math.round((await a.boundingBox()).width)
  const old = await width(),
    separator = await page.locator('.sep').first().boundingBox()
  await page.mouse.move(separator.x + 2, separator.y + 20)
  await page.mouse.down()
  await page.mouse.move(separator.x + 64, separator.y + 20, { steps: 8 })
  await page.mouse.up()
  const resized = await width()
  await hit('Свернуть Карта', a)
  const min = await width()
  await hit('Восстановить Карта', a)
  const restored = await width()
  record('resize', { old, resized, min, restored, historyDelta: (await head()).seq - book.ops.length })
  await hit('Начать сессию', page.locator('header'))
  await hit('Начать', dlg())
  await hit('Показать эту карту', b)
  await page.waitForTimeout(300)
  const player = app.windows().find((p) => p !== page)
  const overview = () => b.locator('g.hot text').allTextContents()
  const before = await overview()
  await hit('Точка', a)
  await a.locator('svg.viewport').click()
  await dlg().getByLabel('Подпись').fill('Засов')
  await dlg().getByLabel('Подсказка мастеру').fill('GM_ONLY')
  await dlg().getByLabel('Осмотрено').check()
  await hit('Сохранить точку', dlg())
  await hit('Закрыть туманом', a)
  await a.locator('svg.viewport').click()
  await hit('Выбор', a)
  await search(c).fill('Шхуна')
  await listed(c, 'Шхуна').dragTo(b.locator('svg.viewport'))
  await hit('Перенести', dlg())
  await choose(a, pit)
  await choose(a, hill)
  const present = (await head()).world
  record('overview', {
    before,
    after: await overview(),
    location: g.where(present, team),
    seen: present.nodes[hill].marks[0].seen,
    fog: present.nodes[hill].fog.length,
    privateOnScreen: await player.evaluate(() => /GM_ONLY|Шхуна|Засов/.test(document.body.innerHTML)),
  })
  await b.locator('path[stroke="#de896d"]').first().click()
  await dlg().getByLabel('Доступен').check()
  await dlg().getByLabel('Дозорная').check()
  const prior = (await head()).seq
  await hit('Провести выбранных', dlg())
  const result = await head()
  record('passageUI', {
    delta: result.seq - prior,
    guard: g.where(result.world, guard),
    crab: g.where(result.world, giant),
    public: await player.locator('svg title').allTextContents(),
    open: result.world.edges[gate].open,
  })
  await hit('Скрыть экран')
  await edit(a, 'canvas')
  await choose(a, roll)
  const seq = (await head()).seq
  await hit('Предмет', a)
  const step = (await head()).seq
  await hit('Все типы', a)
  await hit('Предмет', dlg())
  await dlg().locator('input').fill('Талисман')
  await dlg().locator('input').press('Enter')
  const list = (await db('log')).slice(seq).map((o) => [o.nature, o.label])
  record('twoRoutes', { quick: list.slice(0, step - seq), creator: list.slice(step - seq) })
  await page.reload()
  await a.locator('.note').first().waitFor()
  record('reloaded', { width: await width(), open: (await head()).world.edges[gate].open })
}
