// DOM entry point. The data layer in core.mjs remains usable under Node.
export { Dock } from './dock.mjs'
export { modes, zoom, accepts } from './chrome.mjs'
export { libraryMenu, resourceLibrary, catalogs } from './resources.mjs'
export { picker, pickNode, pickItem } from './picker.mjs'
export { tagEditor } from './tag-editor.mjs'
export { registerObjectCards } from './host.mjs'
export { renderPng, quickCopy } from './export.mjs'

import { Dock } from './dock.mjs'
import { resourceLibrary, catalogs } from './resources.mjs'
import { tagEditor } from './tag-editor.mjs'
import { el, dismiss } from './ui.mjs'
import { ensure } from '../core.mjs'
export { localImages, publicPicture } from './identity.mjs'
export { preferences } from './output.mjs'
import { preferences } from './output.mjs'

// A registered collection uses the same UI as a temporary workspace, with
// navigation owned by the instance. It never owns a shadow object editor.
class CollectionDock {
  constructor(tool, { id, store, host, container, mode, graphScope }) {
    ensure(!store.readOnly && !host.player, 'Требуется доступ мастера')
    this.app = host
    this.id = id
    this.key =
      'nexus-' + store.projectId + '-' + encodeURIComponent(host.workspace ?? 'demo') + '/' + id
    this.type = tool.id
    this.store = store
    this.workspace = host.workspace ?? 'demo'
    this.allowed = host.allowed ?? (() => true)
    this.output = host.output ?? preferences(host.preferences ?? localStorage, store.projectId)
    this.root = el(container, 'section', 'dock collection-dock')
    this.root.id = id
    this.header = el(this.root, 'div', 'dockhead')
    this.header.hidden = true
    this.header.collection = this
    if (tool.id === 'classification' && graphScope === 'project')
      this.header.tagCache = { Граф: { scope: 'project' } }
    this.mode = mode ?? tool.initialMode
    this.root.addEventListener('pointerdown', () => host.activate?.(this), true)
    this.root.addEventListener('focusin', () => host.activate?.(this))
    const kind = this.type === 'library' ? 'card-resource' : 'tag'
    this.adapter = {
      capture: () => ({
        projectId: store.projectId,
        dock: id,
        workspace: this.workspace,
        kind,
        mode: this.mode,
        selected: this.selected,
        recipient: this.recipient,
        catalogs: this.catalogs,
        graphScale: this.header.graphScale,
        tagCache: this.header.tagCache,
        lastTag: this.header.lastTag,
        lastPack: this.header.lastPack,
      }),
      deactivate: () => ({ dirty: this.hasDraft }),
      activate: (c) => {
        if (
          !c ||
          c.dock !== id ||
          c.workspace !== this.workspace ||
          c.kind !== kind ||
          c.projectId !== store.projectId ||
          this.hasDraft
        )
          return false
        const mode = c.mode ?? this.mode
        if (
          !(
            kind === 'tag' ? ['Граф', 'Дерево', 'Список', 'Наборы'] : Object.keys(catalogs)
          ).includes(mode)
        )
          return false
        this.mode = mode
        this.selected = c.selected
        this.recipient = c.recipient
        this.catalogs = c.catalogs
        for (const key of ['graphScale', 'tagCache', 'lastTag', 'lastPack'])
          this.header[key] = c[key]
        if (this.mounted) this.render()
        return true
      },
    }
  }
  get hasDraft() {
    return !!this.root.querySelector('[data-unsaved=true]')
  }
  get peers() {
    return (this.app.docks ?? []).filter(
      (x) => x.store === this.store && x.type === 'workspace' && x.root.isConnected,
    )
  }
  remember() {
    this.app.preferences?.setItem(this.key, JSON.stringify(this.adapter.capture()))
    this.app.persist?.()
  }
  reset() {
    for (const item of this.root.querySelectorAll(':scope>.embedded')) dismiss(this.root)
  }
  render() {
    if (this.hasDraft) return
    this.reset()
    this.mounted = true
    if (this.type === 'library') resourceLibrary(this, this.mode)
    else tagEditor(this.store, this.header, this.mode, this.selected)
  }
  dispose() {
    this.reset()
    this.root.remove()
  }
}

export function createWorkspaceDock(tool, scope) {
  const { id, store, host, container, target, mode = tool.initialMode, view, shared } = scope
  if (tool.id !== 'workspace') {
    const dock = new CollectionDock(tool, scope)
    const saved = host.preferences?.getItem(dock.key)
    if (saved) dock.adapter.activate(JSON.parse(saved))
    return dock
  }
  const services = Object.create(host)
  services.container = container
  const dock = new Dock(id, store, target, mode === 'design' ? 'editor' : mode, services)
  if (!dock.restored) {
    dock.design = mode === 'design' && !store.readOnly && !host.player
    dock.shared = shared
    dock.view = view
    dock.viewOrigin = target
  }
  return dock
}

// SpatialDock Renderer 26.8.x contents contract, for a same-document GM host.
// The host decides which rectangle is safe, and whether a close is allowed.
import { registerObjectCards } from './host.mjs'
export function spatialContents({ store, host, initial = () => ({}), surface = 'gm' }) {
  const entries = [],
    live = new WeakMap()
  ensure(surface === 'gm' && !host.player, 'Недоступно на этом экране')
  registerObjectCards(
    {
      registerDockType(meta) {
        entries.push({
          id: meta.typeId,
          name: meta.title,
          category: meta.category,
          create({ doc, areaId, instanceId }) {
            ensure(doc === document, 'Подключите адаптер в целевом документе')
            const container = doc.createElement('div')
            Object.assign(container.style, {
              height: '100%',
              width: '100%',
              minHeight: '0',
              display: 'grid',
              gridTemplateColumns: 'minmax(0,1fr)',
              gridTemplateRows: 'minmax(0,1fr)',
            })
            const options = initial({ areaId, instanceId, typeId: meta.typeId })
            const scope = {
              ...options,
              id: options.dockId ?? instanceId,
              container,
              store,
              host,
              surface,
            }
            const api = meta.factory(scope)
            scope.dock.areaId = areaId
            const used = new Set(host.docks.map((x) => x.caption))
            let number = 1
            while (used.has(meta.title + ' · ' + number)) number++
            scope.dock.caption = meta.title + ' · ' + number
            scope.dock.root.dataset.type = scope.dock.type
            live.set(container, { api, dock: scope.dock })
            host.docks.push(scope.dock)
            api.mount()
            for (const peer of host.docks) peer.refreshRecipients?.()
            return container
          },
          dispose(container) {
            const record = live.get(container)
            if (!record) return
            live.delete(container)
            const index = host.docks.indexOf(record.dock)
            if (index >= 0) host.docks.splice(index, 1)
            record.api.dispose()
            for (const peer of host.docks) peer.refreshRecipients?.()
          },
        })
        return { dispose() {} }
      },
    },
    (tool, scope) => (scope.dock = createWorkspaceDock(tool, scope)),
  )
  return { contents: entries, handle: (node) => live.get(node)?.api }
}
