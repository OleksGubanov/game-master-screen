import { directTags, inherited } from './classification.mjs'
import { appearance } from './appearance.mjs'
import { nameOf, byKey, identity, ensure } from './model.mjs'
export const normalize = (text) => text.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е')
export function library({ kind, projectId, items, allowed = () => true, describe = (x) => x }) {
  return {
    kind,
    projectId,
    rows: items.filter(allowed).map((x) => {
      const item = describe(x)
      return {
        ...item,
        search: normalize([item.name, item.detail, item.aliases, item.tagNames].join(' ')),
      }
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
      ...tagIndex(n, store),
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
function tagIndex(n, store) {
  const ids = [...inherited(directTags(n), (id) => store.get('tags', id))]
  return {
    tagIds: ids.map((id) => '@' + id),
    tagNames: ids
      .map((id) => {
        const t = store.get('tags', id)
        return nameOf(t) + ' ' + byKey(identity(t), 'aliases').value
      })
      .join(' '),
  }
}
export function query(source, text = '', category = '') {
  const q = normalize(text)
  return source.rows.filter(
    (x) =>
      (!category || x.category === category || x.tagIds?.includes(category)) &&
      x.search.includes(q),
  )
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
    workspace: dock.workspace ?? 'demo',
    dock: dock.id,
    kind: 'node',
    target: dock.target,
    content: dock.content,
    view: dock.view,
    shared: dock.shared,
    design: !!dock.design,
    preview: !!dock.preview,
    sample: dock.sample,
    positions: [...(dock.scroll ?? [])].slice(-60),
    frameState: [...(dock.frames ?? [])],
    tabState: [...(dock.tabs ?? [])],
    scales: dock.scales,
    viewOrigin: dock.viewOrigin,
    unplaced: !!dock.unplaced,
    structure: !!dock.structure,
    hideOutput: !!dock.hideOutput,
    readOnlyCard: !!dock.readOnlyCard,
    scale: dock.scale,
    pinned: dock.pinned,
    follow: dock.follow,
    followId: dock.followId,
  }
}
export function restore(store, id, ctx, allowed = () => true, workspace = 'demo') {
  ensure(
    ctx?.kind === 'node' &&
      ctx.projectId === store.projectId &&
      ctx.dock === id &&
      ctx.workspace === workspace,
    'Чужой контекст',
  )
  const n = store.resolve(ctx.target, allowed)
  if (!n) return
  return {
    id,
    target: n.id,
    shared: store.get('templates', ctx.shared)?.level === 'node' ? ctx.shared : undefined,
    scale: [0.65, 0.8, 1, 1.25, 1.5, 2].includes(ctx.scale) ? ctx.scale : 1,
    pinned: !!ctx.pinned,
    follow: !!ctx.follow && !ctx.pinned,
    followId: typeof ctx.followId === 'string' && ctx.followId !== id ? ctx.followId : undefined,
    design: ctx.content === 'editor' && !!ctx.design,
    preview: ctx.content === 'editor' && !!ctx.design && !!ctx.preview,
    sample: store.resolve(ctx.sample, allowed)?.id,
    viewOrigin: store.resolve(ctx.viewOrigin, allowed)?.id,
    ...Object.fromEntries(
      ['positions', 'frameState', 'tabState'].map((k) => [
        k,
        Array.isArray(ctx[k]) ? ctx[k].filter(Array.isArray) : [],
      ]),
    ),
    scales: Object.fromEntries(
      Object.entries(ctx.scales ?? {}).filter(([, x]) => Number.isFinite(x) && x >= 0.25 && x <= 3),
    ),
    unplaced: !!ctx.unplaced,
    structure: !!ctx.structure,
    hideOutput: !!ctx.hideOutput,
    readOnlyCard: !!ctx.readOnlyCard,
    content: ['viewer', 'editor', 'journal', 'exporter'].includes(ctx.content)
      ? ctx.content
      : 'viewer',
    view: ctx.view,
  }
}
