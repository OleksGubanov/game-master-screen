/**
 * @typedef {{projectId:string,workspace:string,dock:string,kind:'node',
 * target:string,content:'editor'|'viewer'|'journal',view?:string}} DockContext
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
      dirty: !!(dock.draft?.dirty || dock.inline?.draft.dirty),
    }),
    /** @param {DockContext} ctx */
    activate(ctx) {
      const restored = restore(dock.store, dock.id, ctx, dock.allowed)
      if (!restored) return false
      dock.open(restored.target, restored.view, restored.content)
      return dock.target === restored.target && dock.content === restored.content
    },
  }
}
// Only the editor can expose a mutable draft. A host with player-facing views
// must provide an access-filtered store and commands, never a full GM snapshot.
export const Viewer = Object.freeze({
  id: 'viewer',
  label: 'Nexus Viewer',
  structural: false,
  read: (dock) => dock.store.resolve(dock.target, dock.allowed),
})
export const Editor = Object.freeze({
  id: 'editor',
  label: 'Nexus Editor',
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
