import { plan, zone } from './spatial.mjs'
import { div, notice } from './ui.mjs'
const labels = { left: 'Слева', right: 'Справа', top: 'Сверху', bottom: 'Снизу', inside: 'В группу' }
export function bindHandle(handle, canvas, view, item, commit) {
  handle.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    e.stopPropagation()
    const id = e.pointerId,
      start = view.root,
      controller = new AbortController()
    const listen = (obj, type, fn) => obj.addEventListener(type, fn, { signal: controller.signal })
    let marker,
      candidate,
      last,
      dragging = false,
      frame,
      latest
    const scroller = canvas.closest('.body')
    function scroll() {
      if (!dragging || !scroller || !latest) return
      const rect = scroller.getBoundingClientRect(),
        y = latest.clientY
      const delta = y < rect.top + 28 ? -10 : y > rect.bottom - 28 ? 10 : 0
      const old = scroller.scrollTop
      if (
        delta &&
        latest.clientX > rect.left &&
        latest.clientX < rect.right &&
        y >= rect.top &&
        y <= rect.bottom
      )
        scroller.scrollTop += delta
      if (old !== scroller.scrollTop) {
        last = null
        update(latest)
      }
      frame = requestAnimationFrame(scroll)
    }
    handle.setPointerCapture(id)
    function update(event) {
      if (event.pointerId !== id) return
      if (!dragging && Math.hypot(event.clientX - e.clientX, event.clientY - e.clientY) < 5) return
      latest = event
      if (!dragging) frame = requestAnimationFrame(scroll)
      dragging = true
      const x = event.clientX,
        y = event.clientY
      const target = document.elementFromPoint(x, y)?.closest('[data-slot]')
      if (!target || target.closest('.canvas') !== canvas) {
        marker?.remove()
        candidate = last = undefined
        return
      }
      const rect = target.getBoundingClientRect(),
        side = zone(rect, x, y),
        key = target.dataset.slot + side
      if (key === last) return
      last = key
      marker?.remove()
      try {
        candidate = plan(start, item.id, target.dataset.slot, side)
      } catch {
        candidate = undefined
      }
      marker = div(
        document.body,
        'drop ' + (candidate ? side : 'invalid'),
        candidate ? labels[side] : 'Недоступно',
      )
      marker.style.setProperty('--half-w', rect.width / 2 + 'px')
      marker.style.setProperty('--half-h', rect.height / 2 + 'px')
      Object.assign(marker.style, {
        left: rect.left + 'px',
        top: rect.top + 'px',
        width: rect.width + 'px',
        height: rect.height + 'px',
      })
    }
    function finish() {
      cancelAnimationFrame(frame)
      controller.abort()
      marker?.remove()
      if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id)
    }
    listen(handle, 'pointermove', update)
    listen(handle, 'pointerup', (event) => {
      if (event.pointerId !== id) return
      update(event)
      finish()
      if (!dragging) return
      handle.onclick = (ev) => {
        ev.stopPropagation()
        ev.preventDefault()
      }
      setTimeout(() => {
        handle.onclick = null
      }, 0)
      if (candidate && view.root === start && canvas.isConnected) commit(candidate)
      else notice('Перемещение отменено')
    })
    listen(handle, 'pointercancel', finish)
    listen(handle, 'lostpointercapture', finish)
    listen(window, 'blur', finish)
    listen(window, 'keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation()
        finish()
      }
    })
  }
}
