import { skyControls } from './sky-controls.mjs'
import { mesh } from './render.mjs'
import Sortable from 'sortablejs'
import { gridShapes } from './grid.mjs'
import {
  action,
  button,
  el,
  icon,
  row,
  section,
  check,
  select,
  input,
  hint,
  file,
  ask,
} from './ui.mjs'
import {
  nodes,
  object,
  token,
  address,
  nameOf,
  ensure,
  uid,
  addResource,
  useResource,
  adjustResource,
  styleOf,
  tokens,
  isResource,
  change,
  byKey,
} from './world.mjs'
import { party, addMap, move, convert, contain, updateTokens } from './space.mjs'

const choices = (obj) => Object.values(obj).map((v) => [v.id, v.title])
const nodeList = (s) => nodes(s).map((n) => [n.id, nameOf(n)])
const fields = (n) =>
  n.blocks.flatMap((b) =>
    b.fields
      .filter((f) =>
        ['number', 'integer', 'date', 'text', 'boolean', 'term', 'multi'].includes(f.type),
      )
      .map((f) => [
        (b.defId === 'identification' ? b.defId : b.id) + '/' + f.key,
        b.label + ' · ' + f.label,
      ]),
  )
const groupToggle = (list, item, on) =>
  on ? [...new Set([...list, item])] : list.filter((v) => v !== item)
const tint = (p, label, value, fn) => {
  const f = input(p, label, value, fn)
  f.type = 'color'
  f.value = value
}
const tool = (d, p, key, label, symbol) =>
  action(p, label, symbol, () => d.tool(key), d.v.tool === key ? 'on' : '')
function maps(d, p) {
  const m = d.map
  if (d.host.materials) {
    const line = row(p)
    const item = { id: m.id, kind: 'map', name: m.title }
    action(line, 'Новая карта', 'Plus', () => d.host.materials.create('map'))
    button(line, 'Дублировать карту', 'Copy', () => d.host.materials.run(item, 'copy'))
    button(line, 'Удалить карту', 'Trash2', () => d.host.materials.run(item, 'delete'))
  }
  section(p, 'Сетка')
  const grid = (k, x) => d.edit('grid', (map) => (map.grid[k] = x))
  check(p, 'Видна мастеру', m.grid.show, (x) => grid('show', x))
  check(p, 'Видна игрокам', m.grid.public, (x) => grid('public', x))
  const gallery = el(p, 'div', 'mw-grid-gallery')
  gallery.setAttribute('role', 'group')
  gallery.setAttribute('aria-label', 'Форма сетки')
  for (const [type, label] of gridShapes) {
    const active = m.grid.type === type
    const b = button(
      gallery,
      label,
      null,
      () => d.edit('grid', (map) => Object.assign(map.grid, { type, show: true })),
      '',
      active ? 'on' : '',
    )
    b.setAttribute('aria-pressed', String(active))
    const c = el(b, 'canvas')
    c.width = 120
    c.height = 40
    mesh(
      c.getContext('2d'),
      { grid: { type, size: 24, x: 0, y: 0 } },
      { world: (p) => p, k: 1 },
      120,
      40,
    )
    el(b, 'span', '', label)
  }
  input(p, 'Шаг, м', m.grid.size, (x) => grid('size', x), 0.01)
  tint(p, 'Цвет сетки', m.grid.color || '#eef4ff', (x) => grid('color', x))
  input(
    p,
    'Прозрачность, %',
    Math.round(100 * (1 - (m.grid.alpha ?? 0.32))),
    (x) => grid('alpha', (100 - x) / 100),
    0,
    100,
  )
  for (const k of ['x', 'y']) input(p, 'Сдвиг ' + k.toUpperCase(), m.grid[k], (x) => grid(k, x))
  check(p, 'Привязка к центрам', m.grid.snap, (x) => grid('snap', x))
  tool(d, p, 'measure', 'Расстояние по прямой', 'Ruler')
  const zone = select(p, 'При импорте', '', [['', 'Новая зона'], ...choices(d.w.zones)], () => {})
  file(p, 'Импорт карты', async (f) => {
    const id = zone.value
    const { key, img } = await d.mediaFile(f)
    d.switch(
      addMap(d.s, f.name.replace(/\.[^.]*$/, '') || 'Карта', key, img.height / img.width, id),
    )
  })
  hint(p, 'PNG, JPEG или WebP. Выберите существующую зону для другого масштаба того же места.')
  section(p, 'Калибровка')
  input(p, 'Карта', m.title, (x) => d.edit('title', (map) => (map.title = x.trim() || m.title)))
  input(p, 'Зона', d.zone.title, (x) =>
    d.edit('zone', (_, w) => (w.zones[m.zone].title = x.trim() || d.zone.title)),
  )
  input(
    p,
    'Ширина, м',
    m.width,
    (x) => {
      d.edit('scale', (map) => (map.width = x))
      d.fit()
    },
    0.1,
    100000,
  )
  for (const k of ['x', 'y'])
    input(p, 'Начало ' + k.toUpperCase() + ', м', m[k], (x) => {
      d.edit('origin', (map) => (map[k] = x))
      d.fit()
    })
  hint(p, 'Ось X вправо, Y вниз. Координаты объектов при калибровке сохраняются.')
}
function roster(d, p) {
  const v = d.v,
    ids = v.selection
  const list = tokens(d.s, d.map)
  const title = row(p, 'mw-subhead')
  section(title, 'На карте')
  el(title, 'span', 'mw-count', list.length)
  for (const t of list) {
    const id = t.id,
      n = object(d.s, id),
      f = d.map.tokens[id],
      shown = f.public && !n.secret,
      active = ids.includes(id)
    const line = row(p, 'mw-person' + (active ? ' chosen' : ''))
    const b = button(
      line,
      'Выбрать · ' + nameOf(n),
      null,
      (e) => {
        v.selection = e.shiftKey ? groupToggle(ids, id, !active) : [id]
        d.mark = null
        d.tool('select')
      },
      '',
      'name',
    )
    const badge = el(b, 'i', 'mw-badge', nameOf(n)[0])
    badge.style.setProperty('--hue', t.color)
    el(b, 'span', '', nameOf(n))
    if (t.locked) icon(b, 'Lock', 13)
    if (t.fields.length) el(b, 'strong', '', t.fields[0].slice(0, 8))
    button(line, 'Фокус · ' + nameOf(n), 'Crosshair', () => d.focus(t))
    button(
      line,
      (shown ? 'Скрыть · ' : 'Показать · ') + nameOf(n),
      shown ? 'Eye' : 'EyeOff',
      () => d.visibility([id], !shown),
      '',
      shown ? '' : 'muted',
    )
  }
  if (!list.length) hint(p, 'Добавьте узел или перенесите сюда существующий.')
  hint(p, 'Shift + щелчок добавляет к выбору.')
}
function objects(d, p) {
  const v = d.v,
    ids = v.selection,
    id = ids[0],
    m = d.map
  tool(d, p, 'new', 'Новый объект', 'Plus')
  roster(d, p)
  if (id) {
    const n = object(d.s, id)
    section(p, ids.length === 1 ? nameOf(n) : 'Выбрано объектов · ' + ids.length)
    const tr = row(p)
    action(tr, 'Карточка', 'BookOpen', () => d.host.card(id), 'primary')
    button(tr, 'Настроить токен', 'Settings2', () => d.section('style'))
    button(tr, 'Состав партии', 'Users', () => d.section('travel'))
    if (ids.length === 1) {
      input(p, 'Имя объекта', nameOf(n), (x) => {
        const b = n.blocks.find((b) => b.kind === 'identification'),
          f = byKey(b, 'name')
        d.s.dispatch(
          'field',
          {
            id,
            block: b.id,
            field: f.id,
            value: x.trim() || 'Без имени · ' + id.slice(0, 4),
            before: f.value,
          },
          { origin: 'map' },
        )
      })
      for (const b of n.blocks.filter(isResource)) {
        const hp = byKey(b, 'hp').value,
          max = byKey(b, 'max').value
        const block = el(p, 'div', 'mw-meter'),
          top = row(block)
        el(top, 'span', '', b.label)
        el(top, 'strong', '', hp + ' / ' + max)
        const bar = el(block, 'progress')
        bar.max = max
        bar.value = hp
        bar.setAttribute('aria-label', b.label)
        const line = row(block)
        const adjust = (k) => adjustResource(d.s, id, b.id, k * amount.valueAsNumber)
        button(line, 'Уменьшить · ' + b.label, 'Minus', () => adjust(-1))
        const amount = el(line, 'input')
        amount.type = 'number'
        amount.min = '0.01'
        amount.value = 1
        amount.setAttribute('aria-label', 'Изменить на')
        button(line, 'Увеличить · ' + b.label, 'Plus', () => adjust(1))
      }
    }
    action(p, 'Добавить ресурс', 'Plus', async () => {
      const label = await ask('Название нового ресурса')
      if (!label) return
      const max = Number(await ask('Начальное значение и предел', '10'))
      if (!max) return
      addResource(d.s, ids, label, max, m.id)
    })
    const available = d.s
      .values('definitions')
      .filter(
        (def) =>
          isResource(def.schema) &&
          ids.every((id) => !object(d.s, id).blocks.some((b) => b.defId === def.id)),
      )
    if (available.length) {
      const existing = select(
        p,
        'Из библиотеки',
        '',
        [['', 'Выберите…'], ...available.map((def) => [def.id, def.name])],
        () => {},
      )
      action(p, 'Применить определение', 'Link', () => useResource(d.s, ids, existing.value, m.id))
    }
    const sel = (fn) => updateTokens(d.s, m.id, ids, fn)
    check(
      p,
      'Закрепить на месте',
      ids.every((i) => m.tokens[i].locked),
      (x) => sel((t) => (t.locked = x)),
    )
    check(
      p,
      'Токены видны игрокам',
      ids.every((i) => m.tokens[i].public && !object(d.s, i).secret),
      (x) => d.visibility(ids, x),
    )
    if (ids.length === 1) action(p, 'Дублировать токен', 'Copy', () => d.duplicateToken(id))
    action(p, 'Снять с карты', 'X', () => sel((t, m) => delete m.tokens[t.id]))
  }
  section(p, 'Размещение')
  const choices = nodeList(d.s)
  if (!choices.length) return
  if (!choices.some((a) => a[0] === d.existing)) d.existing = choices[0][0]
  select(p, 'Узел', d.existing, choices, (x) => (d.existing = x))
  tool(d, p, 'place', 'Разместить на карте', 'MapPin')
  action(p, 'Показать по адресу', 'Focus', () => {
    const n = object(d.s, d.existing),
      pos = address(n)
    ensure(pos?.zone === m.zone, 'Узел не размещён в этой зоне')
    ensure(
      pos.x >= m.x && pos.x <= m.x + m.width && pos.y >= m.y && pos.y <= m.y + m.width * m.ratio,
      'Адрес вне этой карты',
    )
    d.edit('attach', (m) => (m.tokens[n.id] ??= token(n.id)))
    v.selection = [n.id]
    d.focus(pos)
    d.tool('select')
  })
  if (ids.length === 1 && choices.length > 1) {
    section(p, 'Физический адрес')
    const owner = select(
      p,
      'Владелец',
      choices.find(([i]) => i !== id)[0],
      choices.filter(([i]) => i !== id),
      () => {},
    )
    const target = row(p)
    for (const [code, label] of [
      ['container', 'Внутрь'],
      ['equipment', 'Надеть'],
    ])
      action(target, label, null, () => {
        if (confirm('Изменить физический адрес объекта?')) contain(d.s, id, owner.value, code)
      })
  }
}
function style(d, p) {
  const m = d.map,
    ids = d.v.selection,
    id = ids[0]
  input(p, 'Пульс всех, Гц', d.w.pulse, (x) => d.edit('pulse', (_, w) => (w.pulse = x)), 0, 5)
  if (!id) {
    hint(p, 'Выберите токен на карте.')
    return
  }
  const first = m.tokens[id],
    current = styleOf(d.w, first)
  section(p, 'Выбрано · ' + ids.length)
  const apply = (fn) => updateTokens(d.s, m.id, ids, fn)
  select(p, 'Шаблон', first.style, choices(d.w.styles), (x) =>
    apply((t) => {
      t.style = x
      t.override = {}
    }),
  )
  action(p, 'Сохранить как шаблон', 'Copy', async () => {
    const title = await ask('Имя шаблона')
    if (!title) return
    const key = uid()
    apply((t, _, w) => {
      w.styles[key] = { ...current, id: key, title }
      t.style = key
      t.override = {}
    })
  })
  check(p, 'Изменять сам шаблон', d.shared, (x) => {
    d.shared = x
    d.refresh()
  })
  const set = (key, value) => {
    if (d.shared) d.edit('template', (_, w) => (w.styles[first.style][key] = value))
    else apply((t) => (t.override[key] = value))
  }
  const value = d.shared ? d.w.styles[first.style] : current
  if (!d.shared)
    action(p, 'Сбросить свои настройки', 'RotateCcw', () => apply((t) => (t.override = {})))
  tint(p, 'Цвет', value.color, (x) => set('color', x))
  input(p, 'Размер, %', (value.scale ?? 1) * 100, (x) => set('scale', x / 100), 25, 600)
  input(p, 'Поворот, °', value.rotation ?? 0, (x) => set('rotation', x), -360, 360)
  const order = row(p)
  const stack = Object.values(m.tokens).map((t) => styleOf(d.w, t).order ?? 0)
  action(order, 'Выше всех', 'ArrowUp', () => set('order', Math.min(1e7, Math.max(...stack) + 1)))
  action(order, 'Ниже всех', 'ArrowDown', () =>
    set('order', Math.max(-1e7, Math.min(...stack) - 1)),
  )
  select(
    p,
    'Рамка',
    value.frame,
    [
      ['circle', 'Круг'],
      ['square', 'Квадрат'],
      ['diamond', 'Ромб'],
    ],
    (x) => set('frame', x),
  )
  check(p, 'Общая частота', value.pulse === null, (x) => set('pulse', x ? null : 0))
  if (value.pulse !== null) input(p, 'Пульс, Гц', value.pulse, (x) => set('pulse', x), 0, 5)
  file(p, 'Изображение', async (f) => {
    const { key } = await d.mediaFile(f)
    ensure(d.map === m && d.v.selection[0] === id, 'Выбор изменился')
    set('image', key)
  })
  if (value.image) action(p, 'Убрать изображение', 'X', () => set('image', null))
  check(p, 'Подпись с именем', value.text, (x) => set('text', x))
  check(p, 'Скрывать ноль и пустые', value.nonzero, (x) => set('nonzero', x))
  section(p, 'Поля на токене')
  const availableFields = fields(object(d.s, id))
  for (const [key, title] of availableFields.filter(([k]) => k !== 'identification/name')) {
    check(p, title, value.fields.includes(key), (x) =>
      set('fields', groupToggle(value.fields, key, x)),
    )
  }
  const missing = value.fields.filter((k) => !availableFields.some(([key]) => key === k))
  if (missing.length) hint(p, 'Нет компонента · ' + missing.length + '. Привязка сохранена.')
  section(p, 'Разрешено игрокам')
  check(p, 'Токен', first.public && !object(d.s, id).secret, (x) => d.visibility(ids, x))
  check(p, 'Изображение', first.portrait, (x) => apply((t) => (t.portrait = x)))
  for (const [key, label] of availableFields.filter(
    ([k]) => k === 'identification/name' || current.fields.includes(k),
  )) {
    check(p, label, first.fields.includes(key), (x) =>
      apply((t) => (t.fields = groupToggle(t.fields, key, x))),
    )
  }
}
function travel(d, p) {
  const m = d.map,
    v = d.v,
    ids = v.selection
  section(p, 'Партии')
  for (const item of Object.values(d.w.parties)) {
    const here = item.ids.filter((id) => m.tokens[id] && address(object(d.s, id))?.zone === m.zone)
    const b = action(p, item.title + ' · ' + here.length + '/' + item.ids.length, 'Users', () => {
      v.selection = here
      d.tool('select')
    })
    b.disabled = !here.length
  }
  roster(d, p)
  const b = action(p, 'Собрать партию · ' + ids.length, 'Plus', async () => {
    const name = await ask('Выбранные участники выйдут из прежних партий. Название новой партии')
    if (name) party(d.s, ids, name)
  })
  b.disabled = !ids.length
  section(p, 'Переходы')
  const dest = choices(d.w.maps).filter(([id]) => id !== m.id)
  if (!dest.length) {
    hint(p, 'Сначала импортируйте вторую карту.')
    return
  }
  if (!dest.some(([id]) => id === d.destination)) d.destination = dest[0][0]
  select(p, 'Назначение', d.destination, dest, (x) => (d.destination = x))
  tool(d, p, 'gate', 'Поставить переход', 'DoorOpen')
  const portal = m.gates.find((g) => g.id === d.gate) || m.gates[0]
  if (!portal) return
  const set = (key, x) =>
    d.edit('gate', (map) => (map.gates.find((g) => g.id === portal.id)[key] = x))
  select(
    p,
    'Точка',
    portal.id,
    m.gates.map((g) => [g.id, g.title]),
    (x) => {
      d.gate = x
      d.refresh()
    },
  )
  input(p, 'Название', portal.title, (x) => set('title', x))
  for (const k of ['x', 'y'])
    input(p, 'Выход ' + k.toUpperCase(), portal.exit[k], (x) =>
      set('exit', { ...portal.exit, [k]: x }),
    )
  for (const [k, l] of [
    ['available', 'Доступен'],
    ['discovered', 'Обнаружен'],
    ['public', 'Виден игрокам после обнаружения'],
  ])
    check(p, l, portal[k], (x) => set(k, x))
  const to = d.w.maps[portal.to]
  const go = action(
    p,
    'Перейти · ' + to.title,
    'ArrowRight',
    () => {
      const question =
        'Переместить объектов в «' +
        to.title +
        '» — ' +
        ids.length +
        '?' +
        (v.draft ? ' Предпросмотр высот и света будет сброшен.' : '')
      if (!confirm(question)) return
      const dest = move(d.s, m.id, ids, null, { gate: portal.id, confirmed: true })
      delete v.draft
      d.switch(dest, ids)
    },
    'primary',
  )
  go.disabled = !portal.available || !ids.length
  action(p, 'Удалить переход', 'Trash2', () =>
    d.edit('removeGate', (map) => (map.gates = map.gates.filter((g) => g.id !== portal.id))),
  )
}
function draw(d, p) {
  const m = d.map,
    v = d.v
  action(p, 'Управление слоями', 'Layers3', () => d.section('layers'))
  if (v.tool === 'brush') {
    input(
      p,
      'Диаметр пера, м',
      v.inkDiameter,
      (value) => {
        v.inkDiameter = value
        d.syncDiameter?.()
        d.save()
      },
      0.05,
      8,
    )
  }
  input(p, 'Заметка', v.note || '', (x) => {
    v.note = x
    d.save()
  })
  const marks = m.marks.filter((a) => a.layer === v.layer)
  if (!marks.length) {
    hint(p, 'Нарисуйте на карте. Чтобы переместить рисунок, включите «Выбор».')
    return
  }
  const item = marks.find((a) => a.id === d.mark)
  select(
    p,
    'Рисунок',
    item?.id || '',
    [['', 'Выберите…'], ...marks.map((a, i) => [a.id, a.text || 'Рисунок ' + (i + 1)])],
    (x) => {
      d.mark = x
      d.tool('select')
    },
  )
  if (!item) return
  if (m.layers.find((l) => l.id === item.layer)?.locked) {
    hint(p, 'Слой заблокирован. Разблокируйте его в панели слоёв для изменения рисунка.')
    return
  }
  const update = (key, x) => d.edit('mark', (m) => (m.marks.find((a) => a.id === item.id)[key] = x))
  if (item.kind !== 'text' && item.kind !== 'brush') {
    for (const [i, title] of [
      [0, 'Начало'],
      [1, 'Конец'],
    ])
      for (const k of ['x', 'y']) {
        input(p, title + ' ' + k.toUpperCase(), Number(item.points[i][k].toFixed(3)), (x) => {
          const points = structuredClone(item.points)
          points[i][k] = x
          update('points', points)
        })
      }
  }
  if (item.kind === 'text') input(p, 'Текст', item.text, (x) => update('text', x))
  tint(p, 'Цвет рисунка', item.color, (x) => update('color', x))
  if (m.layers.length > 1)
    select(
      p,
      'Перенести в',
      item.layer,
      m.layers.filter((l) => !l.locked).map((a) => [a.id, a.title]),
      (x) => {
        v.layer = x
        update('layer', x)
      },
    )
  check(p, 'Показывать на открытом слое', item.public, (x) => update('public', x))
  if (item.link)
    action(p, 'Открыть · ' + nameOf(object(d.s, item.link)), 'Link', () => d.host.card(item.link))
  action(p, 'Удалить рисунок', 'Trash2', () => d.removeMark())
  section(p, 'Преобразовать')
  const run = (kind, target) => {
    const id = convert(d.s, m.id, item.id, kind, target)
    if (kind === 'token') {
      d.v.selection = [id]
      d.section('objects')
    }
    if (kind === 'node') d.host.card(id)
    if (kind === 'gate') {
      d.gate = id
      d.section('travel')
    }
  }
  const line = row(p)
  action(line, 'В токен', null, () => run('token'))
  action(line, 'В узел', null, () => run('node'))
  const links = nodeList(d.s)
  if (links.length) {
    const o = select(p, 'Цель', links[0][0], links, () => {})
    action(p, 'Сделать ссылкой', 'Link', () => run('link', o.value))
  }
  const places = choices(d.w.maps).filter(([i]) => i !== m.id)
  if (places.length) {
    const to = select(p, 'Карта', places[0][0], places, () => {})
    action(p, 'Сделать переходом', 'DoorOpen', () => run('gate', to.value))
  }
}
function layerPanel(d, p) {
  const m = d.map,
    v = d.v,
    l = m.layers.find((l) => l.id === v.layer)
  hint(p, 'Верхняя строка рисуется поверх остальных. Потяните слой за маркер слева.')
  const layers = el(p, 'div', 'mw-layer-list')
  const editLayer = (id, fn) => d.edit('layer', (map) => fn(map.layers.find((a) => a.id === id)))
  for (const layer of [...m.layers].reverse()) {
    const line = row(layers, 'mw-layer-row')
    line.dataset.id = layer.id
    const grip = el(line, 'span', 'mw-grip')
    icon(grip, 'GripVertical', 15)
    const active = layer.id === v.layer
    action(
      line,
      layer.title,
      null,
      () => {
        v.layer = layer.id
        d.mark = null
        d.refresh()
      },
      active ? 'on' : '',
    )
    button(
      line,
      (layer.show ? 'Скрыть слой · ' : 'Показать слой · ') + layer.title,
      layer.show ? 'Eye' : 'EyeOff',
      () =>
        editLayer(layer.id, (a) => {
          a.show = !a.show
        }),
    )
    button(
      line,
      (layer.locked ? 'Разблокировать слой · ' : 'Заблокировать слой · ') + layer.title,
      layer.locked ? 'Lock' : 'Unlock',
      () =>
        editLayer(layer.id, (a) => {
          a.locked = !a.locked
        }),
      '',
      layer.locked ? 'on' : '',
    )
    button(
      line,
      (layer.public ? 'Закрыть доступ · ' : 'Разрешить игрокам · ') + layer.title,
      'Monitor',
      () =>
        editLayer(layer.id, (a) => {
          a.public = !a.public
        }),
      '',
      layer.public ? 'on' : '',
    )
  }
  const reorder = (ids) =>
    d.edit('layer.order', (map) => {
      const byId = new Map(map.layers.map((layer) => [layer.id, layer]))
      ensure(ids.length === byId.size && ids.every((id) => byId.has(id)), 'Список слоёв изменился')
      map.layers = ids.map((id) => byId.get(id)).reverse()
    })
  d.layerSort = Sortable.create(layers, {
    handle: '.mw-grip',
    animation: 120,
    onEnd(event) {
      if (event.oldIndex !== event.newIndex) reorder(d.layerSort.toArray())
    },
  })
  input(p, 'Имя слоя', l.title, (x) =>
    editLayer(l.id, (a) => {
      a.title = x
    }),
  )
  action(p, 'Новый слой', 'Layers3', async () => {
    const title = await ask('Название слоя')
    if (!title) return
    const id = uid()
    v.layer = id
    d.mark = null
    d.edit('layer', (m) => m.layers.push({ id, title, public: false, show: true }))
  })
  if (m.layers.length > 1) {
    const order = d.layerSort.toArray()
    const active = order.indexOf(v.layer)
    const buttons = row(p)
    for (const [step, caption, symbol] of [
      [-1, 'Поднять слой', 'ArrowUp'],
      [1, 'Опустить слой', 'ArrowDown'],
    ]) {
      const target = active + step
      button(
        buttons,
        caption,
        symbol,
        () => {
          const ids = [...order]
          ;[ids[active], ids[target]] = [ids[target], ids[active]]
          reorder(ids)
        },
        caption,
      ).disabled = target < 0 || target >= order.length
    }
    if (!l.locked)
      action(p, 'Удалить слой', 'Trash2', () => {
        if (confirm('Снять слой вместе с его рисунками?'))
          d.edit('layer', (map) => {
            map.marks = map.marks.filter((a) => a.layer !== l.id)
            map.layers = map.layers.filter((a) => a.id !== l.id)
          })
      })
  }
}
function brushSize(d, p) {
  const control = input(
    p,
    'Размер кисти, м',
    d.v.brush * 2,
    (size) => {
      d.v.brush = size / 2
      d.save()
      d.draw()
    },
    0.1,
    200,
  )
  const slider = el(control.parentElement, 'input', 'mw-brush-slider')
  slider.type = 'range'
  slider.min = '.1'
  slider.max = '20'
  slider.step = '.1'
  slider.value = d.v.brush * 2
  slider.setAttribute('aria-label', 'Диаметр кисти')
  slider.oninput = () => {
    control.value = slider.value
    d.v.brush = slider.valueAsNumber / 2
    d.draw()
  }
  slider.onchange = () => d.save()
  hint(p, 'Alt + колесо меняет диаметр над картой.')
}
function fog(d, p) {
  const f = d.map.fog,
    v = d.v
  const line = row(p)
  for (const [x, label] of [
    [true, 'Скрыть всё'],
    [false, 'Открыть всё'],
  ])
    action(line, label, null, () =>
      d.edit('fog', (m) => {
        m.fog.cover = x
        m.fog.strokes = []
      }),
    )
  const r = row(p)
  tool(d, r, 'reveal', 'Раскрыть', 'Eye')
  tool(d, r, 'cover', 'Скрыть', 'EyeOff')
  if (!['cover', 'reveal'].includes(v.tool)) brushSize(d, p)
  hint(p, 'Ведите кистью по карте. Последний штрих меняет только территорию.')
  section(p, 'Линия видимости')
  tool(d, p, 'los', 'Поставить наблюдателя', 'Crosshair')
  if (f.los) {
    for (const [k, label] of [
      ['height', 'Высота глаз, м'],
      ['range', 'Дальность, м'],
    ])
      input(p, label, f.los[k], (x) => d.edit('sight', (m) => (m.fog.los[k] = x)), 0.01)
    action(p, 'Убрать наблюдателя', 'X', () => d.edit('sight', (m) => (m.fog.los = null)))
    hint(
      p,
      'Видимость от точки ' +
        f.los.x.toFixed(1) +
        ' × ' +
        f.los.y.toFixed(1) +
        ' м. Луч идёт до 1 м над рельефом.',
    )
  }
  section(p, 'Доступ к объектам')
  roster(d, p)
  action(p, 'Настроить видимость полей', 'Settings2', () => d.section('style'))
}
function light(d, p) {
  const v = d.v,
    t = v.draft?.terrain || d.map.terrain,
    l = v.draft?.light || d.zone.light
  const tabs = row(p)
  action(
    tabs,
    'Рельеф',
    'Mountain',
    () => d.section('terrain'),
    v.section === 'terrain' ? 'on' : '',
  )
  action(tabs, 'Свет', 'Sun', () => d.section('light'), v.section === 'light' ? 'on' : '')
  if (v.section === 'terrain') {
    file(p, 'Импорт высот', async (f) => {
      const m = d.map,
        { key, img } = await d.mediaFile(f)
      ensure(d.map === m, 'Цель изменилась')
      if (
        Math.abs(img.height / img.width - m.ratio) > 0.001 &&
        !confirm('Пропорции различаются. Растянуть растр по границам карты?')
      )
        return
      d.preview((q) => (q.terrain.source = key))
    })
    input(p, 'Белый, м', t.range, (x) => d.preview((q) => (q.terrain.range = x)), 0.1, 10000)
    check(p, 'Наложить высоты', d.overlay, (x) => {
      d.overlay = x
      d.refresh()
    })
    hint(p, 'Синий · 0 м, красный · ' + t.range + ' м. Слой высот виден только мастеру.')
    section(p, 'Редактирование')
    const shapes = el(p, 'div', 'mw-tools')
    for (const [value, label] of [
      ['brush', 'Кисть'],
      ['rect', 'Прямоугольник'],
      ['ellipse', 'Эллипс'],
    ]) {
      action(
        shapes,
        label,
        null,
        () => {
          v.form = value
          d.tool('height')
        },
        v.form === value && v.tool === 'height' ? 'on' : '',
      )
    }
    const ops = el(p, 'div', 'mw-tools')
    for (const [value, label] of [
      ['set', 'Задать высоту'],
      ['add', 'Прибавить'],
      ['reset', 'Восстановить исходник'],
    ]) {
      action(
        ops,
        label,
        null,
        () => {
          v.mode = value
          d.tool('height')
        },
        v.mode === value ? 'on' : '',
      )
    }
    input(
      p,
      'Высота, м',
      v.height,
      (x) => {
        v.height = x
        d.save()
      },
      -10000,
      10000,
    )
    if (v.tool !== 'height') brushSize(d, p)
    tool(d, p, 'height', 'Править высоты', 'Mountain')
    if (t.edits.length)
      action(p, 'Убрать последний штрих', 'Undo2', () => d.preview((q) => q.terrain.edits.pop()))
    action(p, 'Сбросить рельеф', 'RotateCcw', () =>
      d.preview((q) => (q.terrain = { source: null, range: 10, edits: [] })),
    )
    action(p, 'Свет зоны', 'Sun', () => d.section('light'))
  } else {
    const set = (k, x) => d.editLamp((q) => (q.light[k] = x))
    check(p, 'Сначала в черновик', !!v.draft || !!d.lampDraft, (x) => {
      if (!x && v.draft) return d.commit()
      d.lampDraft = x
      d.refresh(false)
    })
    check(p, 'Освещение зоны', l.enabled, (x) => set('enabled', x))
    check(p, 'Следовать часам мира', l.clock, (x) => set('clock', x))
    if (l.clock)
      input(p, 'Часы мира', d.w.hour, (x) => change(d.s, 'world.clock', (w) => (w.hour = x)), 0, 24)
    section(p, 'Локальный свет')
    tool(d, p, 'lamp', 'Поставить свет', 'Plus')
    hint(
      p,
      'Щелчок добавляет свет. Тяните за край для радиуса. Перетаскивание центра снимает привязку.',
    )
    if (l.lamps.length) {
      const i = Math.max(
        0,
        l.lamps.findIndex((lamp) => lamp.id === d.selectedLamp),
      )
      const a = l.lamps[i]
      select(
        p,
        'Источник',
        a.id,
        l.lamps.map((lamp, n) => [lamp.id, 'Источник ' + (n + 1)]),
        (id) => {
          d.selectedLamp = id
          d.refresh()
        },
      )
      const setLamp = (key, x) =>
        d.editLamp((q) => {
          q.light.lamps.find((l) => l.id === a.id)[key] = x
        })
      check(p, 'Источник включён', a.enabled !== false, (x) => setLamp('enabled', x))
      check(p, 'Показывать точку света', a.marker, (x) => setLamp('marker', x))
      tint(p, 'Цвет источника', a.color, (x) => setLamp('color', x))
      input(p, 'Интенсивность', a.strength ?? 2, (x) => setLamp('strength', x), 0, 8)
      input(
        p,
        'Мягкость, %',
        (a.softness ?? 0.5) * 100,
        (x) => setLamp('softness', x / 100),
        0,
        100,
      )
      select(
        p,
        'Следует за',
        a.owner || '',
        [['', 'Без привязки'], ...tokens(d.s, d.map).map((t) => [t.id, nameOf(object(d.s, t.id))])],
        (id) =>
          d.editLamp((q) => {
            const l = q.light.lamps.find((x) => x.id === a.id)
            if (!id) delete l.owner
            else {
              const { x, y } = address(object(d.s, id))
              Object.assign(l, { owner: id, x, y })
            }
          }),
      )
      for (const [k, label] of [
        ['range', 'Радиус, м'],
        ['height', 'Высота источника, м'],
      ])
        input(p, label, a[k], (x) => setLamp(k, x), 0.1)
      action(p, 'Убрать источник', 'Trash2', () =>
        d.editLamp((q) => {
          q.light.lamps = q.light.lamps.filter((l) => l.id !== a.id)
        }),
      )
    }
    section(p, 'Небо · предпросмотр')
    skyControls(d, p, l)
  }
}
function output(d, p) {
  const m = d.map,
    source = d.host.source
  check(p, 'Разрешить фон и карту', m.public, (x) => d.edit('public', (map) => (map.public = x)))
  hint(
    p,
    'Игрокам доступны только открытые территории, разрешённые токены, поля и рисунки. Проверьте фон на секреты.',
  )

  action(p, 'К показу', 'Monitor', () => d.host.prepare(m.id), 'primary')
  action(p, 'Затемнить экран', 'EyeOff', () => source.clear())
  hint(
    p,
    'Выберите ракурс в «Подготовке». В пульте игроков нажмите «Показать» или «Обновить» для смены материала.',
  )
}
export const panels = {
  objects: ['Объекты', 'MapPin', objects],
  style: ['Токены', 'Settings2', style],
  travel: ['Партии и переходы', 'Users', travel],
  layers: ['Слои', 'Layers3', layerPanel],
  draw: ['Рисование', 'PenLine', draw],
  fog: ['Туман и обзор', 'CloudFog', fog],
  terrain: ['Высоты', 'Mountain', light],
  light: ['Освещение', 'Sun', light],
  maps: ['Карта и сетка', 'Grid2X2', maps],
  output: ['Показ игрокам', 'Monitor', output],
}
