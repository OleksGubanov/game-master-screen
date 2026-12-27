export const $ = (s) => document.querySelector(s)
export function el(parent, tag, cls = '', text) {
  const item = document.createElement(tag)
  if (cls) item.className = cls
  if (text != null) item.textContent = text
  parent?.append(item)
  return item
}
export const div = (p, c, t) => el(p, 'div', c, t)
export function btn(p, text, fn, c = '', label) {
  const b = el(p, 'button', c, text)
  b.type = 'button'
  if (label) {
    b.title = label
    b.setAttribute('aria-label', label)
  }
  b.onclick = (e) => {
    e.stopPropagation()
    attempt(() => fn(e, b))
  }
  return b
}
export function input(p, value, placeholder = '', tag = 'input') {
  const x = el(p, tag)
  x.value = value ?? ''
  x.placeholder = placeholder
  x.setAttribute('aria-label', placeholder)
  return x
}
export function select(p, entries, value, fn, label = 'Выбор') {
  const x = el(p, 'select')
  for (const [key, title] of entries) el(x, 'option', '', title).value = key
  x.value = value
  x.setAttribute('aria-label', label)
  x.onchange = () => attempt(() => fn(x.value))
  return x
}
let timer
export function notice(msg) {
  const t = $('#toast')
  clearTimeout(timer)
  t.textContent = msg
  t.hidden = false
  timer = setTimeout(() => (t.hidden = true), 4200)
}
export function attempt(fn) {
  try {
    const result = fn()
    if (result?.catch) result.catch((e) => notice(e.message))
    return result
  } catch (e) {
    notice(e.message)
  }
}
let active
export function close(restore = true) {
  if (!active) return
  const { panel, anchor, cleanup } = active
  active = undefined
  cleanup?.()
  panel.remove()
  if (restore && anchor?.isConnected) anchor.focus({ preventScroll: true })
}
export function popup(anchor, cls = '', point) {
  close(false)
  const panel = div(document.body, 'popup ' + cls)
  panel.role = 'dialog'
  panel.dataset.theme = anchor?.closest('[data-theme]')?.dataset.theme ?? 'inherit'
  const state = (active = { panel, anchor })
  function place() {
    if (!panel.isConnected) return
    const rect = anchor?.getBoundingClientRect()
    const x = point?.clientX ?? rect?.left ?? 24,
      y = point?.clientY ?? rect?.bottom ?? 24
    panel.style.left = Math.max(8, Math.min(innerWidth - panel.offsetWidth - 8, x)) + 'px'
    panel.style.top = Math.max(8, Math.min(innerHeight - panel.offsetHeight - 8, y + 5)) + 'px'
  }
  state.place = place
  queueMicrotask(() => {
    place()
    panel.querySelector('input,button,select,textarea')?.focus({ preventScroll: true })
  })
  panel.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    }
    if (e.key === 'Tab') {
      const items = [...panel.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(
        (i) => i.offsetWidth && !i.disabled,
      )
      if ((e.shiftKey && items[0] === e.target) || (!e.shiftKey && items.at(-1) === e.target)) {
        e.preventDefault()
        items[e.shiftKey ? items.length - 1 : 0]?.focus()
      }
    }
  }
  return state
}
window.addEventListener('resize', () => active?.place())
document.addEventListener(
  'pointerdown',
  (e) => {
    if (active && !active.panel.contains(e.target)) close(false)
  },
  true,
)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') close()
})
export function menu(anchor, items, point) {
  const { panel } = popup(anchor, 'menu', point)
  panel.role = 'menu'
  for (const item of items.filter(Boolean)) {
    const [label, fn, cls] = item
    if (!fn) {
      div(panel, 'eyebrow', label)
      continue
    }
    const b = btn(
      panel,
      label,
      () => {
        close()
        fn(anchor)
      },
      cls,
    )
    b.role = 'menuitem'
  }
  panel.addEventListener('keydown', (e) => {
    const all = [...panel.querySelectorAll('button')]
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      all[(all.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
    }
  })
}
export function form(anchor, title, build, submit, action = 'Применить') {
  const state = popup(anchor, 'form')
  const f = el(state.panel, 'form')
  el(f, 'h3', '', title)
  const values = build(f)
  const bar = div(f, 'line')
  btn(bar, 'Закрыть', () => close())
  el(bar, 'button', 'primary', action).type = 'submit'
  f.onsubmit = (e) => {
    e.preventDefault()
    attempt(() => {
      if (submit(values) !== false && state === active) close()
    })
  }
  return state
}
export function ask(anchor, title, value, fn) {
  form(
    anchor,
    title,
    (f) => input(f, value, title),
    (x) => {
      if (!x.value.trim()) throw Error('Заполните поле')
      return fn(x.value.trim())
    },
  )
}
export function context(item, fn) {
  item.oncontextmenu = (e) => {
    if (e.target.closest('input,textarea,select')) return
    e.preventDefault()
    e.stopPropagation()
    fn(e)
  }
  item.addEventListener('keydown', (e) => {
    if ((e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) && !e.defaultPrevented) {
      e.preventDefault()
      e.stopPropagation()
      fn()
    }
  })
}
export const themes = [
  ['inherit', 'Как у родителя'],
  ['dark', 'Тёмная'],
  ['light', 'Светлая'],
]
export const theme = (item, t) => {
  if (t && t !== 'inherit') item.dataset.theme = t
  else delete item.dataset.theme
}
