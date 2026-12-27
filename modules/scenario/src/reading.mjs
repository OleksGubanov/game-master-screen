// A pixel alone drifts on line wrapping. Store an offset into the top visible
// section and a vertical displacement, with scrollTop as a fallback.
import { position } from './document.mjs'

export function trackReading(scroll, editor, page, changed) {
  const view = editor.view
  let width,
    restoring = true,
    frame
  function capture() {
    if (restoring || !scroll.clientHeight || editor.isDestroyed) return
    page.scroll = Math.max(0, scroll.scrollTop)
    delete page.bookmark
    const box = scroll.getBoundingClientRect(),
      paper = view.dom.getBoundingClientRect()
    const y = box.top + 10
    if (paper.top <= y && page.scroll > 0) {
      const hit = view.posAtCoords({ left: paper.left + 6, top: y })
      if (hit) {
        const point = view.state.doc.resolve(hit.pos)
        if (point.depth > 1) {
          const line = view.coordsAtPos(point.pos)
          page.bookmark = {
            id: point.node(1).attrs.id,
            offset: point.pos - point.start(1),
            y: line.top - box.top,
          }
        }
      }
    }
    changed()
  }
  function restore() {
    if (!scroll.clientHeight || editor.isDestroyed) return
    const anchor = page.bookmark
    let top = page.scroll
    if (anchor) {
      const doc = view.state.doc
      const row = doc.content.content.find((n) => n.attrs.id === anchor.id)
      if (row) {
        const at = position(doc, anchor.id) + 1 + Math.min(row.content.size, anchor.offset)
        const line = view.coordsAtPos(at)
        top = scroll.scrollTop + line.top - scroll.getBoundingClientRect().top - anchor.y
      }
    }
    scroll.scrollTop = top
    restoring = false
  }
  const observer = new ResizeObserver(() => {
    if (!scroll.clientWidth || scroll.clientWidth === width) return
    width = scroll.clientWidth
    restore()
  })
  observer.observe(scroll)
  scroll.addEventListener('scroll', capture)
  frame = requestAnimationFrame(restore)
  return {
    restore,
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      scroll.removeEventListener('scroll', capture)
      if (scroll.clientHeight) capture()
    },
  }
}
