import { el, div, btn, input, select, form } from './ui.mjs'
import { avatar, imageControl } from './identity.mjs'
import {
  uid,
  roles,
  isResource,
  roleOf,
  single,
  getConfig,
  byKey,
  adjust,
  resource,
  variants,
  validateResource,
  checkRoles,
  add,
  field,
  remove,
  ensure,
} from '../core.mjs'

export function roleControl(p, b, resourceOnly = false, d) {
  const list = Object.entries(roles).filter(([k]) =>
    resourceOnly
      ? ['physical', 'mental', 'mana', 'stamina'].includes(k)
      : ['profile', 'attributes'].includes(k),
  )
  const own = roleOf(b)
  const known = d.store
    .values('templates')
    .flatMap((t) => (t.kind === 'node' ? t.schema.blocks : t.kind === 'block' ? [t.schema] : []))
  for (const other of [...d.model.blocks, ...known]) {
    const id = roleOf(other)
    if (
      !other.roleName ||
      Object.hasOwn(roles, id) ||
      isResource(other) !== resourceOnly ||
      list.some(([k]) => k === id)
    )
      continue
    list.push([id, other.roleName])
  }
  const options = [...list, ['new', 'Новая роль']]
  if (!list.some(([key]) => key === own)) options.unshift([own, b.roleName || b.label])
  const sel = select(p, options, own, update, 'Смысловая роль')
  const name = input(p, '', 'Название новой роли')
  const label = el(p, 'label', 'line', 'Разрешить несколько блоков этой роли')
  const multi = el(label, 'input')
  multi.type = 'checkbox'
  multi.checked = !single(b)
  function update() {
    name.hidden = sel.value !== 'new'
    label.hidden = Object.hasOwn(roles, sel.value)
  }
  update()
  return () => ({
    role: sel.value === 'new' ? uid() : sel.value,
    roleName:
      sel.value === 'new'
        ? name.value.trim() || b.label
        : options.find(([k]) => k === sel.value)?.[1],
    single: Object.hasOwn(roles, sel.value) || !multi.checked,
  })
}
export function configureRole(d, a, b) {
  form(
    a,
    'Роль блока',
    (p) => roleControl(p, b, false, d),
    (get) =>
      d.edit(() => {
        Object.assign(
          d.model.blocks.find((x) => x.id === b.id),
          get(),
        )
        checkRoles(d.model)
      }),
  )
}
function control(p, label, value, type = 'text') {
  const host = el(p, 'label', '', label)
  const x = input(host, value, label)
  x.type = type
  if (type === 'number') x.step = 'any'
  if (type === 'checkbox') x.checked = value
  return x
}
export function resourceForm(d, a, b, create, v) {
  const c = structuredClone(getConfig(b))
  const state = form(
    a,
    create ? 'Новый счётчик' : 'Настроить счётчик',
    (p) => {
      const label = control(p, 'Название блока', b.label)
      const role = roleControl(p, b, true, d)
      const grid = div(p, 'settings-grid')
      const icon = control(grid, 'Значок', c.icon)
      const color = control(grid, 'Цвет', c.color, 'color')
      const image = imageControl(p, c, d.assets)
      const kind = select(p, Object.entries(variants), c.variant, () => {}, 'Вид счётчика')
      const nums = div(p, 'settings-grid')
      const numeric = (name, value) => control(nums, name, value, 'number')
      const min = numeric('Минимум', c.min),
        max = numeric('Максимум', byKey(b, 'max').value),
        initial = numeric('Начальное', c.initial),
        amount = numeric('Величина', c.amount),
        step = numeric('Шаг', c.step)
      const temporary = control(nums, 'Временный запас', !!byKey(b, 'temp'), 'checkbox')
      const reject = select(
        p,
        [
          ['clamp', 'Ограничивать по границам'],
          ['reject', 'Отклонять выход за границы'],
        ],
        c.bound,
        () => {},
        'Границы',
      )
      const reset = select(
        p,
        [
          ['max', 'Сброс до максимума'],
          ['min', 'Сброс до минимума'],
          ['initial', 'Сброс до начального'],
        ],
        c.reset,
        () => {},
        'Цель сброса',
      )
      div(p, 'caption', 'Действия · видимость, значок, подпись, порядок')
      const box = div(p, 'actions-config')
      const actionRows = c.actions.map((act, i) => {
        const row = div(box, 'line')
        row.title = {
          decrease: 'Уменьшение',
          increase: 'Увеличение',
          set: 'Прямой ввод',
          reset: 'Сброс',
        }[act.id]
        const visible = el(row, 'input')
        visible.type = 'checkbox'
        visible.checked = act.visible
        visible.setAttribute('aria-label', row.title)
        const symbol = input(row, act.icon, 'Значок действия')
        symbol.className = 'symbol'
        const text = input(row, act.label, row.title + ' · подпись')
        btn(
          row,
          '↑',
          () => {
            if (row.previousElementSibling) box.insertBefore(row, row.previousElementSibling)
          },
          'small',
          'Выше',
        )
        btn(
          row,
          '↓',
          () => {
            if (row.nextElementSibling) box.insertBefore(row.nextElementSibling, row)
          },
          'small',
          'Ниже',
        )
        return {
          row,
          read: () => ({ ...act, visible: visible.checked, icon: symbol.value, label: text.value }),
        }
      })
      return () => {
        const next = create ? resource(label.value.trim()) : structuredClone(b)
        ensure(label.value.trim(), 'Введите название блока')
        Object.assign(next, role(), { label: label.value.trim() })
        next.resource = {
          ...c,
          icon: icon.value,
          image: image(),
          color: color.value,
          variant: kind.value,
          amount: amount.valueAsNumber,
          step: step.valueAsNumber,
          min: min.valueAsNumber,
          initial: initial.valueAsNumber,
          bound: reject.value,
          reset: reset.value,
          actions: [...box.children].map((row) => actionRows.find((x) => x.row === row).read()),
        }
        byKey(next, 'max').value = max.valueAsNumber
        if (create) byKey(next, 'hp').value = initial.valueAsNumber
        if (temporary.checked && !byKey(next, 'temp'))
          add(next, field('Временные', 'number', 0, 'temp'))
        if (!temporary.checked && byKey(next, 'temp')) {
          ensure(!byKey(next, 'temp').value, 'Сначала обнулите временный запас')
          remove(next, byKey(next, 'temp'))
        }
        validateResource(next)
        return next
      }
    },
    (read) => {
      const next = read()
      d.edit(() => {
        if (create)
          add(
            d.model,
            next,
            d.model.views.find((x) => x.id === v.id),
          )
        else {
          Object.assign(
            d.model.blocks.find((x) => x.id === b.id),
            next,
          )
          checkRoles(d.model)
        }
      })
    },
    create ? 'Добавить' : 'Применить',
  )
  state.panel.classList.add('resource-form')
}
export function renderResource(d, p, b, item, mode) {
  const c = getConfig(b)
  const variant = ['interactive', 'auto'].includes(item.renderer) ? c.variant : item.renderer
  const hp = byKey(b, 'hp').value,
    max = byKey(b, 'max').value,
    temp = byKey(b, 'temp')?.value ?? 0
  const ratio = (hp - c.min) / (max - c.min)
  const line = div(p, 'line health ' + variant)
  line.dataset.health = b.id
  line.style.setProperty('--resource', c.color)
  avatar(line, c, true)
  el(line, 'strong', '', hp + ' / ' + max + (temp ? ' + ' + temp : ''))
  if (variant === 'bar') {
    const bar = el(line, 'progress', 'grow')
    bar.max = max - c.min
    bar.value = hp - c.min
    bar.setAttribute('aria-label', b.label)
  } else if (variant === 'ring') {
    const ring = div(line, 'dial')
    ring.style.setProperty('--arc', ratio * 360 + 'deg')
  } else if (variant === 'icons' || variant === 'segments') {
    const count = Math.min(24, Math.max(1, Math.ceil((max - c.min) / c.step)))
    const track = div(line, 'line track')
    for (let i = 0; i < count; i++)
      el(track, 'span', i < count * ratio ? 'filled' : '', variant === 'icons' ? c.icon : '')
  }
  if (mode === 'read' || (d.preview && d.editing)) return
  d.amounts ??= new Map()
  const key = [d.target, d.view, b.id, item.id].join('/')
  const controls = div(p, 'line resource-controls')
  if (!d.editing && mode === 'inline') {
    controls.hidden = true
    btn(
      line,
      '✎',
      () => {
        controls.hidden = !controls.hidden
        if (!controls.hidden) controls.querySelector('input,button')?.focus()
      },
      'pencil',
      'Управление · ' + b.label,
    )
  }
  const reserve = byKey(b, 'temp')
  if (reserve) {
    btn(
      controls,
      'Запас',
      (_, a) =>
        form(
          a,
          'Временный запас',
          (box) => {
            const value = input(box, reserve.value, 'Временные единицы')
            value.type = 'number'
            value.min = 0
            value.step = reserve.type === 'integer' ? 1 : 'any'
            return value
          },
          (value) => {
            const next = value.valueAsNumber
            ensure(Number.isFinite(next) && next >= 0, 'Укажите запас')
            if (d.editing) d.edit(() => (reserve.value = next))
            else
              d.store.dispatch('field', {
                id: d.target,
                block: b.id,
                field: reserve.id,
                value: next,
                before: reserve.value,
              })
          },
        ),
      'small',
      'Временный запас · ' + b.label,
    )
  }
  const trigger = (act, amount) => {
    if (d.editing) d.edit(() => adjust(b, act.id, amount))
    else d.store.dispatch('resource', { id: d.target, block: b.id, action: act.id, amount })
  }
  const actions = c.actions.filter((a) => a.visible)
  const hasDelta = actions.some((a) => ['increase', 'decrease'].includes(a.id))
  const amount = input(null, d.amounts.get(key) ?? c.amount, 'Величина изменения · ' + b.label)
  amount.type = 'number'
  amount.step = c.step
  amount.min = '0'
  amount.className = 'amount'
  amount.oninput = () => d.amounts.set(key, amount.value)
  const delta = actions.filter((a) => ['decrease', 'increase'].includes(a.id))
  for (const act of actions) {
    if ((delta.length === 1 && act === delta[0]) || act === delta[1]) controls.append(amount)
    const text = [act.icon, act.label].filter(Boolean).join(' ')
    const button = btn(
      controls,
      text,
      (_, anchor) => {
        if (act.id === 'set') {
          form(
            anchor,
            'Задать · ' + b.label,
            (box) => {
              const x = input(box, hp, 'Новое значение')
              x.type = 'number'
              x.step = 'any'
              return x
            },
            (x) => trigger(act, x.valueAsNumber),
          )
        } else trigger(act, amount.valueAsNumber)
      },
      act.id === 'decrease' ? 'wound' : '',
    )
    button.title = act.label + ' · ' + b.label
    if (act.image) avatar(button, act, true)
  }
  if (!hasDelta && !actions.length && !reserve) controls.remove()
}
