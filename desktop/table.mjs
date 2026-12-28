// One host view over the existing cards, map, scenario and presentation.
// SpatialDock owns every slot. These controls only invoke the existing editors.
import { el, button, select, icon } from '../modules/presentation/src/index.mjs'
import { attempt } from '../modules/map/src/ui.mjs'
import { state, ensure } from '../modules/map/src/world.mjs'
import { tableId, table, tabs, timeLabel, timeOf, setTime } from './table-state.mjs'

const action = (name, glyph, fn, label = '', cls = '') =>
  button(name, glyph, () => attempt(fn), label, cls)
const choice = (name, list, value, fn) => select(name, list, value, (x) => attempt(() => fn(x)))
const row = (...children) => el('div', 'tt-row', ...children)
const muted = (text) => el('span', 'tt-muted', text)
const space = () => el('span', 'grow')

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
    )
    tools.classList.add('tt-place')
    body.append(tools)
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
