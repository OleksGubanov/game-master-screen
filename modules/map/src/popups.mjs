import { computePosition, offset, flip, shift, autoUpdate } from '@floating-ui/dom'
import '@shoelace-style/shoelace/dist/components/menu/menu.js'
import '@shoelace-style/shoelace/dist/components/menu-item/menu-item.js'
import { el, icon, attempt } from './ui.mjs'

function anchor(reference, floating, placement, boundary) {
  let active = true
  const stop = autoUpdate(reference, floating, async () => {
    const result = await computePosition(reference, floating, {
      strategy: 'fixed',
      placement,
      middleware: [offset(7), flip({ boundary, padding: 6 }), shift({ boundary, padding: 6 })],
    })
    if (active) Object.assign(floating.style, { left: result.x + 'px', top: result.y + 'px' })
  })
  return () => {
    active = false
    stop()
  }
}
export function tooltips(root) {
  const tip = el(root, 'div', 'mw-tooltip')
  tip.popover = 'manual'
  tip.id = 'mw-tip-' + crypto.randomUUID()
  tip.setAttribute('role', 'tooltip')
  let timer, target, cleanup
  const hide = () => {
    clearTimeout(timer)
    cleanup?.()
    cleanup = undefined
    if (target) target.removeAttribute('aria-describedby')
    target = undefined
    if (tip.matches(':popover-open')) tip.hidePopover()
  }
  const show = (event) => {
    const next = event.target.closest('[data-tip]')
    if (!next || next.disabled || target === next) return
    hide()
    target = next
    timer = setTimeout(() => {
      if (!next.isConnected || !root.isConnected) return hide()
      tip.replaceChildren()
      el(tip, 'strong', '', next.getAttribute('aria-label'))
      el(tip, 'span', '', next.dataset.tip)
      if (next.dataset.key) el(tip, 'kbd', '', next.dataset.key)
      next.setAttribute('aria-describedby', tip.id)
      tip.showPopover()
      cleanup = anchor(next, tip, next.closest('.mw-rail') ? 'right' : 'bottom', root)
    }, 300)
  }
  const leave = (event) => {
    if (!target?.contains(event.relatedTarget)) hide()
  }
  const events = {
    pointerover: show,
    focusin: show,
    pointerout: leave,
    focusout: leave,
    pointerdown: hide,
    keydown: hide,
  }
  for (const [name, fn] of Object.entries(events)) root.addEventListener(name, fn)
  return () => {
    hide()
    for (const [name, fn] of Object.entries(events)) root.removeEventListener(name, fn)
  }
}
export function contextMenu(d, point, title, commands) {
  d.closeMenu?.()
  const box = el(d.root, 'div', 'mw-context')
  box.popover = 'auto'
  el(box, 'div', 'mw-menu-title', title)
  const menu = el(box, 'sl-menu')
  menu.setAttribute('aria-label', title)
  const callbacks = new Map()
  for (const [label, symbol, fn] of commands) {
    const item = el(menu, 'sl-menu-item', '', label)
    icon(item, symbol, 16).setAttribute('slot', 'prefix')
    callbacks.set(item, fn)
  }
  box.showPopover()
  const stop = anchor(
    { contextElement: d.canvas, getBoundingClientRect: () => new DOMRect(point.x, point.y, 0, 0) },
    box,
    'right-start',
    d.root,
  )
  const close = () => {
    stop()
    box.remove()
    if (d.closeMenu === close) d.closeMenu = undefined
  }
  d.closeMenu = close
  box.addEventListener('toggle', () => {
    if (!box.matches(':popover-open')) close()
  })
  menu.addEventListener('sl-select', (event) => {
    const fn = callbacks.get(event.detail.item)
    close()
    d.canvas.focus({ preventScroll: true })
    if (fn) attempt(fn)
  })
  box.onkeydown = (e) => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.stopPropagation()
      close()
      d.canvas.focus({ preventScroll: true })
    }
  }
  menu.updateComplete.then(() => {
    if (!box.isConnected) return
    const first = menu.firstElementChild
    menu.setCurrentItem(first)
    first.focus({ preventScroll: true })
  })
}
