import { validId, ensure } from '../../../.deps/cards/core.mjs'
import { checkDocument } from './document.mjs'

export const initialContext = (target = 'unavailable') => ({ target, mode: 'write', pages: {} })
export function currentPage(context) {
  const page = (context.pages[context.target] ??= {})
  return (page[context.mode] ??= { scroll: 0, zoom: 100, tool: 'outline', draft: '', query: '' })
}

export function validateContexts(contexts) {
  const entries = (obj, keys) => {
    ensure(obj && typeof obj === 'object' && !Array.isArray(obj), 'Контекст повреждён')
    ensure(
      Object.keys(obj).every((k) => (keys ? keys.includes(k) : validId(k))),
      'Неизвестный ключ контекста',
    )
    return Object.entries(obj)
  }
  for (const [, context] of entries(contexts)) {
    entries(context, ['target', 'mode', 'pages'])
    ensure(validId(context.target) && ['write', 'read'].includes(context.mode))
    for (const [, modes] of entries(context.pages)) {
      for (const [, page] of entries(modes, ['write', 'read'])) {
        entries(page, [
          'scroll',
          'selection',
          'zoom',
          'tool',
          'draft',
          'query',
          'recovery',
          'form',
          'hidden',
          'bookmark',
        ])
        ensure(
          Number.isFinite(page.scroll) &&
            page.scroll >= 0 &&
            Number.isInteger(page.zoom) &&
            page.zoom >= 70 &&
            page.zoom <= 180,
        )
        ensure(
          ['outline', 'library', 'draft'].includes(page.tool) &&
            typeof page.draft === 'string' &&
            typeof page.query === 'string',
        )
        ensure(page.hidden === undefined || typeof page.hidden === 'boolean')
        if (page.bookmark !== undefined) {
          const b = page.bookmark
          entries(b, ['id', 'offset', 'y'])
          ensure(
            validId(b.id) &&
              Number.isSafeInteger(b.offset) &&
              b.offset >= 0 &&
              Number.isFinite(b.y),
          )
        }
        if (page.selection !== undefined) {
          const s = page.selection
          entries(s, ['type', 'anchor', 'head'])
          ensure(['text', 'node', 'all', 'gapcursor'].includes(s.type))
          for (const p of [s.anchor, s.head])
            if (p !== undefined) ensure(Number.isSafeInteger(p) && p >= 0)
        }
        if (page.form !== undefined)
          for (const [, v] of entries(page.form)) ensure(typeof v === 'string')
        if (page.recovery !== undefined) checkDocument(page.recovery)
      }
    }
  }
  return contexts
}
