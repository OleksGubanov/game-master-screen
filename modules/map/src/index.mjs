import { ensure, uid, state, address, object, nameOf, duplicateObject } from './world.mjs'
import { edit, transform, zoom, camera } from './space.mjs'
import { draw, surface } from './render.mjs'
import { index } from './terrain.mjs'
import { bind } from './gestures.mjs'
import { tooltips } from './popups.mjs'
import { tools, workspaceTools, options, activate } from './toolbar.mjs'
import { el, button, row, icon, readMedia } from './ui.mjs'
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
    if (!Object.hasOwn(tools, this.v.tool)) this.v.tool = 'select'
    this.show = this.v.inspector ?? !!this.v.draft
    this.overlay = this.v.section === 'terrain'
    this.root = el(null, 'div', 'mw')
    this.top = row(this.root, 'mw-top')
    const main = el(this.root, 'div', 'mw-body')
    this.rail = el(main, 'div', 'mw-rail')
    this.rail.setAttribute('role', 'toolbar')
    this.rail.setAttribute('aria-label', 'Инструменты карты')
    const work = el(main, 'div', 'mw-work')
    this.options = row(work, 'mw-options')
    this.options.setAttribute('aria-label', 'Параметры активного инструмента')
    this.stage = el(work, 'div', 'mw-stage')
    this.canvas = el(this.stage, 'canvas')
    this.fogCanvas = document.createElement('canvas')
    this.background = { canvas: document.createElement('canvas') }
    this.canvas.tabIndex = 0
    this.canvas.setAttribute('aria-label', 'Полотно карты')
    this.stopTips = tooltips(this.root)
    this.panel = el(main, 'aside', 'mw-panel')
    const foot = row(this.root, 'mw-foot')
    this.cursor = el(foot, 'span', 'mw-cursor', 'Координаты, м')
    this.scale = el(foot, 'span', 'mw-scale')
    button(foot, 'Отдалить', 'Minus', () => this.setCamera(zoom(this.cam, this.cam, 1 / 1.2)))
    this.percent = button(foot, 'Вписать карту', null, () => this.fit())
    button(foot, 'Приблизить', 'Plus', () => this.setCamera(zoom(this.cam, this.cam, 1.2)))
    button(foot, 'Вся карта', 'Maximize2', () => this.fit())
    this.save = () => {
      this.v.inspector = this.show
      this.host.changed()
    }
    bind(this)
    this.root.addEventListener('keydown', (e) => {
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.target.closest('input,select,textarea,dialog,[contenteditable],sl-menu') ||
        this.gesturing
      )
        return
      const item = Object.entries(tools).find(([, v]) => v[2] && 'Key' + v[2] === e.code)
      if (item) {
        e.preventDefault()
        activate(this, item[0])
      }
    })
    this.observer = new ResizeObserver(() => {
      if (this.root.clientWidth > 0) {
        const compact = this.root.clientWidth < 700
        if (compact !== this.compact) {
          this.compact = compact
          if (compact && this.compactReady) this.show = false
          this.compactReady = true
          this.refresh(false)
        }
        this.draw()
      }
    })
    this.observer.observe(this.stage)
    this.observer.observe(this.root)
    this.off = this.s.subscribe(null, () => {
      this.pickCache = null
      this.refresh(false)
    })
    this.refresh(false)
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
    if (this.host.source.mode === 'follow') this.host.source.update(this)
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
    if (this.host.registerImage) return this.host.registerImage(file.name, url, img)
    const key = uid()
    this.host.files[key] = url
    this.host.media.set(key, img)
    return { key, img }
  }
  duplicateToken(id) {
    this.v.selection = [duplicateObject(this.s, id, this.map.id)]
    this.section('objects')
  }
  async visibility(ids, on) {
    const secrets = ids.filter((id) => on && object(this.s, id).secret)
    if (secrets.length) {
      const map = this.map
      const agreed = await new Promise((resolve) => {
        const box = el(document.body, 'dialog', 'mw-ask')
        const body = el(box, 'div')
        el(
          body,
          'p',
          '',
          'Снять пометку «Только для мастера»? ' +
            secrets.map((id) => nameOf(object(this.s, id))).join(', '),
        )
        el(
          body,
          'p',
          '',
          'Игроки увидят токены и разрешённые поля. Токены на других картах останутся скрытыми.',
        )
        const line = row(body)
        button(line, 'Отмена', null, () => box.close(), 'Отмена')
        button(
          line,
          'Открыть и показать',
          null,
          () => box.close('yes'),
          'Открыть и показать',
          'primary',
        )
        box.onclose = () => {
          box.remove()
          resolve(box.returnValue === 'yes')
        }
        box.showModal()
      })
      if (this.disposed) return
      if (!agreed) return this.refresh(false)
      ensure(map === this.map, 'Карта изменилась. Повторите выбор.')
    }
    this.edit('visibility', (m, w, tx) => {
      for (const id of ids) {
        const n = object(this.s, id)
        ensure(m.tokens[id] && address(n)?.zone === m.zone, 'Токен недоступен')
        if (on && n.secret) {
          tx.edit('nodes', id).secret = false
          for (const other of Object.values(w.maps))
            if (other.tokens[id]) other.tokens[id].public = false
        }
        m.tokens[id].public = on
      }
    })
  }
  removeMark() {
    this.edit('removeMark', (m) => {
      const mark = m.marks.find((a) => a.id === this.mark)
      ensure(!m.layers.find((l) => l.id === mark?.layer)?.locked, 'Слой заблокирован')
      m.marks = m.marks.filter((a) => a.id !== this.mark)
    })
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
    this.selectedLamp = null
    this.refresh()
    this.host.onMap?.(id)
    if (this.host.source.mode === 'follow') this.host.source.update(this)
    return true
  }
  section(key) {
    this.show = true
    this.v.section = key
    if (!['layers', 'maps', 'output'].includes(key)) {
      this.overlay = key === 'terrain'
      this.v.tool = key === 'terrain' ? 'height' : key === 'light' ? 'lamp' : 'select'
      this.measure = null
    }
    this.refresh()
  }
  tool(key) {
    this.v.tool = key
    if (key !== 'measure') this.measure = null
    if (this.compact && key !== 'select') this.show = false
    this.refresh()
  }
  addLamp(p) {
    this.selectedLamp = uid()
    this.editLamp((q) => {
      q.light.enabled = true
      q.light.lamps.push({ ...p, id: this.selectedLamp, color: '#ffae50', height: 2, range: 9 })
    })
  }
  editLamp(fn) {
    if (this.v.draft || this.lampDraft) return this.preview(fn)
    this.edit('lamp', (m, w) => {
      const zone = w.zones[m.zone]
      fn(zone)
      ensure(zone.light.lamps.length <= 64, 'Достигнут предел источников')
    })
  }
  point(p) {
    ensure(this.layer?.canSee(p), 'Укажите точку за пределами тумана')
    this.host.source.point?.(this.map, p)
    this.pointer = { map: this.map.id, p }
    clearTimeout(this.pointerTimer)
    this.pointerTimer = setTimeout(() => {
      this.pointer = null
      this.requestDraw()
    }, 3000)
    this.requestDraw()
  }
  adjustLight(patch, finished) {
    const first = !this.v.draft
    const draft = this.v.draft || {
      map: this.map.id,
      base: this.physical,
      terrain: this.map.terrain,
      light: this.zone.light,
    }
    this.v.draft = { ...draft, light: { ...draft.light, ...patch } }
    if (first) options(this)
    if (finished) this.save()
    this.requestDraw()
  }
  preview(fn) {
    const v = this.v
    const draft = structuredClone(
      v.draft || {
        base: this.physical,
        map: v.map,
        light: this.zone.light,
        terrain: this.map.terrain,
      },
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
    this.skyPane?.dispose()
    this.skyPane = null
    this.layerSort?.destroy()
    this.layerSort = null
    this.closeMenu?.()
    this.panel.replaceChildren()
    workspaceTools(this)
    options(this)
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
    this.draw()
    if (persist) this.save()
  }
  requestLight(job) {
    this.nextLight = job
    if (this.lightBusy || !this.nextLight) return
    this.lightBusy = true
    this.nextLight = null
    const fallback = () => {
      this.lightBusy = false
      this.nextLight = null
      this.workerFailed = true
      this.keys = null
      this.lightWorker?.terminate()
      this.lightWorker = null
      if (!this.disposed) this.draw()
    }
    if (!this.lightWorker) {
      try {
        this.workerUrl = URL.createObjectURL(
          new Blob([MAP_LIGHT_WORKER], { type: 'text/javascript' }),
        )
        this.lightWorker = new Worker(this.workerUrl)
      } catch {
        fallback()
        return
      }
    }
    const finish = (layer) => {
      this.lightBusy = false
      const moving = this.dragLight && this.keys?.every((key, i) => i === 5 || key === job.keys[i])
      if (this.disposed || (this.keys !== job.keys && !moving) || !layer) {
        layer?.shade.close()
        layer?.mask.close()
      } else {
        if (this.layer?.worker) {
          this.layer.shade.close()
          this.layer.mask.close()
        }
        this.layer = {
          ...layer,
          worker: true,
          canSee: (p) => layer.covered[index(layer.r, p)] === 0,
        }
        this.draw()
      }
      if (!this.disposed && this.nextLight) this.requestLight(this.nextLight)
    }
    this.lightWorker.onmessage = ({ data }) => (data ? finish(data) : fallback())
    this.lightWorker.onerror = fallback
    const { light, hour, overlay } = job
    const { x, y, width, ratio, terrain, fog } = job.map
    const map = { x, y, width, ratio, terrain, fog }
    const image = this.host.media.get(map.terrain.source)
    const send = (source) => {
      if (this.disposed) {
        source?.close()
        return
      }
      this.lightWorker.postMessage({ map, light, hour, overlay, source }, source ? [source] : [])
    }
    if (image) createImageBitmap(image).then(send, fallback)
    else send(null)
  }
  requestDraw() {
    if (this.pendingDraw || this.disposed) return
    this.pendingDraw = requestAnimationFrame(() => {
      this.pendingDraw = 0
      this.draw()
    })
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
      light = this.dragLight || v.draft?.light || this.zone.light,
      terrain = v.draft?.terrain || m.terrain
    const keys = [m.id, m.x, m.y, m.width, m.fog, light, terrain, this.w.hour, this.overlay]
    if (!this.keys || keys.some((k, i) => k !== this.keys[i])) {
      const previous = this.keys
      this.keys = keys
      const asyncLight =
        !this.workerFailed &&
        (light.enabled || this.overlay) &&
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
          this.overlay && !asyncLight,
        )
      }
      if (asyncLight)
        this.requestLight({
          keys,
          map: { ...m, terrain },
          light,
          hour: this.w.hour,
          overlay: this.overlay,
        })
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
        background: this.background,
        fogCanvas: this.fogCanvas,
        selection: v.selection,
        pointer: this.pointer?.map === m.id ? this.pointer.p : null,
        mark: this.mark,
        drag: this.drag,
        stroke: this.stroke,
        measure: this.measure,
        lamps:
          v.section === 'light' || v.tool === 'lamp'
            ? light.lamps.map((l) => (l.id === this.movingLamp?.id ? this.movingLamp : l))
            : null,
        lampRange: v.tool === 'lamp',
        selectedLamp: this.selectedLamp,
        brush:
          this.brushPoint &&
          ['height', 'cover', 'reveal', 'brush'].includes(v.tool) &&
          (v.tool !== 'height' || v.form === 'brush')
            ? {
                point: this.brushPoint,
                radius: v.tool === 'brush' ? v.inkDiameter / 2 : v.brush,
                tool: v.tool,
              }
            : null,
      },
      this.last / 1000,
    )
    clearTimeout(this.animationTimer)
    if (this.animated)
      this.animationTimer = setTimeout(() => {
        if (this.canvas.isConnected) this.requestDraw()
      }, 50)
    this.percent.textContent = Math.round(this.cam.zoom * 100) + '%'
    this.scale.textContent =
      m.width + ' м · ' + (m.grid.show ? 'шаг ' + m.grid.size + ' м' : 'без сетки')
  }
  dispose() {
    this.disposed = true
    clearTimeout(this.pointerTimer)
    clearTimeout(this.animationTimer)
    cancelAnimationFrame(this.pendingDraw)
    this.stopTips()
    this.closeMenu?.()
    this.skyPane?.dispose()
    this.skyPane = null
    this.layerSort?.destroy()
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
