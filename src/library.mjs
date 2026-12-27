import { appearance } from './appearance.mjs'
import { nameOf, byKey, identity, ensure } from './model.mjs'
export const normalize = (text) => text.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е')
export function library({ kind, projectId, items, allowed = () => true, describe = (x) => x }) {
  return {
    kind,
    projectId,
    rows: items.filter(allowed).map((x) => {
      const item = describe(x)
      return { ...item, search: normalize([item.name, item.detail, item.aliases].join(' ')) }
    }),
  }
}
export function nodes(store, allowed) {
  return library({
    kind: 'node',
    projectId: store.projectId,
    items: store.values('nodes'),
    allowed,
    describe: (n) => ({
      id: n.id,
      name: nameOf(n),
      category: n.category,
      aliases: byKey(identity(n), 'aliases').value,
      appearance: appearance(n),
      detail: [store.get('categories', n.category).name, byKey(identity(n), 'aliases').value]
        .filter(Boolean)
        .join(' · '),
    }),
  })
}
export function query(source, text = '', category = '') {
  const q = normalize(text)
  return source.rows.filter((x) => (!category || x.category === category) && x.search.includes(q))
}
export function windowRange(count, columns, height, top, viewport) {
  const start = Math.max(0, Math.floor(top / height) - 2) * columns
  return [
    Math.min(start, count),
    Math.min(count, (Math.ceil((top + viewport) / height) + 2) * columns),
  ]
}
export function capture(store, dock) {
  return {
    projectId: store.projectId,
    workspace: 'demo',
    dock: dock.id,
    kind: 'node',
    target: dock.target,
    content: dock.content,
    view: dock.view,
  }
}
export function restore(store, id, ctx, allowed = () => true) {
  ensure(
    ctx?.kind === 'node' &&
      ctx.projectId === store.projectId &&
      ctx.dock === id &&
      ctx.workspace === 'demo',
    'Чужой контекст',
  )
  const n = store.resolve(ctx.target, allowed)
  if (!n) return
  return {
    id,
    target: n.id,
    content: ['viewer', 'editor', 'journal'].includes(ctx.content) ? ctx.content : 'viewer',
    view: n.views.find((v) => v.id === ctx.view)?.id ?? n.views[0].id,
  }
}
