// One host view over the existing cards, map, scenario and presentation.
// SpatialDock owns every slot. These controls only invoke the existing editors.
import { el, button, select, icon, dialog } from '../modules/presentation/src/index.mjs'
import { attempt } from '../modules/map/src/ui.mjs'
import {
  state,
  ensure,
  nodes,
  nameOf,
  byKey,
  adjustResource,
  object,
} from '../modules/map/src/world.mjs'
import {
  tableId,
  tableEdit,
  table,
  tabs,
  timeLabel,
  timeOf,
  setTime,
  fight,
  health,
  setDetail,
} from './table-state.mjs'
import { ask } from '../modules/map/src/ui.mjs'

const action = (name, glyph, fn, label = '', cls = '') =>
  button(name, glyph, () => attempt(fn), label, cls)
const choice = (name, list, value, fn) => select(name, list, value, (x) => attempt(() => fn(x)))
const row = (...children) => el('div', 'tt-row', ...children)
const muted = (text) => el('span', 'tt-muted', text)
const space = () => el('span', 'grow')
function field(parent, title, value = '', long = false) {
  const input = el(long ? 'textarea' : 'input')
  input.value = value || ''
  input.maxLength = long ? 12000 : 500
  input.setAttribute('aria-label', title)
  parent.append(el('label', 'tt-field', title, input))
  return input
}
function pick(parent, title, items, value) {
  const select = choice(title, [['', 'Не задано'], ...items], value || '', () => {})
  parent.append(el('label', 'tt-field', title, select))
  return select
}
function checks(parent, title, items, selected = []) {
  const wrap = el('details', 'tt-checks', el('summary', '', title + ' · ' + selected.length))
  const fields = items.map(([id, name]) => {
    const x = el('input')
    x.type = 'checkbox'
    x.value = id
    x.checked = selected.includes(id)
    wrap.append(el('label', 'tt-check', x, name))
    return x
  })
  parent.append(wrap)
  return () => fields.filter((f) => f.checked).map((f) => f.value)
}
function numeric(label, value, fn, min = -10000, max = 10000) {
  const input = el('input', 'tt-number')
  input.type = 'number'
  input.setAttribute('aria-label', label)
  input.title = label
  input.min = min
  input.max = max
  input.value = value
  input.step = 'any'
  input.onchange = () =>
    attempt(() => {
      if (!input.checkValidity() || !Number.isFinite(input.valueAsNumber)) {
        input.value = value
        throw Error('Проверьте число')
      }
      fn(input.valueAsNumber)
    })
  input.onkeydown = (e) => {
    if (e.key === 'Enter') input.blur()
  }
  return input
}

export class GameTable {
  constructor(api) {
    Object.assign(this, api)
    this.s = api.store
    this.view = api.data.tableView
    this.views = new Set()
    this.entry = {
      id: tableId,
      name: 'За столом',
      category: 'Игра',
      icon: () => icon('layers'),
      create: () => {
        const root = el('section', 'gm-table pw-shell')
        this.views.add(root)
        this.render(root)
        return root
      },
      dispose: (node) => this.views.delete(node),
    }
    this.off = api.store.subscribe(null, () => this.update())
    this.unwatch = api.library.subscribe(() => this.update())
  }
  get t() {
    return table(this.s)
  }
  get w() {
    return state(this.s)
  }
  get map() {
    return (
      this.w.maps[this.view.map] ||
      this.w.maps[this.mapNow()?.map.id] ||
      Object.values(this.w.maps)[0]
    )
  }
  get location() {
    return this.t.locations[this.map.id] || {}
  }
  get party() {
    return this.w.parties[this.view.party]?.id || ''
  }
  name(id) {
    return this.data.assets.names[id] || 'Нет материала'
  }
  updateSound() {
    this.update()
  }
  update() {
    if (this.timer || !this.views.size) return
    this.timer = requestAnimationFrame(() => {
      this.timer = 0
      for (const root of this.views) this.render(root)
    })
  }
  updateView(values) {
    Object.assign(this.view, values)
    this.changed()
    this.update()
  }
  open(id) {
    ensure(this.w.maps[id], 'Место недоступно')
    if (this.data.activity === 'show') this.updateView({ map: id })
    else this.openMap(id)
  }
  follow(id) {
    if (!this.w.maps[id]) return
    this.updateView({ map: id })
    const target = this.t.locations[id]?.scene
    if (target && this.world.resolve({ kind: 'scene', target })) this.openStory(target)
  }
  clock() {
    const n = timeOf(this.s, this.party)
    const shift = (minutes) => setTime(this.s, this.party, timeOf(this.s, this.party) + minutes)
    return el(
      'div',
      'tt-clock',
      action('Назад на 10 минут', 'minus', () => shift(-10)),
      el('strong', '', timeLabel(n)),
      action('Вперёд на 10 минут', 'plus', () => shift(10)),
    )
  }
  file(id, label) {
    const name = label || this.name(id)
    return action('Показать · ' + name, 'monitor', () => this.quick.show('file-' + id), name)
  }
  items(...types) {
    return this.library
      .list()
      .filter((i) => types.includes(i.type || i.kind))
      .map((i) => [i.id, i.name])
  }
  editLocation() {
    const m = this.map,
      l = this.location
    const d = dialog('Материалы локации')
    d.classList.add('tt-dialog')
    const grid = el('div', 'tt-grid')
    const name = field(grid, 'Название локации', m.title)
    const scene = pick(
      grid,
      'Полотно сценария',
      this.world
        .list()
        .filter((i) => i.kind === 'scene')
        .map((i) => [i.id, i.name]),
      l.scene,
    )
    const images = this.items('image')
    const day = pick(grid, 'Дневной вид', images, l.day)
    const evening = pick(grid, 'Вечерний вид', images, l.evening)
    const background = pick(grid, 'Фон локации', this.items('audio'), l.background)
    d.append(grid)
    const note = field(d, 'Подсказка мастеру', l.note, true)
    const files = checks(d, 'Раздатка и видения', this.items('image', 'text', 'video'), l.files)
    const effects = checks(d, 'Эффекты', this.items('audio'), l.effects)
    d.append(
      action(
        'Сохранить локацию',
        'check',
        () => {
          ensure(name.value.trim() && this.w.maps[m.id], 'Укажите название')
          tableEdit(this.s, 'location', (t, w) => {
            w.maps[m.id].title = name.value.trim()
            t.locations[m.id] = {
              scene: scene.value,
              day: day.value,
              evening: evening.value,
              background: background.value,
              note: note.value,
              files: files(),
              effects: effects(),
            }
          })
          d.close()
          if (scene.value) this.openStory(scene.value)
        },
        'Сохранить локацию',
        'accent',
      ),
    )
  }
  locationView(body) {
    const m = this.map,
      link = this.location
    const tools = row(
      choice(
        'Текущая локация',
        Object.values(this.w.maps).map((x) => [x.id, x.title]),
        m.id,
        (id) => this.open(id),
      ),
      action(
        'Показать карту · ' + m.title,
        'map',
        () => this.quick.show('map-' + m.id),
        'Карта',
        'tt-main',
      ),
      action('Проверить карту · ' + m.title, 'eye', () => this.quick.show('map-' + m.id, true)),
      action('Настроить локацию', 'settings', () => this.editLocation()),
    )
    tools.classList.add('tt-place')
    body.append(tools)
    if (this.data.activity === 'prepare' || !Object.keys(link).length)
      body.append(
        row(
          action('Импорт в библиотеку', 'upload', () => this.importFile(), 'Файлы'),
          action(
            'Настроить материалы места',
            'pencil',
            () => this.editLocation(),
            'Связать материалы',
          ),
          action('Создать локацию', 'plus', () => this.materials.create('map'), 'Локация'),
        ),
      )
    const actions = row()
    if (link.day) actions.append(this.file(link.day, 'День'))
    if (link.evening) actions.append(this.file(link.evening, 'Вечер'))
    if (link.background)
      actions.append(
        action(
          'Фон · ' + this.name(link.background),
          'sound',
          () => this.sound.play(link.background),
          this.name(link.background),
          'tt-audio',
        ),
      )
    for (const id of link.effects || [])
      actions.append(
        action(
          'Эффект · ' + this.name(id),
          'play',
          () => this.sound.play(id, true),
          this.name(id),
          'tt-audio',
        ),
      )
    for (const id of link.files || []) actions.append(this.file(id))
    if (actions.children.length) body.append(actions)
    if (link.note) body.append(el('p', 'tt-note', link.note))
    const fav = row()
    for (const id of this.t.favourites) fav.append(this.file(id))
    if (fav.children.length) body.append(fav)
  }
  meter(n) {
    const b = health(n)
    if (!b) return muted('Без ресурса')
    const delta = (k) => adjustResource(this.s, n.id, b.id, k)
    const strip = el(
      'div',
      'tt-meter',
      action('Урон · ' + nameOf(n), 'minus', () => delta(-1)),
      el('b', '', byKey(b, 'hp').value + ' / ' + byKey(b, 'max').value),
      action('Лечение · ' + nameOf(n), 'plus', () => delta(1)),
    )
    strip.title = b.label
    if (!byKey(b, 'hp').value) strip.classList.add('empty-hp')
    return strip
  }
  condition(id) {
    const detail = this.t.details[id] || {}
    const label = 'Состояние · ' + nameOf(object(this.s, id))
    return action(
      label,
      null,
      async () => {
        const value = await ask(label, detail.condition || '')
        if (value !== null) setDetail(this.s, id, { condition: value })
      },
      detail.condition || '+ Состояние',
      'tt-state',
    )
  }
  combatView(body) {
    const c = this.t.combat
    const doFight = (action, id, value) => fight(this.s, action, id, value)
    const actors = nodes(this.s).filter((n) => !c.order.some((r) => r.id === n.id))
    const select = choice(
      'Добавить в бой',
      [['', 'Добавить участника…'], ...actors.map((n) => [n.id, nameOf(n)])],
      '',
      (id) => id && doFight('add', id, 0),
    )
    body.append(
      row(
        select,
        action('Сортировать по инициативе', 'down', () => doFight('sort'), 'Порядок'),
      ),
    )
    if (!c.order.length) {
      body.append(
        el(
          'p',
          'tt-note',
          'Выберите участников, введите инициативу и нажмите «Порядок». Мастер сам назначает последствия.',
        ),
      )
      return
    }
    const head = row(
      muted('Раунд'),
      numeric(
        'Раунд',
        c.round,
        (v) => {
          ensure(Number.isInteger(v), 'Нужен целый раунд')
          doFight('round', null, v)
        },
        1,
        1e6,
      ),
      space(),
      action('Следующий ход', 'right', () => doFight('next'), 'Ход', 'tt-main'),
      action('Завершить бой', 'power', () => {
        if (confirm('Завершить бой? Здоровье, состояния и расположение останутся на месте.'))
          doFight('end')
      }),
    )
    body.append(head)
    for (const { id, initiative, out } of c.order) {
      const n = object(this.s, id),
        name = nameOf(n)
      const item = el('div', 'tt-actor' + (out ? ' tt-out' : c.active === id ? ' tt-turn' : ''))
      item.append(
        row(
          numeric('Инициатива · ' + name, initiative, (v) => doFight('initiative', id, v)),
          action('Карточка · ' + name, null, () => this.card(id, 'viewer'), name, 'tt-name'),
          action('Поднять · ' + name, 'up', () => doFight('reorder', id, -1)),
          action('Опустить · ' + name, 'down', () => doFight('reorder', id, 1)),
          action('Убрать из боя · ' + name, 'x', () => doFight('remove', id)),
        ),
      )
      item.append(
        row(
          this.meter(n),
          this.condition(id),
          space(),
          action(
            (out ? 'Вернуть в бой · ' : 'Выбыл · ') + name,
            out ? 'undo' : 'hidden',
            () => doFight('out', id),
            out ? 'Вернуть' : 'Выбыл',
          ),
        ),
      )
      if (!out)
        item.append(
          action(
            'Передать ход · ' + name,
            c.active === id ? 'check' : 'play',
            () => doFight('active', id),
            c.active === id ? 'Сейчас ходит' : 'Передать ход',
            'tt-pass',
          ),
        )
      body.append(item)
    }
  }
  render(root) {
    const old = root.querySelector('.tt-scroll')
    const key = this.view.tab + '-' + this.map.id
    const top = old?.dataset.page === key ? old.scrollTop : 0
    const head = el('div', 'tt-head')
    const nav = el('div', 'tt-tabs')
    const views = {
      place: this.locationView,
      cast: this.castView,
      combat: this.combatView,
      log: this.logView,
      sound: this.soundView,
    }
    const tab = views[this.view.tab] ? this.view.tab : 'place'
    for (const [name, fn] of Object.entries(views)) {
      if (!fn) continue
      const item = action(tabs[name], null, () => this.updateView({ tab: name }), tabs[name])
      item.setAttribute('aria-pressed', String(name === tab))
      nav.append(item)
    }
    head.append(nav, space(), this.clock())
    const body = el('div', 'tt-scroll')
    body.dataset.page = key
    views[tab].call(this, body)
    root.replaceChildren(head, body)
    body.scrollTop = top
  }
  dispose() {
    this.off()
    this.unwatch()
    cancelAnimationFrame(this.timer)
    this.views.clear()
  }
}
