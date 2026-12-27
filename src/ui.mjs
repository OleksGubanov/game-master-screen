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
  const t = $('#toast') ?? el(document.body, 'div')
  t.id = 'toast'
  t.role = 'status'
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
const surfaces = new WeakMap()
export function embedded(anchor, cls) {
  close(false)
  const root =
    anchor?.closest('.dock') ??
    document.querySelector('.dock:focus-within') ??
    document.querySelector('.dock')
  const previous = surfaces.get(root)
  const body = root.querySelector(':scope>.body')
  const viewport = previous?.panel ?? body
  const y = viewport?.scrollTop
  const x = viewport?.scrollLeft
  const panel = div(root, 'embedded ' + cls)
  panel.role = 'region'
  const state = {
    panel,
    anchor,
    root,
    previous,
    place() {},
    close() {
      if (surfaces.get(root) !== state) return
      state.cleanup?.()
      panel.remove()
      surfaces.set(root, previous)
      if (previous) previous.panel.hidden = false
      viewport?.scrollTo(x, y)
      if (anchor?.isConnected && anchor.offsetWidth) anchor.focus({ preventScroll: true })
      else if (!previous) root.querySelector('.mode')?.focus({ preventScroll: true })
    },
  }
  if (previous) previous.panel.hidden = true
  surfaces.set(root, state)
  panel.onkeydown = (e) => {
    if (active) return
    if (e.key === 'Escape' && !state.permanent) {
      e.preventDefault()
      e.stopPropagation()
      if (!panel.dataset.unsaved || confirm('Отменить несохранённые изменения формы?'))
        state.close()
    }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
      e.preventDefault()
      e.stopPropagation()
      panel.querySelector('form')?.requestSubmit()
    }
  }
  queueMicrotask(
    () =>
      !state.permanent &&
      panel.querySelector('input,button,select')?.focus({ preventScroll: true }),
  )
  return state
}
export function dismiss(anchor) {
  const root = anchor.closest('.dock')
  surfaces.get(root)?.close()
}
export function close(restore = true) {
  if (!active) return
  const { panel, anchor, cleanup, observer } = active
  observer?.disconnect()
  active = undefined
  cleanup?.()
  panel.remove()
  if (restore && anchor?.isConnected) anchor.focus({ preventScroll: true })
}
export function popup(anchor, cls = '', point) {
  close(false)
  const panel = div(document.fullscreenElement ?? document.body, 'popup ' + cls)
  panel.role = 'dialog'
  panel.dataset.theme = anchor?.closest('[data-theme]')?.dataset.theme ?? 'inherit'
  const state = (active = { panel, anchor })
  const dock = anchor?.closest('.dock')
  function place() {
    if (!panel.isConnected) return
    if (dock && !dock.isConnected) {
      if (active === state) close(false)
      return
    }
    const rect = anchor?.getBoundingClientRect()
    const bounds = dock?.getBoundingClientRect()
    const left = Math.max(0, bounds?.left ?? 0),
      top = Math.max(0, bounds?.top ?? 0)
    const right = Math.min(innerWidth, bounds?.right ?? innerWidth),
      bottom = Math.min(innerHeight, bounds?.bottom ?? innerHeight)
    panel.style.maxWidth = Math.max(150, right - left - 10) + 'px'
    panel.style.maxHeight = Math.max(100, bottom - top - 10) + 'px'
    const x = point?.clientX ?? rect?.left ?? 24,
      y = point?.clientY ?? rect?.bottom ?? 24
    panel.style.left = Math.max(left + 5, Math.min(right - panel.offsetWidth - 5, x)) + 'px'
    panel.style.top = Math.max(top + 5, Math.min(bottom - panel.offsetHeight - 5, y + 5)) + 'px'
  }
  state.place = place
  if (dock) {
    state.observer = new ResizeObserver(place)
    state.observer.observe(dock)
  }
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
      const items = [
        ...panel.querySelectorAll('button,input,select,textarea,[tabindex="0"]'),
      ].filter((i) => i.offsetWidth && !i.disabled)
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
    for (const pane of document.querySelectorAll('.dock .zoom-panel:not([hidden])'))
      if (!pane.parentElement.contains(e.target)) pane.hidden = true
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
  if (items.filter((item) => item?.[1]).length > 6) {
    const filter = input(panel, '', 'Найти команду')
    filter.type = 'search'
    filter.oninput = () => {
      for (const row of panel.querySelectorAll('button,.eyebrow'))
        row.hidden =
          !!filter.value && !row.textContent.toLowerCase().includes(filter.value.toLowerCase())
    }
    filter.onkeydown = (e) => {
      if (e.key === 'Enter') panel.querySelector('button:not([hidden])')?.click()
    }
  }
  for (const item of items.filter(Boolean)) {
    const [label, fn, cls] = item
    if (!fn) {
      el(panel, 'div', 'eyebrow', label).role = 'presentation'
      continue
    }
    const b = btn(
      panel,
      label,
      () => {
        close()
        return fn(anchor)
      },
      cls,
    )
    b.role = 'menuitem'
  }
  panel.addEventListener('keydown', (e) => {
    const all = [...panel.querySelectorAll('button:not([hidden])')]
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      all[
        (all.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length
      ]?.focus()
    }
  })
}
export function form(anchor, title, build, submit, action = 'Применить', brief = false) {
  const state = brief ? popup(anchor, 'form') : embedded(anchor, 'form')
  const finish = () => (brief ? close() : state.close())
  state.panel.setAttribute('aria-label', title)
  const f = el(state.panel, 'form')
  el(f, 'h3', '', title)
  const values = build(f)
  const bar = div(f, 'line')
  f.oninput = () => (state.panel.dataset.unsaved = 'true')
  btn(bar, 'Закрыть', () => {
    if (!state.panel.dataset.unsaved || confirm('Отменить изменения формы?')) finish()
  })
  el(bar, 'button', 'primary', action).type = 'submit'
  f.onsubmit = (e) => {
    e.preventDefault()
    attempt(() => {
      if (submit(values) !== false && (!brief || state === active)) {
        delete state.panel.dataset.unsaved
        finish()
      }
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
    'Применить',
    true,
  )
}
export function context(item, fn) {
  // A long press also exposes secondary commands on touch-only hosts.
  let hold
  const cancel = () => clearTimeout(hold)
  item.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || e.target.closest('input,textarea,select')) return
    e.stopPropagation()
    hold = setTimeout(() => fn(e), 550)
  })
  for (const type of ['pointerup', 'pointercancel', 'pointermove', 'pointerleave'])
    item.addEventListener(type, cancel)
  item.oncontextmenu = (e) => {
    cancel()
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
