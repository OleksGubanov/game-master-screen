import { el, icon, button, select, row } from './ui.mjs'
import { object, nameOf, isResource, byKey, adjustResource } from './world.mjs'
import { panels } from './panels.mjs'

export const tools = {
  select: [
    'Выбор',
    'MousePointer2',
    'V',
    'Выберите объект или потяните его. Shift добавляет к группе.',
  ],
  hand: [
    'Двигать',
    'Hand',
    'H',
    'Перетащите полотно. Средняя кнопка двигает карту из любого режима.',
  ],
  point: [
    'Указать игрокам',
    'Crosshair',
    'P',
    'Щёлкните по открытой части карты. Метка исчезнет через 3 секунды.',
  ],
  measure: [
    'Измерить',
    'Ruler',
    'M',
    'Протяните отрезок между двумя точками, чтобы измерить расстояние в метрах.',
  ],
  new: [
    'Добавить объект',
    'MapPin',
    'N',
    'Щёлкните по карте, чтобы создать узел и разместить его токен.',
  ],
  brush: ['Перо', 'PenLine', 'B', 'Ведите по карте. Толщина пера задаётся в метрах.'],
  line: ['Линия', 'Slash', 'L', 'Протяните от начальной точки до конечной.'],
  rect: ['Рамка', 'Square', 'R', 'Потяните от угла до противоположного угла рамки.'],
  ellipse: ['Эллипс', 'Circle', 'O', 'Растяните овал на карте.'],
  text: ['Текст', 'Type', 'T', 'Щёлкните там, где нужна заметка.'],
  reveal: ['Раскрыть', 'Eye', 'F', 'Ведите кистью, чтобы открыть игрокам участок карты.'],
  cover: ['Скрыть', 'EyeOff', '', 'Закрасьте кистью участок, который нужно скрыть от игроков.'],
  los: ['Наблюдатель', 'Crosshair', '', 'Щёлкните, чтобы задать точку обзора с учётом рельефа.'],
  height: ['Рельеф', 'Mountain', 'E', 'Нарисуйте высоту. Примените черновик после проверки.'],
  lamp: [
    'Источник света',
    'Sun',
    'I',
    'Щелчок добавляет источник. Тяните за центр или за маркер радиуса.',
  ],
  gate: ['Переход', 'DoorOpen', '', 'Укажите вход в выбранную карту назначения.'],
  place: ['Разместить', 'MapPin', '', 'Щёлкните в месте размещения выбранного объекта.'],
}
const groups = {
  objects: ['select', 'hand', 'measure', 'point', 'new', 'place'],
  draw: ['brush', 'line', 'rect', 'ellipse', 'text'],
  fog: ['reveal', 'cover', 'los'],
  terrain: ['height'],
  light: ['lamp'],
  travel: ['gate'],
}
const family = (key) => Object.keys(groups).find((group) => groups[group].includes(key))
export function activate(d, key) {
  d.v.section = family(key)
  d.show = false
  d.overlay = key === 'height'
  d.tool(key)
  d.canvas.focus({ preventScroll: true })
}
function control(p, title, symbol, label, detail, fn, active, key) {
  const b = button(p, title, symbol, fn, label, active ? 'on' : '')
  b.removeAttribute('title')
  b.dataset.tip = detail
  if (key) {
    b.dataset.key = key
    b.setAttribute('aria-keyshortcuts', key)
  }
  if (active !== undefined) b.setAttribute('aria-pressed', String(active))
  return b
}
function toolButton(d, p, key, label, title, group = false) {
  const [name, symbol, shortcut, detail] = tools[key]
  const active = group ? family(d.v.tool) === family(key) : d.v.tool === key
  return control(p, title || name, symbol, label, detail, () => activate(d, key), active, shortcut)
}
const panelsHelp = {
  objects: 'Список объектов, ресурсы и размещение на карте.',
  style: 'Измените внешний вид и видимые поля выбранного токена.',
  travel: 'Соберите партию и настройте переходы между картами.',
  maps: 'Выберите проекцию сетки, задайте шаг и включите привязку.',
  layers: 'Меняйте порядок слоёв, видимость и доступ игроков.',
  output: 'Настройте ракурс и проверьте кадр перед показом игрокам.',
}
function panelButton(d, p, key, label) {
  const [title, symbol] = panels[key]
  return control(
    p,
    title,
    symbol,
    label,
    panelsHelp[key],
    () => d.section(key),
    d.show && d.v.section === key,
  )
}
export function workspaceTools(d) {
  const { top, rail, v } = d
  const scene = row(top, 'mw-scene')
  icon(scene, 'Map', 19)
  const sel = select(
    scene,
    'Карта',
    v.map,
    Object.values(d.w.maps).map((m) => [m.id, m.title]),
    (id) => {
      if (!d.switch(id)) d.refresh()
    },
  )
  sel.parentElement.classList.add('mw-map-select')
  panelButton(d, top, 'maps', 'Сетка')
  const library = row(top, 'mw-library')
  panelButton(d, library, 'objects', 'Объекты')
  panelButton(d, library, 'layers', 'Слои')
  panelButton(d, library, 'output', 'Показ')
  control(
    top,
    'Панель инструментов',
    d.show ? 'PanelRightClose' : 'PanelRightOpen',
    '',
    'Откройте или сверните свойства текущего инструмента.',
    () => {
      d.show = !d.show
      d.refresh()
    },
    d.show,
  )
  for (const [key, label] of [
    ['select', 'Выбор'],
    ['hand', 'Рука'],
    ['measure', 'Мера'],
    ['point', 'Метка'],
  ])
    toolButton(d, rail, key, label)
  el(rail, 'i', 'mw-rule')
  toolButton(d, rail, 'new', 'Объект')
  toolButton(d, rail, 'brush', 'Рисунок', 'Рисование', true)
  toolButton(d, rail, 'reveal', 'Туман', 'Туман и обзор', true)
  toolButton(d, rail, 'height', 'Рельеф', 'Высоты')
  toolButton(d, rail, 'lamp', 'Свет', 'Освещение')
  el(rail, 'i', 'mw-rule')
  panelButton(d, rail, 'travel', 'Партии')
  panelButton(d, rail, 'style', 'Токены')
}
function diameter(d, p, key, label, min, max, factor) {
  const wrap = el(p, 'label', 'mw-inline-range')
  el(wrap, 'span', '', label)
  const f = el(wrap, 'input'),
    out = el(wrap, 'output')
  f.type = 'range'
  f.min = min
  f.max = Math.max(max, d.v[key] * factor)
  f.step = min
  f.value = d.v[key] * factor
  f.setAttribute('aria-label', label)
  const show = () => {
    out.textContent = Number((d.v[key] * factor).toFixed(2)) + ' м'
  }
  show()
  d.syncDiameter = () => {
    f.max = Math.max(max, d.v[key] * factor)
    f.value = d.v[key] * factor
    show()
  }
  f.oninput = () => {
    d.v[key] = f.valueAsNumber / factor
    show()
    d.requestDraw()
  }
  f.onchange = () => d.save()
}
export function options(d) {
  const p = d.options,
    v = d.v,
    key = v.tool,
    group = family(key)
  p.replaceChildren()
  d.syncDiameter = null
  const badge = row(p, 'mw-tool-name')
  icon(badge, tools[key][1], 16)
  el(badge, 'strong', '', tools[key][0])
  if (group === 'draw' || group === 'fog') {
    const strip = row(p, 'mw-strip')
    for (const k of groups[group]) toolButton(d, strip, k, '')
  }
  if (group === 'draw') {
    const ink = el(p, 'input', 'mw-swatch')
    ink.type = 'color'
    ink.value = v.ink
    ink.setAttribute('aria-label', 'Цвет пера')
    ink.oninput = () => {
      v.ink = ink.value
    }
    ink.onchange = () => d.save()
    const layer = d.map.layers.find((l) => l.id === v.layer)
    control(
      p,
      'Активный слой',
      'Layers3',
      layer.title,
      'Выберите слой, измените порядок или видимость.',
      () => d.section('layers'),
    )
    if (key === 'brush') diameter(d, p, 'inkDiameter', 'Диаметр пера', 0.05, 8, 1)
  }
  if (['reveal', 'cover', 'height'].includes(key))
    diameter(d, p, 'brush', 'Диаметр кисти', 0.1, 20, 2)
  if (key === 'height') {
    const val = el(p, 'label', 'mw-height-field')
    el(val, 'span', '', 'Высота, м')
    const field = el(val, 'input')
    field.type = 'number'
    field.min = -10000
    field.max = 10000
    field.step = 'any'
    field.value = v.height
    field.onchange = () => {
      if (field.checkValidity() && Number.isFinite(field.valueAsNumber)) {
        v.height = field.valueAsNumber
        d.save()
      } else field.value = v.height
    }
  }
  if (key === 'select' && v.selection.length) {
    const id = v.selection[0]
    el(
      p,
      'strong',
      'mw-picked',
      v.selection.length === 1 ? nameOf(object(d.s, id)) : 'Выбрано · ' + v.selection.length,
    )
    const visible = v.selection.every((i) => d.map.tokens[i].public && !object(d.s, i).secret)
    control(
      p,
      visible ? 'Скрыть выбор' : 'Показать выбор',
      visible ? 'Eye' : 'EyeOff',
      '',
      visible
        ? 'Закрыть выбранные токены от игроков.'
        : 'Открыть игрокам выбранные токены вне тумана.',
      () => d.visibility(v.selection, !visible),
      visible,
    )
    control(p, 'Карточка выбора', 'BookOpen', '', 'Откройте карточку выбранного объекта.', () =>
      d.host.card(id),
    )
    const r = v.selection.length === 1 && object(d.s, id).blocks.find(isResource)
    if (r) {
      const delta = (k) => adjustResource(d.s, id, r.id, k)
      control(p, 'Минус один · ' + r.label, 'Minus', '', 'Уменьшить на единицу', () => delta(-1))
      el(p, 'strong', '', String(byKey(r, 'hp').value)).title = r.label
      control(p, 'Плюс один · ' + r.label, 'Plus', '', 'Увеличить на единицу', () => delta(1))
    }
    control(p, 'Оформление выбора', 'Settings2', '', panelsHelp.style, () => d.section('style'))
  } else if (key === 'lamp') {
    const light = v.draft?.light || d.zone.light
    const lamp = light.lamps.find((l) => l.id === d.selectedLamp)
    if (lamp) {
      control(
        p,
        lamp.enabled === false ? 'Включить источник' : 'Выключить источник',
        'Sun',
        lamp.enabled === false ? 'Включить' : 'Выключить',
        'Изменить состояние выбранного света',
        () =>
          d.editLamp((q) => {
            q.light.lamps.find((l) => l.id === lamp.id).enabled = lamp.enabled === false
            if (lamp.enabled === false) q.light.enabled = true
          }),
        lamp.enabled !== false,
      )
      const tint = el(p, 'input', 'mw-swatch')
      tint.type = 'color'
      tint.value = lamp.color
      tint.setAttribute('aria-label', 'Быстрый цвет света')
      tint.onchange = () =>
        d.editLamp((q) => (q.light.lamps.find((l) => l.id === lamp.id).color = tint.value))
      control(p, 'Удалить выбранный свет', 'Trash2', '', 'Удалить источник', () =>
        d.editLamp((q) => {
          q.light.lamps = q.light.lamps.filter((l) => l.id !== lamp.id)
        }),
      )
    } else el(p, 'span', 'mw-guidance', tools[key][3])
  } else if (group === 'objects' || key === 'gate') el(p, 'span', 'mw-guidance', tools[key][3])
  if (v.draft) {
    el(p, 'span', 'mw-draft-note', 'Черновик')
    control(
      p,
      'Применить',
      'Check',
      'Применить',
      'Сохраните изменения света и рельефа одним действием.',
      () => d.commit(),
    )
    control(p, 'Отменить черновик', 'X', '', 'Сбросьте изменения этого дока.', () => d.discard())
  }
  if (['draw', 'fog', 'terrain', 'light'].includes(group))
    control(
      p,
      'Свойства инструмента',
      'Settings2',
      'Свойства',
      'Откройте дополнительные параметры.',
      () => {
        d.show = !(d.show && v.section === group)
        v.section = group
        d.refresh()
      },
      d.show && v.section === group,
    )
}
