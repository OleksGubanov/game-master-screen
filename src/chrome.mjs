import { avatar, appearance } from './identity.mjs'
import { btn, div, el, menu, select, context, input, notice } from './ui.mjs'
import { nameOf } from '../core.mjs'
import { viewLibrary, assignView, consumers } from './catalog.mjs'
import { guardInline } from './interaction.mjs'

export const modes = [
  [
    'Данные + визуализация',
    [
      ['viewer', 'Карточка'],
      ['exporter', 'Экспортёр'],
    ],
  ],
  [
    'Данные',
    [
      ['editor', 'Редактор данных'],
      ['journal', 'Журнал изменений'],
    ],
  ],
  ['Визуализация', [['design', 'Конструктор']]],
]
export function zoom(parent, target, value, save, { fit, modifier = 'ctrlKey' } = {}) {
  const wrap = div(parent, 'zoom')
  const toggle = btn(
    wrap,
    '',
    () => {
      panel.hidden = !panel.hidden
      if (!panel.hidden) slider.focus({ preventScroll: true })
    },
    'percent',
    'Масштаб',
  )
  const panel = div(wrap, 'zoom-panel')
  wrap.addEventListener('pointerdown', (e) => e.stopPropagation())
  panel.hidden = true
  function set(next) {
    value = Math.max(0.25, Math.min(3, Math.round(next * 100) / 100))
    slider.value = Math.round(value * 100)
    toggle.textContent = slider.value + '%'
    target.style.zoom = value
    save(value)
  }
  btn(panel, '−', () => set(value - 0.1), '', 'Уменьшить')
  const slider = input(panel, '', 'Масштаб содержимого')
  slider.type = 'range'
  slider.min = 25
  slider.max = 300
  slider.oninput = () => set(+slider.value / 100)
  btn(panel, '+', () => set(value + 0.1), '', 'Увеличить')
  btn(panel, '100%', () => set(1), '', 'Сброс масштаба')
  if (fit) btn(panel, '⛶', () => set(fit(value)), '', 'Вписать')
  wrap.onfocusout = (e) => {
    if (!wrap.contains(e.relatedTarget)) panel.hidden = true
  }
  wrap.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      panel.hidden = true
      toggle.focus()
    }
  }
  target.onwheel = (e) => {
    if (e[modifier] && !e.target.closest('input,textarea,select,[contenteditable]')) {
      e.preventDefault()
      set(value - Math.sign(e.deltaY) * 0.1)
    }
  }
  set(value)
}
export function accepts(element, type, open) {
  element.ondragover = (e) => {
    if (e.dataTransfer.types.includes(type)) {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    }
  }
  element.ondrop = (e) => {
    const id = e.dataTransfer.getData(type)
    if (id) {
      e.preventDefault()
      e.stopPropagation()
      try {
        open(id)
      } catch (err) {
        notice(err.message)
      }
    }
  }
}
export function header(d, n, owner, v) {
  const head = d.header
  const mode = select(head, [], d.mode, (key) => d.setMode(key), 'Инструмент')
  mode.className = 'mode'
  for (const [title, items] of modes) {
    const group = el(mode, 'optgroup')
    group.label = title
    for (const [id, label] of items) el(group, 'option', '', label).value = id
  }
  mode.value = d.mode
  mode.title = mode.selectedOptions[0].text
  const pair = div(head, 'context-pair')
  const actions = (d.actions = div(head, 'context-actions'))
  const writable = !d.player && !d.store.readOnly
  mode.disabled = !writable
  if (!d.design) {
    const source = btn(pair, '', (_, a) => d.pick(a), 'source target', 'Выбрать узел')
    const name = n ? nameOf(n) : 'Выберите объект'
    source.title = 'Источник · ' + name
    el(source, 'small', '', 'Источник')
    if (n && appearance(n)?.image) avatar(source, appearance(n), true)
    el(source, 'strong', '', name)
    accepts(source, 'application/x-nexus-node', (id) => d.open(id))
    const options = (a) =>
      menu(a, [
        writable && ['Создать узел', () => d.create(a)],
        [
          d.pinned ? 'Открепить объект' : 'Закрепить объект',
          () => {
            d.pinned = !d.pinned
            d.follow = false
            d.render()
          },
        ],
        d.other && [
          d.follow ? 'Не следовать за выбором' : 'Следовать за другой панелью',
          () => {
            d.follow = !d.follow
            d.pinned = false
            if (d.follow) d.open(d.other.target)
            else d.render()
          },
        ],
        d.app.fullscreen && ['Во весь экран', () => d.app.fullscreen(d)],
      ])
    context(source, () => options(source))
    if (d.follow || d.pinned) source.dataset.link = d.follow ? '↝' : '●'
    if (!d.editing) btn(actions, '⌄', (_, a) => options(a), 'bare', 'Источник и закрепление')
  }
  if (!n) return
  if (['viewer', 'exporter', 'design'].includes(d.mode)) {
    if (!d.design) pair.classList.add('dual')
    const right = div(pair, 'view-choice')
    const choose = (t) => {
      if (
        !t ||
        t.kind !== 'visualization' ||
        (owner.blocks ? t.level !== 'node' : t.level !== 'block' || t.role !== owner.defId)
      )
        throw Error('Несовместимый вид')
      assignView(d, owner, t)
    }
    if (owner.blocks)
      accepts(right, 'application/x-gms-view', (id) => choose(d.store.get('templates', id)))
    const list = owner.views.map((x) => [x.id, x.name])
    if (v && !list.some(([id]) => id === v.id))
      list.unshift([v.id, v.shared ? v.name : v.name + ' · локальный вид другого объекта'])
    if (!v) list.unshift(['', 'Выберите вид'])
    el(right, 'small', '', 'Вид')
    const picker = select(
      right,
      list,
      v?.id ?? '',
      (id) => {
        if (id && guardInline(d)) d.chooseView(owner, id)
        d.render()
      },
      'Представление',
    )
    picker.title = v?.name ?? 'Выберите вид'
    const library = btn(
      right,
      '',
      (_, a) => viewLibrary(d, a, owner, choose),
      'library-icon',
      'Библиотека видов',
    )
    if (v?.shared)
      context(library, () =>
        menu(library, [[v.name], ...consumers(d, v.shared).map((user) => [user])]),
      )
  }
}
