import { button, dialog, el, composition } from '../modules/presentation/src/index.mjs'
import { state, ensure } from '../modules/map/src/world.mjs'
import { camera } from '../modules/map/src/space.mjs'
import { canvas, draw, surface } from '../modules/map/src/render.mjs'
import { publicLight, seal } from '../modules/map/src/presentation.mjs'
import { attempt } from '../modules/map/src/ui.mjs'

export const sourceId = ({ kind, id }) =>
  ({ node: 'card', map: 'map', media: 'file', scene: 'scene' })[kind] + '-' + id

// This preview has no route to OutputLink. It allows the GM to check a
// closed map through the same mask and projection before granting access.
export function checkMap(store, media, key) {
  const w = state(store),
    m = { ...w.maps[key], public: true }
  const c = canvas(768, 432),
    g = c.getContext('2d', { alpha: false })
  const layer = surface(m, publicLight(store, m), w.hour, media),
    cam = camera(m)
  draw(g, c.width, c.height, store, m, cam, media, layer)
  const pixels = g.getImageData(0, 0, c.width, c.height)
  seal(pixels, m, cam, layer)
  g.putImageData(pixels, 0, 0)
  return c
}

export class QuickShow {
  constructor({ providers, director, store, media, notice, refresh, monitor, monitorLive }) {
    Object.assign(this, {
      providers,
      director,
      store,
      media,
      notice,
      refresh,
      monitor,
      monitorLive,
    })
    this.sources = providers.sources
    this.back = button(
      'Вернуть карту',
      'undo',
      () => attempt(() => this.restore()),
      'К карте',
      'quick-back',
    )
    this.back.hidden = true
    this.off = this.sources.subscribe(({ id, revoke }) => {
      if (revoke && this.previous?.layers.some((l) => l.id === id)) this.reset()
    })
  }
  reset() {
    this.previous = null
    this.back.hidden = true
  }
  sync() {
    const d = this.director
    if (!d.active || !d.session || d.status === 'hiding' || this.session !== d.session) this.reset()
    if (d.active === d.displayed && d.active?.layers.some((l) => l.id.startsWith('map-')))
      this.reset()
    if (this.previous && !this.previous.layers.every((l) => this.sources.allowed(l))) this.reset()
    this.back.hidden = !this.previous
    this.back.disabled = !!(d.pending || d.busy)
  }
  ready() {
    const d = this.director
    if (!d.session) {
      this.monitor()
      throw Error('Подключите экран игроков и проверьте чёрный кадр.')
    }
    ensure(
      d.status !== 'hiding' && !d.delayed && !d.window?.minimized,
      'Дождитесь доступного экрана игроков',
    )
    ensure(!d.pending && !d.busy, 'Дождитесь подтверждения кадра')
  }
  restore() {
    this.ready()
    const scene = this.previous
    ensure(
      scene &&
        this.session === this.director.session &&
        scene.layers.every((l) => this.sources.allowed(l)),
      'Возврат недоступен. Проверьте доступ к карте.',
    )
    ensure(this.director.publish(scene), 'Показ карты недоступен')
    this.monitorLive()
    this.reset()
  }
  publish(id) {
    this.ready()
    const item = this.sources.items.get(id),
      d = this.director
    ensure(item && this.sources.allowed({ id }), 'Доступ закрыт')
    const scene = composition(item.name.slice(0, 120) || 'Материал', id)
    const prior = d.displayed
    const save = item.type !== 'map' && prior?.layers.some((l) => l.id.startsWith('map-'))
    const prev = save ? structuredClone(prior) : this.previous
    // Follow the framing the players last saw, even if the GM pans behind
    // a handout. On return the image is rendered from current world state.
    if (save)
      for (const l of prev.layers)
        if (l.id.startsWith('map-') && l.mode === 'follow') {
          l.camera = { ...this.providers.camera(l.id) }
          l.mode = 'fixed'
        }
    ensure(d.publish(scene), 'Проверьте доступ к материалу')
    this.monitorLive()
    if (item.type === 'map') this.reset()
    else if (prev) {
      this.session = d.session
      this.previous = prev
      this.sync()
    }
  }
  show(id, inspect = false) {
    const item = this.sources.items.get(id)
    ensure(item, 'Материал недоступен')
    if (!inspect && this.sources.allowed({ id })) return this.publish(id)
    const d = dialog('Проверка · ' + item.name)
    d.classList.add('gms-check')
    const epoch = this.providers.epoch(id)
    let text = ''
    try {
      if (item.type === 'map') {
        d.append(checkMap(this.store, this.media, id.slice(4)))
        d.append(
          el(
            'p',
            'muted',
            'Разрешение откроет фон и доступные слои. Закрытые области и личные данные останутся скрыты.',
          ),
        )
      } else if (['image', 'video', 'snapshot'].includes(item.type)) {
        const img = el('img')
        img.alt = 'Предпросмотр для мастера'
        img.src = item.type === 'video' ? item.thumb : item.read()
        d.append(img)
      } else {
        if (item.type === 'card' && !item.check()) {
          d.append(
            el(
              'p',
              'muted',
              'Для показа снимите пометку мастера в карточке и отметьте доступные поля. Остальные сведения останутся закрыты.',
            ),
          )
          item.tools(d)
        }
        const sample = el('pre', 'gms-document')
        const sync = () => {
          text = item.check?.() === false ? '' : item.read()
          sample.textContent = text || 'Нет открытых фрагментов. Проверьте доступ.'
        }
        d.addEventListener('change', sync)
        sync()
        d.append(sample)
      }
      const buttons = el('div', 'row')
      const allow = this.sources.allowed({ id })
      const confirm = (send) =>
        attempt(() => {
          if (send) this.ready()
          ensure(
            this.sources.items.get(id) === item && epoch === this.providers.epoch(id),
            'Источник изменился. Проверьте его повторно.',
          )
          if (item.type === 'text' || item.type === 'card') {
            ensure(
              text.trim() && text.length <= 4000 && text === item.read(),
              'Проверьте открытый текст, до 4000 символов',
            )
          }
          if (!this.sources.allowed({ id })) this.providers.permission(id, true)
          ensure(this.sources.allowed({ id }), 'Проверьте доступ к материалу')
          d.close()
          this.refresh()
          if (send) this.publish(id)
          else this.notice('Разрешено для последующего показа')
        })
      if (allow)
        buttons.append(
          button(
            'Закрыть доступ',
            'lock',
            () =>
              attempt(() => {
                this.providers.permission(id, false)
                d.close()
                this.refresh()
              }),
            'Закрыть доступ',
          ),
        )
      else
        buttons.append(
          button('Разрешить без показа', 'check', () => confirm(false), 'Разрешить без показа'),
        )
      const caption = allow ? 'Показать сейчас' : 'Разрешить и показать'
      const send = button(caption, 'monitor', () => confirm(true), caption, 'accent')
      send.disabled = !this.director.session
      buttons.append(send)
      d.append(buttons)
      if (send.disabled) d.append(el('p', 'muted', 'Для показа подключите экран игроков.'))
    } catch (e) {
      d.close()
      throw e
    }
  }
  dispose() {
    this.off()
    this.reset()
  }
}
