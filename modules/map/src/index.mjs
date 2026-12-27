import { ensure, uid, state, address } from './world.mjs'
import { edit, transform, zoom, camera } from './space.mjs'
import { draw, surface } from './render.mjs'
import { bind } from './gestures.mjs'
import { el, action, button, select, row, icon, readMedia } from './ui.mjs'
import { panels } from './panels.mjs'
export {
  project,
  openStore,
  state,
  create,
  addResource,
  useResource,
  adjustResource,
  tokens,
} from './world.mjs'
export { move, contain, locate, party, addMap, convert, updateTokens } from './space.mjs'
export { pack, unpack } from './archive.mjs'
export { MapSource, consumer } from './presentation.mjs'
export { database, save, load } from './storage.mjs'
export { decode } from './ui.mjs'
export const typeId = 'gms.map.workspace'
const tips = {
  select: 'Выбор · Shift для группы',
  hand: 'Перетащите карту',
  measure: 'Протяните линию',
  new: 'Щёлкните для создания',
  place: 'Укажите новое место',
  los: 'Укажите точку обзора',
  gate: 'Укажите вход',
  lamp: 'Укажите источник',
  height: 'Нарисуйте высоту',
  reveal: 'Раскройте участок',
  cover: 'Закрасьте участок',
  text: 'Щёлкните для заметки',
  brush: 'Свободное рисование',
  line: 'Протяните линию',
  ellipse: 'Нарисуйте эллипс',
  rect: 'Нарисуйте прямоугольник',
}
export class MapDock {
  constructor(host, id, initial = {}) {
    this.host = host
    this.id = id
    this.s = host.store
    this.v = {
      map: Object.keys(this.w.maps)[0],
      section: 'objects',
      tool: 'select',
      selection: [],
      cameras: {},
      brush: 1.5,
      ink: '#ffce77',
      inkDiameter: 0.35,
      mode: 'set',
      form: 'brush',
      height: 4,
      ...initial,
    }
    if (!Object.hasOwn(this.w.maps, this.v.map)) {
      this.v.map = Object.keys(this.w.maps)[0]
      delete this.v.draft
    }
    if (!Object.hasOwn(panels, this.v.section)) this.v.section = 'objects'
    if (!Object.hasOwn(tips, this.v.tool)) this.v.tool = 'select'
    this.show = true
    this.overlay = this.v.section === 'terrain'
    this.root = el(null, 'div', 'mw')
    this.top = row(this.root, 'mw-top')
    const main = el(this.root, 'div', 'mw-body')
    this.rail = el(main, 'div', 'mw-rail')
    this.stage = el(main, 'div', 'mw-stage')
    this.canvas = el(this.stage, 'canvas')
    this.canvas.tabIndex = 0
    this.canvas.setAttribute('aria-label', 'Полотно карты')
    this.tip = el(this.stage, 'div', 'mw-tip')
    this.panel = el(main, 'aside', 'mw-panel')
    const foot = row(this.root, 'mw-foot')
    this.cursor = el(foot, 'span', 'mw-cursor', 'Координаты, м')
    this.scale = el(foot, 'span', 'mw-scale')
    button(foot, 'Отдалить', 'Minus', () => this.setCamera(zoom(this.cam, this.cam, 1 / 1.2)))
    this.percent = button(foot, 'Вписать карту', null, () => this.fit())
    button(foot, 'Приблизить', 'Plus', () => this.setCamera(zoom(this.cam, this.cam, 1.2)))
    button(foot, 'Вся карта', 'Maximize2', () => this.fit())
    this.save = () => this.host.changed()
    bind(this)
    this.observer = new ResizeObserver(() => {
      if (this.root.clientWidth > 0) {
        const compact = this.root.clientWidth < 700
        if (compact !== this.compact) {
          this.compact = compact
          if (compact) this.show = false
          this.refresh(false)
        }
        this.draw()
      }
    })
    this.observer.observe(this.stage)
    this.observer.observe(this.root)
    this.off = this.s.subscribe(null, () => this.refresh(false))
    this.refresh(false)
    const frame = (t) => {
      if (this.disposed) return
      if (this.canvas.isConnected && t - (this.last || 0) > 50 && this.animated) this.draw()
      this.frame = requestAnimationFrame(frame)
    }
    this.frame = requestAnimationFrame(frame)
  }
  get w() {
    return state(this.s)
  }
  get map() {
    return this.w.maps[this.v.map]
  }
  get zone() {
    return this.w.zones[this.map.zone]
  }
  get cam() {
    return (this.v.cameras[this.v.map] ??= camera(this.map))
  }
  get physical() {
    return JSON.stringify([this.zone.light, this.map.terrain])
  }
  transform() {
    return transform(this.map, this.cam, this.stage.clientWidth, this.stage.clientHeight)
  }
  setCamera(c) {
    this.v.cameras[this.v.map] = c
    this.draw()
    this.save()
    if (this.host.source.mode === 'follow') this.host.source.update()
  }
  fit() {
    this.setCamera(camera(this.map))
  }
  focus(p) {
    this.show = !this.compact
    this.setCamera({ x: p.x, y: p.y, zoom: Math.max(1.6, this.cam.zoom) })
    this.refresh()
  }
  edit(key, fn) {
    edit(this.s, this.map.id, key, fn)
  }
  async mediaFile(file) {
    const m = this.map,
      { url, img } = await readMedia(file)
    ensure(!this.disposed && this.map === m, 'Карта уже изменилась')
    const key = uid()
    this.host.files[key] = url
    this.host.media.set(key, img)
    return { key, img }
  }
  removeMark() {
    this.edit('removeMark', (m) => (m.marks = m.marks.filter((a) => a.id !== this.mark)))
    this.mark = null
  }
  switch(id, ids = []) {
    if (this.v.draft && id !== this.map.id) {
      if (!confirm('Отменить предпросмотр рельефа и света перед сменой карты?')) return false
      delete this.v.draft
    }
    this.v.map = id
    this.v.selection = ids
    this.overlay = false
    this.measure = null
    this.mark = null
    this.v.tool = 'select'
    this.refresh()
    if (this.host.source.mode === 'follow') this.host.source.update()
    return true
  }
  section(key) {
    this.show = true
    this.v.section = key
    this.overlay = key === 'terrain'
    this.v.tool = 'select'
    this.measure = null
    this.refresh()
  }
  tool(key) {
    this.v.tool = key
    if (key !== 'measure') this.measure = null
    if (this.compact && key !== 'select') this.show = false
    this.refresh()
  }
  preview(fn) {
    const v = this.v
    const draft = structuredClone(
      v.draft || { base: this.physical, map: v.map, light: this.zone.light, terrain: this.map.terrain },
    )
    fn(draft)
    ensure(draft.light.lamps.length <= 64, 'Достигнут предел источников')
    v.draft = draft
    this.refresh()
  }
  commit() {
    const q = this.v.draft
    ensure(
      q.map === this.v.map && this.physical === q.base,
      'Рельеф или свет уже изменён. Отмените черновик и повторите.',
    )
    this.edit('terrain', (m, w) => {
      m.terrain = q.terrain
      w.zones[m.zone].light = q.light
    })
    this.discard()
  }
  discard() {
    delete this.v.draft
    this.overlay = false
    this.tool('select')
  }
  refresh(persist = true) {
    const v = this.v
    if (!this.map) {
      delete v.draft
      v.map = Object.keys(this.w.maps)[0]
    }
    const m = this.map
    if (!m.layers.some((l) => l.id === v.layer)) v.layer = m.layers[0].id
    v.selection = v.selection.filter(
      (id) => m.tokens[id] && address(this.s.get('nodes', id))?.zone === m.zone,
    )
    const scroll = this.lastPanel === v.section ? this.panel.scrollTop : 0
    this.lastPanel = v.section
    this.top.replaceChildren()
    this.rail.replaceChildren()
    this.panel.replaceChildren()
    const sel = select(
      this.top,
      'Карта',
      v.map,
      Object.values(this.w.maps).map((m) => [m.id, m.title]),
      (id) => {
        if (!this.switch(id)) this.refresh()
      },
    )
    sel.parentElement.classList.add('mw-map-select')
    button(this.top, 'Импорт и калибровка', 'FilePlus2', () => this.section('maps'))
    el(this.top, 'i', 'mw-divide')
    for (const [key, name, symbol] of [
      ['select', 'Выбор', 'MousePointer2'],
      ['hand', 'Двигать', 'Hand'],
      ['measure', 'Измерить', 'Ruler'],
    ]) {
      button(this.top, name, symbol, () => this.tool(key), name, key === v.tool ? 'on' : '')
    }
    button(this.top, 'Добавить объект', 'Plus', () => this.tool('new'), 'Объект', 'primary mw-add')
    button(this.top, 'Панель инструментов', this.show ? 'PanelRightClose' : 'PanelRightOpen', () => {
      this.show = !this.show
      this.refresh()
    })
    for (const [key, [title, symbol]] of Object.entries(panels)) {
      button(
        this.rail,
        title,
        symbol,
        () => this.section(key),
        '',
        this.show && v.section === key ? 'on' : '',
      )
    }
    this.panel.hidden = !this.show
    if (this.show) {
      const [title, symbol, render] = panels[v.section]
      const head = row(this.panel, 'mw-panel-head')
      icon(head, symbol, 18)
      el(head, 'h2', '', title)
      button(head, 'Закрыть панель', 'X', () => {
        this.show = false
        this.refresh()
      })
      render(this, this.panel)
      this.panel.scrollTop = scroll
    }
    this.canvas.dataset.tool = v.tool
    this.tip.textContent = (v.draft ? 'Предпросмотр · ' : '') + tips[v.tool]
    this.tip.hidden = v.tool === 'select' && !v.draft
    this.draw()
    if (persist) this.save()
  }
  requestLight(job) {
    this.nextLight = job
    if (this.lightBusy || !this.nextLight) return
    this.lightBusy = true
    this.nextLight = null
    if (!this.lightWorker) {
      this.workerUrl = URL.createObjectURL(new Blob([MAP_LIGHT_WORKER], { type: 'text/javascript' }))
      this.lightWorker = new Worker(this.workerUrl)
    }
    const finish = (layer) => {
      this.lightBusy = false
      if (this.disposed || this.keys !== job.keys || !layer) {
        layer?.shade.close()
        layer?.mask.close()
      } else {
        if (this.layer?.worker) {
          this.layer.shade.close()
          this.layer.mask.close()
        }
        this.layer = { ...layer, worker: true }
        this.draw()
      }
      if (!this.disposed && this.nextLight) this.requestLight(this.nextLight)
    }
    this.lightWorker.onmessage = ({ data }) => finish(data)
    this.lightWorker.onerror = () => finish(null)
    const { map, light, hour, overlay } = job
    const image = this.host.media.get(map.terrain.source)
    const send = (source) => {
      if (this.disposed) {
        source?.close()
        return
      }
      this.lightWorker.postMessage({ map, light, hour, overlay, source }, source ? [source] : [])
    }
    if (image) createImageBitmap(image).then(send, () => finish(null))
    else send(null)
  }
  draw() {
    const w = this.stage.clientWidth,
      h = this.stage.clientHeight
    if (!w || !h || this.disposed) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const c = this.canvas
    if (c.width !== Math.round(w * ratio) || c.height !== Math.round(h * ratio)) {
      c.width = Math.round(w * ratio)
      c.height = Math.round(h * ratio)
    }
    const g = c.getContext('2d')
    g.setTransform(ratio, 0, 0, ratio, 0, 0)
    const v = this.v,
      m = this.map,
      light = v.draft?.light || this.zone.light,
      terrain = v.draft?.terrain || m.terrain
    const keys = [m.id, m.x, m.y, m.width, m.fog, light, terrain, this.w.hour, this.overlay]
    if (!this.keys || keys.some((k, i) => k !== this.keys[i])) {
      const previous = this.keys
      this.keys = keys
      const asyncLight =
        light.enabled &&
        !this.overlay &&
        typeof MAP_LIGHT_WORKER !== 'undefined' &&
        typeof Worker !== 'undefined' &&
        typeof OffscreenCanvas !== 'undefined'
      if (!asyncLight || !previous || previous[0] !== m.id || previous[4] !== m.fog) {
        if (this.layer?.worker) {
          this.layer.shade.close()
          this.layer.mask.close()
        }
        this.layer = surface(
          { ...m, terrain },
          asyncLight ? { ...light, enabled: false } : light,
          this.w.hour,
          this.host.media,
          this.overlay,
        )
      }
      if (asyncLight)
        this.requestLight({ keys, map: { ...m, terrain }, light, hour: this.w.hour, overlay: false })
      else this.nextLight = null
    }
    this.last = performance.now()
    this.animated = Object.values(m.tokens).some(
      (t) => (t.override.pulse ?? this.w.styles[t.style].pulse ?? this.w.pulse) > 0,
    )
    draw(
      g,
      w,
      h,
      this.s,
      m,
      this.cam,
      this.host.media,
      this.layer,
      {
        selection: v.selection,
        mark: this.mark,
        drag: this.drag,
        stroke: this.stroke,
        measure: this.measure,
        lamps:
          v.section === 'light' || v.tool === 'lamp'
            ? light.lamps.map((l) => (l.id === this.movingLamp?.id ? this.movingLamp : l))
            : null,
        lampRange: v.tool === 'lamp',
        brush:
          this.brushPoint &&
          ['height', 'cover', 'reveal'].includes(v.tool) &&
          (v.tool !== 'height' || v.form === 'brush')
            ? { point: this.brushPoint, radius: v.brush, tool: v.tool }
            : null,
      },
      this.last / 1000,
    )
    this.percent.textContent = Math.round(this.cam.zoom * 100) + '%'
    this.scale.textContent =
      m.width + ' м · ' + (m.grid.show ? 'шаг ' + m.grid.size + ' м' : 'без сетки')
  }
  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.lightWorker?.terminate()
    if (this.workerUrl) URL.revokeObjectURL(this.workerUrl)
    if (this.layer?.worker) {
      this.layer.shade.close()
      this.layer.mask.close()
    }
    this.off()
  }
}
export { nodes, rootId } from './world.mjs'
export * as ui from './ui.mjs'
