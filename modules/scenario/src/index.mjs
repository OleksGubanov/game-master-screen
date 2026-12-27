import { icon } from '../shared/dom.mjs'
export { transfer } from './views.mjs'
import { Workspace } from './workspace.mjs'
export { scenarioWorld, validateCanvases } from './world.mjs'
export { initialContext, validateContexts } from './context.mjs'
export { piece, mention, blank } from './document.mjs'

export function mountScenario(container, options) {
  if (options.surface && options.surface !== 'gm') throw Error('Редактор доступен только мастеру')
  const instance = new Workspace(container, options)
  return {
    open: (id, mode) => instance.switchTo(id, mode),
    capture: () => structuredClone(instance.context),
    dispose: () => instance.dispose(),
  }
}

// SpatialDock owns the slot. The host owns the stable area ID across restarts.
export const scenarioType = 'gms.scenario'
export function scenarioContent({ contextFor, ...options }) {
  const mounted = new WeakMap()
  return {
    id: scenarioType,
    name: 'Сценарий',
    icon: () => icon('BookOpen'),
    category: 'Подготовка',
    create({ areaId, instanceId, doc }) {
      if (doc !== document) throw Error('Загрузите редактор в целевом документе')
      const root = doc.createElement('div')
      root.className = 'scenario-slot'
      root.dataset.area = areaId
      const context = contextFor(areaId, instanceId)
      mounted.set(root, mountScenario(root, { ...options, context }))
      return root
    },
    open(root, id, mode = 'write') {
      return mounted.get(root)?.open(id, mode)
    },
    dispose(root) {
      mounted.get(root)?.dispose()
      mounted.delete(root)
    },
  }
}
