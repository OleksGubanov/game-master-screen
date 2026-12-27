/**
 * @typedef {{projectId:string,workspace:string,dock:string,kind:'node',
 * target:string,content:'editor'|'viewer'|'journal'|'exporter',view?:string}} DockContext
 * @typedef {{store:import('./store.mjs').Store,id:string,target:string,
 * content:string,view?:string,allowed:(node:object)=>boolean,
 * open:(id:string,view:string|undefined,content:string)=>void,
 * draft?:import('./draft.mjs').Draft}} LogicalDock
 */
import { capture, restore } from './library.mjs'
import { ensure } from './model.mjs'

/** The host holds each dock. Context envelopes never contain drafts or node values.
 * @param {LogicalDock} dock */
export function contextAdapter(dock) {
  return {
    accepts: ['node'],
    capture: () => capture(dock.store, dock),
    deactivate: () => ({
      policy: 'preserve',
      dirty: !!(dock.hasDraft || dock.draft?.dirty || dock.inline?.draft.dirty),
    }),
    /** @param {DockContext} ctx */
    activate(ctx, restoring = false) {
      const restored = restore(dock.store, dock.id, ctx, dock.allowed, dock.workspace)
      if (
        !restored ||
        dock.inline?.draft.dirty ||
        dock.player ||
        (dock.store.readOnly && restored.content !== 'viewer') ||
        dock.root?.querySelector('[data-unsaved=true]')
      )
        return false
      if (
        ((dock.pinned && !restoring) || dock.hasDraft || dock.inline) &&
        dock.target !== restored.target
      )
        return false
      dock.open(
        restored.target,
        'view' in ctx ? restored.view : undefined,
        'content' in ctx ? restored.content : dock.content,
      )
      if (dock.target === restored.target) {
        for (const [k, v] of Object.entries(restored))
          if (k in ctx && !['content', 'id', 'target'].includes(k)) dock[k] = v
        if (ctx.frameState) dock.frames = new Map(restored.frameState)
        if (ctx.tabState) dock.tabs = new Map(restored.tabState)
        if (ctx.positions) dock.scroll = new Map(restored.positions)
        dock.render?.()
      }
      return (
        dock.target === restored.target &&
        (!('content' in ctx) || dock.content === restored.content)
      )
    },
  }
}
// Only the editor can expose a mutable draft. A host with player-facing views
// must provide an access-filtered store and commands, never a full GM snapshot.
export const Viewer = Object.freeze({
  id: 'viewer',
  label: 'Карточка',
  structural: false,
  read: (dock) => dock.store.resolve(dock.target, dock.allowed),
})
export const Editor = Object.freeze({
  id: 'editor',
  label: 'Редактор',
  structural: true,
  read: (dock) => dock.draft?.state.node,
})
export function contentRegistry() {
  return new Map([Viewer, Editor].map((tool) => [tool.id, tool]))
}
/** Minimal rich-text host bridge. The host supplies its own range and undo model. */
export function referenceHost({
  getSelection,
  replaceSelectionWithReference,
  openTarget,
  showContextMenu,
  transact,
}) {
  for (const fn of [
    getSelection,
    replaceSelectionWithReference,
    openTarget,
    showContextMenu,
    transact,
  ])
    ensure(typeof fn === 'function', 'Неполный адаптер редактора')
  return {
    getSelection,
    openTarget,
    showContextMenu,
    link(create) {
      const range = getSelection()
      return transact(() => replaceSelectionWithReference(range, create(range)))
    },
  }
}

// Adapter for the proposed Workspace API. The actual host supplies a scoped
// factory, access-controlled store and lifetime; this module owns no geometry.
// CSS px in the host area. The historical 180×200 remains a stress case.
export const dockSizes = Object.freeze({
  viewer: [260, 280],
  editor: [340, 360],
  design: [400, 400],
  journal: [300, 280],
  exporter: [360, 400],
  library: [300, 320],
  classification: [360, 360],
})
export function registerObjectCards(workspace, factory) {
  return registerCards(workspace, factory, [
    { ...Viewer, id: 'workspace', label: 'Карточки', initialMode: 'viewer' },
    { id: 'library', label: 'Библиотека карточек', initialMode: 'views' },
    { id: 'classification', label: 'Классификация', initialMode: 'Граф' },
  ])
}
// Compatibility for hosts with persisted 26.4 registrations.
export function registerCards(workspace, factory, tools = [Viewer, Editor]) {
  const registrations = tools.map((tool) => {
    const [width, height] = dockSizes[tool.initialMode ?? tool.id] ?? dockSizes.library
    return workspace.registerDockType({
      typeId: 'gms.cards.' + tool.id,
      moduleId: 'gms.object-cards',
      title: tool.label,
      category: 'Карточки объектов',
      acceptedContextKinds: [
        tool.id === 'library' ? 'card-resource' : tool.id === 'classification' ? 'tag' : 'node',
      ],
      initialMode: tool.initialMode ?? tool.id,
      multiplicity: 'multiple',
      supportedSurfaces: ['gm'],
      stateVersion: 1,
      minimum: { width, height },
      factory(scope) {
        ensure(scope.surface === 'gm' && !scope.signal?.aborted, 'Недоступно на этом экране')
        const dock = factory(tool, scope)
        let disposed = false
        const dispose = () => {
          if (disposed) return
          disposed = true
          if (dock.dispose) dock.dispose()
          else {
            for (const off of dock.unsub ?? []) off()
            dock.root?.remove()
          }
        }
        scope.signal?.addEventListener('abort', dispose, { once: true })
        return {
          mount: () => !disposed && dock.render(),
          updateContext: (ctx) => !disposed && dock.adapter.activate(ctx),
          captureState: () => dock.adapter.capture(),
          restoreState: (ctx) => !disposed && dock.adapter.activate(ctx, true),
          canClose: () => disposed || !dock.adapter.deactivate().dirty,
          dispose,
        }
      },
    })
  })
  return { dispose: () => registrations.forEach((r) => r.dispose()) }
}
