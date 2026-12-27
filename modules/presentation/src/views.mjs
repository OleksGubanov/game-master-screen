import {
  createElement,
  Image as Photo,
  Map as MapIcon,
  UserRound,
  FileText,
  Film,
  Monitor,
  MonitorOff,
  Radio,
  Undo2,
  Redo2,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Copy,
  Layers,
  Trash2,
  Plus,
  Settings2,
  Snowflake,
  Pause,
  Play,
  Camera,
  RefreshCw,
  ShieldOff,
  Lock,
  Unlock,
  Upload,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Minus,
  Sun,
  CloudFog,
  Footprints,
  Volume2,
  VolumeX,
  Pencil,
  Check,
  PanelRight,
  ZoomIn,
  ZoomOut,
  Power,
  ScanLine,
  Clapperboard,
  Maximize2,
} from 'lucide'
import { layerOf, composition } from './model.mjs'
const icons = {
  image: Photo,
  map: MapIcon,
  card: UserRound,
  text: FileText,
  video: Film,
  monitor: Monitor,
  offline: MonitorOff,
  radio: Radio,
  undo: Undo2,
  redo: Redo2,
  eye: Eye,
  hidden: EyeOff,
  up: ArrowUp,
  down: ArrowDown,
  copy: Copy,
  layers: Layers,
  trash: Trash2,
  plus: Plus,
  settings: Settings2,
  freeze: Snowflake,
  pause: Pause,
  play: Play,
  snapshot: Camera,
  refresh: RefreshCw,
  revoke: ShieldOff,
  lock: Lock,
  unlock: Unlock,
  upload: Upload,
  x: X,
  left: ChevronLeft,
  right: ChevronRight,
  north: ChevronUp,
  south: ChevronDown,
  minus: Minus,
  light: Sun,
  fog: CloudFog,
  move: Footprints,
  sound: Volume2,
  mute: VolumeX,
  pencil: Pencil,
  check: Check,
  panel: PanelRight,
  in: ZoomIn,
  out: ZoomOut,
  power: Power,
  black: ScanLine,
  film: Clapperboard,
  fit: Maximize2,
}
export const icon = (id, size = 17) =>
  createElement(icons[id], { width: size, height: size, 'stroke-width': 1.8, 'aria-hidden': true })
export function el(tag, cls, ...kids) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  e.append(...kids.filter((n) => n != null))
  return e
}
export function button(title, glyph, run, caption = '', cls = '') {
  const b = el(
    'button',
    cls + (!caption && glyph ? ' icon-btn' : ''),
    glyph ? icon(glyph) : null,
    caption || null,
  )
  b.type = 'button'
  b.title = title
  b.setAttribute('aria-label', title)
  b.onclick = run
  return b
}
export function select(title, entries, selected, fn) {
  const s = el('select')
  s.setAttribute('aria-label', title)
  s.title = title
  for (const [v, text] of entries) s.add(new Option(text, v))
  s.value = selected
  s.onchange = () => fn(s.value)
  return s
}
export function dialog(title) {
  const d = el('dialog', 'pw-modal')
  document.body.append(d)
  d.append(
    el(
      'div',
      'row',
      el('h2', 'grow', title),
      button('Закрыть', 'x', () => d.close()),
    ),
  )
  d.addEventListener('close', () => d.remove())
  d.showModal()
  return d
}
const types = {
  image: 'Изображение',
  card: 'Карточка',
  map: 'Карта',
  video: 'Видео',
  text: 'Сценарий',
  snapshot: 'Снимок',
}
const clamp = (n, a, b) => Math.min(b, Math.max(a, n))
const options = [
  ['fit', 'Вся карта'],
  ['follow', 'За мастером'],
  ['free', 'Своя камера'],
  ['fixed', 'Фиксированный ракурс'],
]
const heading = (name, glyph, ...rest) =>
  el('div', 'pane-title row', icon(glyph, 19), el('h2', 'grow', name), ...rest)
const info = (a, b) => el('span', 'line-name', el('strong', '', a), el('small', '', b))
function rename(api, create) {
  const d = dialog(create ? 'Новая композиция' : 'Название композиции')
  const input = el('input')
  input.maxLength = 70
  input.placeholder = 'Название'
  input.value = create ? 'Новая сцена' : api.draft().name
  input.setAttribute('aria-label', 'Название')
  const submit = () => {
    const text = input.value.trim()
    if (!text) return
    api.apply((s) => {
      if (create) {
        const n = composition(text, s.layers[0].id)
        api.state.scenes.push(n)
        api.state.selected = n.key
      } else s.name = text
    })
    d.close()
  }
  d.append(input, button('Сохранить', 'check', submit, 'Сохранить', 'accent'))
  input.onkeydown = (e) => {
    if (e.key === 'Enter') submit()
  }
  input.select()
}
function cameraPanel(api, l) {
  const p = api.providers
  const row = el('div', 'row wrapping')
  row.append(
    select('Камера карты', options, l.mode, (v) =>
      api.apply(() => {
        l.mode = v
        if (v === 'fixed' || v === 'free') l.camera = { ...p.camera }
      }),
    ),
  )
  const master = l.mode === 'follow'
  if (master || l.mode === 'free') {
    for (const [glyph, label, x, y, k] of [
      ['left', 'Влево', -2, 0, 1],
      ['north', 'Вверх', 0, -2, 1],
      ['south', 'Вниз', 0, 2, 1],
      ['right', 'Вправо', 2, 0, 1],
      ['minus', 'Отдалить', 0, 0, 0.8],
      ['plus', 'Приблизить', 0, 0, 1.25],
    ]) {
      row.append(
        button(label, glyph, () =>
          master
            ? p.master(x, y, k)
            : api.apply(() => {
                l.camera.x += x
                l.camera.y += y
                l.camera.zoom = clamp(l.camera.zoom * k, 0.15, 24)
              }),
        ),
      )
    }
  }
  if (l.mode === 'fixed')
    row.append(
      button(
        'Зафиксировать вид мастера',
        'lock',
        () => api.apply(() => (l.camera = { ...p.camera })),
        'Взять ракурс',
      ),
    )
  return row
}
function sourceTools(api, l, item) {
  const p = api.providers
  const d = dialog(item.name)
  const granted = item.granted
  const allow = button(
    granted ? 'Запретить источник' : 'Разрешить источник',
    granted ? 'lock' : 'unlock',
    () => {
      p.permission(l.id, !granted)
      api.refresh()
      d.close()
    },
    granted ? 'Запретить источник' : 'Разрешить источник',
  )
  d.append(
    el('p', 'muted', types[item.type] + ' · ' + (granted ? 'Доступ разрешён' : 'Доступ закрыт')),
  )
  if (item.type === 'map') {
    d.append(
      el(
        'p',
        '',
        'Изменения учебного мира сразу видны на живой карте. Смена тумана отзывает прежний кадр.',
      ),
    )
    d.append(
      el(
        'div',
        'row wrapping',
        button('Шаг Адель', 'move', p.move, 'Шаг Адель'),
        button('Сменить туман', 'fog', p.fog, 'Туман'),
        button('Сменить свет', 'light', p.light, 'Свет'),
      ),
    )
  }
  if (item.type === 'card') {
    const input = el('textarea')
    input.setAttribute('aria-label', 'Открытое описание')
    input.value = p.fact()
    input.maxLength = 600
    d.append(
      input,
      button(
        'Изменить факт',
        'pencil',
        () => {
          if (input.value.trim()) p.edit(input.value)
          d.close()
        },
        'Изменить факт',
      ),
    )
  }
  if (item.type === 'video') {
    const trial = item.poster.cloneNode()
    trial.className = 'private-trial'
    trial.muted = true
    trial.controls = false
    d.append(
      trial,
      button(
        'Приватная проба со звуком',
        'sound',
        () => {
          trial.muted = false
          trial.play().catch(() => api.notice('Проба недоступна'))
        },
        'Приватная проба со звуком',
      ),
    )
    d.addEventListener('close', () => {
      trial.muted = true
      trial.pause()
    })
  }
  d.append(allow)
}
export function prepView(node, api, areaId) {
  const { providers: p, draft, state, apply, notice } = api
  const { sources } = p
  const context = (state.contexts[areaId] ??= {})
  let ticket = 0,
    disposed = false,
    screen
  node.className = 'pw-prep'
  const picker = el('input')
  picker.type = 'file'
  picker.accept = 'image/png,image/jpeg,image/webp,video/webm,video/mp4'
  picker.hidden = true
  picker.setAttribute('aria-label', 'Файл источника')
  const side = el('aside', 'library'),
    main = el('div', 'editor')
  const shelf = el('div', 'shelf'),
    list = el('div', 'layerlist')
  const top = el('div', 'row scene-tools')
  const view = el('div', 'picture')
  const panels = el('div', 'panels')
  const wrap = el('div', 'work', side, main)
  const undo = button('Отменить подготовку', 'undo', () => api.history())
  const redo = button('Вернуть подготовку', 'redo', () => api.history(true))
  const label = el('span', 'private', icon('lock', 13), 'Только мастер')
  node.append(heading('Подготовка', 'layers', label, undo, redo), wrap, picker)
  side.append(
    el(
      'div',
      'row side-title',
      el('h3', 'grow', 'Источники'),
      button('Добавить файл', 'upload', () => picker.click()),
    ),
    shelf,
  )
  main.append(top, view, panels)
  const index = () => clamp(context.layer || 0, 0, draft().layers.length - 1)
  const current = () => draft().layers[index()]
  async function preview() {
    const key = ++ticket
    screen = null
    const data = structuredClone(draft())
    if (!data.layers.some((l) => l.visible)) {
      view.replaceChildren(el('span', 'muted', 'Все слои скрыты'))
      return
    }
    if (!data.layers.every((l) => !l.visible || sources.allowed(l))) {
      view.replaceChildren(el('span', 'muted', 'Источник закрыт или недоступен'))
      return
    }
    if (!view.childElementCount) view.append(el('span', 'muted', 'Загрузка…'))
    try {
      const frame = await api.preview(data, { width: 1280, height: 720 })
      if (ticket !== key || disposed) return
      screen = frame
      view.replaceChildren(frame)
    } catch {
      if (ticket === key) view.replaceChildren(el('span', 'muted', 'Не удалось построить кадр'))
    }
  }
  function choose(id, add) {
    apply((s) => {
      const fresh = layerOf(id)
      if (add) {
        if (['text', 'card'].includes(sources.items.get(id)?.type)) {
          fresh.scale = 62
          fresh.y = 29
        } else {
          fresh.scale = 38
          fresh.x = 26
          fresh.y = -21
        }
        s.layers.push(fresh)
        context.layer = s.layers.length - 1
      } else s.layers[index()] = fresh
    })
  }
  picker.onchange = async () => {
    try {
      if (!picker.files.length) return
      const id = await p.import(picker.files[0])
      api.refresh()
      notice('Файл в источниках. Выберите его для подготовки.')
    } catch (e) {
      notice(e.message)
    } finally {
      picker.value = ''
    }
  }
  async function snapshot() {
    const l = structuredClone(current())
    if (!screen || !sources.allowed(l)) return
    try {
      const single = { ...l, x: 0, y: 0, scale: 100, visible: true }
      const frame = await api.preview(
        { layers: [single], background: '#000000' },
        { width: 1600, height: 900 },
      )
      await p.snapshot(l, frame)
      api.refresh()
      shelf.scrollTop = shelf.scrollHeight
      notice('Снимок слоя добавлен в источники')
    } catch {
      notice('Не удалось сохранить снимок')
    }
  }
  function field(title, key, min, max) {
    const input = el('input')
    input.type = 'number'
    input.min = min
    input.max = max
    input.value = current()[key]
    input.setAttribute('aria-label', title)
    input.onchange = () => apply(() => (current()[key] = clamp(Number(input.value), min, max)))
    return el('label', 'numeric', title, input)
  }
  function render() {
    undo.disabled = !api.past.length
    redo.disabled = !api.future.length
    const s = draft(),
      l = current(),
      item = sources.items.get(l.id)
    const sc = select(
      'Композиция',
      state.scenes.map((x) => [x.key, x.name]),
      state.selected,
      (v) => {
        state.selected = v
        context.layer = 0
        api.save()
        api.refresh()
      },
    )
    top.replaceChildren(
      sc,
      button('Переименовать', 'pencil', () => rename(api, false)),
      button('Новая композиция', 'plus', () => rename(api, true)),
    )
    const shot = button('Снимок слоя', 'snapshot', snapshot, 'Снимок', 'quiet')
    shot.disabled = !item || item.type === 'snapshot' || !sources.allowed(l) || !l.visible
    top.append(shot)
    const offset = shelf.scrollTop
    shelf.replaceChildren()
    for (const [id, o] of sources.items) {
      const thumb = el('div', 'thumb ' + o.type, icon(o.type, 21))
      if (o.thumb) {
        const image = el('img')
        image.src = o.thumb
        image.alt = ''
        thumb.replaceChildren(image)
      }
      const pick = button('Выбрать · ' + o.name, null, () => choose(id, false), '', 'pick')
      pick.append(thumb, info(o.name, sources.allowed({ id }) ? types[o.type] : 'Закрыто'))
      const add = button('Добавить слой · ' + o.name, 'plus', () => choose(id, true))
      add.disabled = s.layers.length >= 12
      shelf.append(el('div', 'source row' + (id === l.id ? ' selected' : ''), pick, add))
    }
    shelf.scrollTop = offset
    const bg = el('input')
    bg.type = 'color'
    bg.value = s.background
    bg.setAttribute('aria-label', 'Фон')
    bg.onchange = () => apply(() => (s.background = bg.value))
    const title = el(
      'div',
      'row section-line',
      el('h3', 'grow', 'Слои · ' + s.layers.length),
      el('label', 'bg', 'Фон', bg),
    )
    list.replaceChildren()
    for (let i = s.layers.length - 1; i >= 0; i--) {
      const target = s.layers[i],
        entry = sources.items.get(target.id)
      const move = (delta) =>
        apply(() => {
          s.layers.splice(i, 1)
          s.layers.splice(i + delta, 0, target)
          context.layer = i + delta
        })
      const up = button('Выше', 'up', () => move(1)),
        down = button('Ниже', 'down', () => move(-1))
      up.disabled = i === s.layers.length - 1
      down.disabled = i === 0
      const remove = button('Удалить слой', 'trash', () =>
        apply(() => {
          s.layers.splice(i, 1)
          context.layer = Math.max(0, i - 1)
        }),
      )
      remove.disabled = s.layers.length === 1
      const row = el(
        'div',
        'row layer' + (target === l ? ' selected' : ''),
        button(
          target.visible ? 'Скрыть слой' : 'Открыть слой',
          target.visible ? 'eye' : 'hidden',
          () => apply(() => (target.visible = !target.visible)),
        ),
        button(
          'Выбрать слой ' + (i + 1),
          entry?.type,
          () => {
            context.layer = i
            api.save()
            render()
          },
          entry?.name || 'Замените источник',
          'grow layer-title',
        ),
        up,
        down,
        remove,
      )
      list.append(row)
    }
    const settings = button(
      'Настройки источника',
      'settings',
      () => sourceTools(api, l, item),
      'Источник',
    )
    settings.disabled = !item
    const row = el(
      'div',
      'row wrapping coords',
      field('X, %', 'x', -100, 100),
      field('Y, %', 'y', -100, 100),
      field('Размер, %', 'scale', 5, 300),
      settings,
    )
    panels.replaceChildren(title, list, row)
    if (item?.type === 'map') panels.append(cameraPanel(api, l))
    if (item && !sources.allowed(l))
      panels.append(
        button(
          'Открыть настройки доступа',
          'lock',
          () => sourceTools(api, l, item),
          'Проверить доступ',
          'warn',
        ),
      )
    preview()
  }
  return {
    render,
    preview,
    dispose() {
      disposed = true
      ticket++
    },
  }
}
export const statuses = {
  offline: 'Окно не подключено',
  error: 'Связь потеряна',
  hidden: 'Скрыто',
  hiding: 'Затемнение…',
  loading: 'Загрузка…',
  sending: 'Ожидаем кадр',
  frozen: 'Заморожено',
  paused: 'На паузе',
  live: 'В эфире',
  revoked: 'Доступ отозван',
  failed: 'Ошибка источника',
}
export function controlView(node, api, areaId) {
  const { director: d, state, providers: p } = api
  const context = (state.contexts[areaId] ??= {})
  context.zoom ??= 100
  node.className = 'pw-control'
  const badge = el('span', 'badge')
  const monitor = el('div', 'monitor')
  const rev = el('span', 'muted grow')
  const percent = button('Вписать кадр', null, () => zoom(0))
  function zoom(delta) {
    context.zoom = delta ? clamp(context.zoom + delta, 50, 250) : 100
    api.save()
    control()
  }
  const bar = el(
    'div',
    'row monitor-bar',
    rev,
    button('Отдалить контроль', 'out', () => zoom(-25)),
    percent,
    button('Приблизить контроль', 'in', () => zoom(25)),
  )
  const sound = el('input')
  sound.type = 'checkbox'
  const audio = el('label', 'sound', sound, icon('sound'), 'Звук видео · системный выход')
  const show = button('Показать', 'radio', () => publish(), 'Показать', 'accent')
  const update = button('Обновить', 'refresh', () => publish(), 'Обновить', 'accent')
  function publish() {
    if (!d.publish(api.draft(), sound.checked)) api.notice('Проверьте разрешения и видимость слоёв')
    sound.checked = false
  }
  const hide = button('Скрыть', 'hidden', () => d.curtain(), 'Скрыть')
  const freeze = button('Заморозить', 'freeze', () => d.toggleFreeze(), 'Заморозить')
  const pause = button('Пауза видео', 'pause', () => d.togglePause(), 'Пауза видео')
  const revoke = button('Отозвать', 'revoke', api.revoke, 'Отозвать', 'warn')
  const source = el('div', 'active-source')
  const buttons = el('div', 'buttons', show, update, hide, freeze, pause, revoke)
  const area = el('div', 'output-area', monitor, bar, source, buttons, audio)
  node.append(heading('Экран игроков', 'monitor', badge), area)
  let last
  function control() {
    const active = !!d.active
    const video = p.sources.videoActive()
    const waiting = d.busy || (d.pending !== null && d.pending !== undefined)
    const live = d.confirmed
    badge.textContent = statuses[d.status]
    badge.className = 'badge ' + (active ? 'on' : '')
    if (live) {
      if (last !== live) {
        const image = el('img')
        image.alt = 'Подтверждённый кадр'
        image.src = live.image
        monitor.replaceChildren(image)
      }
      monitor.firstChild.style.width = context.zoom + '%'
      monitor.firstChild.style.height = context.zoom + '%'
    } else {
      const text = {
        hidden: 'Чёрный экран',
        offline: 'Подключите окно игроков',
        revoked: 'Чёрный экран',
        error: 'Подключите окно заново',
      }
      monitor.replaceChildren(
        el(
          'div',
          'empty',
          icon(d.status === 'offline' ? 'offline' : 'monitor', 38),
          text[d.status] || statuses[d.status],
        ),
      )
    }
    last = live
    percent.textContent = context.zoom + '%'
    rev.textContent = live
      ? 'Кадр №' +
        live.rev +
        ' · ' +
        d.size.width +
        ' × ' +
        d.size.height +
        (waiting ? ' · отправлен №' + d.rev : '')
      : d.session
        ? 'Подтверждённого кадра нет'
        : 'Нет сигнала'
    source.replaceChildren(
      el('small', 'muted', active ? 'ВЫВОД' : 'К ПОКАЗУ'),
      el('strong', '', (d.active || api.draft()).name),
      el(
        'small',
        'muted',
        (d.active || api.draft()).layers
          .filter((l) => l.visible)
          .map((l) => p.sources.items.get(l.id)?.name)
          .filter((n) => n && n !== (d.active || api.draft()).name)
          .join(' · '),
      ),
    )
    show.hidden = active
    update.hidden = !active
    show.disabled = update.disabled =
      !d.session ||
      d.status === 'hiding' ||
      waiting ||
      !api.draft().layers.some((l) => l.visible) ||
      api.draft().layers.some((l) => l.visible && !p.sources.allowed(l))
    hide.disabled = !active
    freeze.disabled = !live
    freeze.replaceChildren(
      icon(d.frozen ? 'play' : 'freeze'),
      d.frozen ? 'Продолжить' : 'Заморозить',
    )
    freeze.setAttribute('aria-label', (freeze.title = d.frozen ? 'Продолжить' : 'Заморозить'))
    pause.hidden = !video
    pause.disabled = d.frozen
    pause.replaceChildren(
      icon(d.paused ? 'play' : 'pause'),
      d.paused ? 'Пуск видео' : 'Пауза видео',
    )
    pause.setAttribute('aria-label', (pause.title = d.paused ? 'Пуск видео' : 'Пауза видео'))
    revoke.disabled = !active
    audio.hidden = !api
      .draft()
      .layers.some((l) => l.visible && p.sources.items.get(l.id)?.type === 'video')
    if (!d.session || audio.hidden) sound.checked = false
  }
  return { render: control, control }
}
