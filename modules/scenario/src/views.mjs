import { el, button, glyph, icon } from '../shared/dom.mjs'
import { kinds } from './document.mjs'
export const dragType = 'application/x-gms-reference'
export const pieceType = 'application/x-gms-piece'
export function transfer(event, ref, name) {
  event.dataTransfer.effectAllowed = 'copy'
  event.dataTransfer.setData(dragType, JSON.stringify({ kind: ref.kind, target: ref.target }))
  if (ref.kind === 'node') event.dataTransfer.setData('application/x-nexus-node', ref.target)
  event.dataTransfer.setData('text/plain', name)
}
export function nodeViews(ui) {
  return {
    piece({ node }) {
      const contentDOM = el('div', 'sc-prose')
      const handle = button(
        'Действия с фрагментом',
        'GripVertical',
        () => ui.properties(handle, node.attrs.id),
        '',
        'sc-handle',
      )
      handle.contentEditable = 'false'
      handle.draggable = true
      handle.onmousedown = (e) => e.stopPropagation()
      handle.ondragstart = (e) => {
        e.stopPropagation()
        e.dataTransfer.setData(
          pieceType,
          JSON.stringify({ canvas: ui.context.target, id: node.attrs.id }),
        )
        e.dataTransfer.effectAllowed = 'move'
      }
      const badge = el('div', 'sc-kind')
      badge.contentEditable = 'false'
      const dom = el('section', 'sc-piece', handle, badge, contentDOM)
      dom.oncontextmenu = (e) => {
        if (handle.contains(e.target) || badge.contains(e.target)) {
          e.preventDefault()
          e.stopPropagation()
          ui.properties(handle, node.attrs.id)
        }
      }
      function paint(n) {
        if (n.type !== node.type) return false
        node = n
        const { id, kind, group, shared } = node.attrs
        dom.dataset.piece = id
        dom.dataset.kind = kind
        badge.textContent = [group, kind !== 'text' && kinds[kind], shared && 'Для игроков']
          .filter(Boolean)
          .join('  ·  ')
        badge.hidden = !badge.textContent
        return true
      }
      paint(node)
      return {
        dom,
        contentDOM,
        update: paint,
        stopEvent: (e) => handle.contains(e.target),
        ignoreMutation: (m) => m.type !== 'selection' && !contentDOM.contains(m.target),
      }
    },
    mention({ node, getPos, editor }) {
      const dom = el('span', 'sc-link')
      dom.contentEditable = 'false'
      const open = button('Открыть цель', null, () => ui.open(node.attrs), '', 'sc-jump')
      const more = button('Параметры ссылки', 'ChevronDown', settings, '', 'sc-more')
      const detail = el('span', 'sc-detail')
      dom.append(open, more, detail)
      function settings(e) {
        e?.preventDefault()
        e?.stopPropagation()
        const pos = getPos()
        if (typeof pos !== 'number' || editor.isDestroyed) return
        editor.commands.setNodeSelection(pos)
        ui.linkPanel(dom)
      }
      dom.oncontextmenu = settings
      dom.onmousedown = (e) => e.preventDefault()
      function paint(n) {
        if (n.type !== node.type) return false
        node = n
        const a = node.attrs,
          item = ui.world.resolve(a)
        const name = item ? a.label || item.name : 'Цель недоступна'
        open.replaceChildren(icon(item ? glyph(item) : 'TriangleAlert', 15), name)
        for(const meter of item?.resources ?? []) open.append(el('span','sc-resource',' · '+meter.label+' '+meter.value+'/'+meter.max))
        open.title = item ? 'Открыть · ' + item.name : 'Выберите другую цель в параметрах ссылки'
        open.setAttribute('aria-label', open.title)
        open.disabled = !item
        more.title = 'Параметры ссылки · ' + name
        more.setAttribute('aria-label', more.title)
        dom.dataset.kind = item ? a.kind : 'missing'
        dom.dataset.view = a.view
        dom.draggable = !!item
        dom.ondragstart = (e) => {
          if (item) transfer(e, a, name)
        }
        detail.hidden = !item || a.view !== 'wide'
        detail.replaceChildren()
        if (!detail.hidden) {
          if (item.thumbnail) {
            const img = el('img')
            img.src = item.thumbnail
            img.alt = item.name
            detail.append(img)
          }
          detail.append(item.summary || item.name)
        }
        return true
      }
      paint(node)
      const off = ui.world.subscribe((e) => {
        if (!e.ids.length || e.ids.includes(node.attrs.target)) paint(node)
      })
      return {
        dom,
        update: paint,
        destroy: off,
        stopEvent: () => true,
        ignoreMutation: () => true,
        selectNode: () => dom.classList.add('selected'),
        deselectNode: () => dom.classList.remove('selected'),
      }
    },
  }
}
