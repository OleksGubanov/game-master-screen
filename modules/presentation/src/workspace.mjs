import { Director, compose } from './director.mjs'
import { renderScene } from './render.mjs'
import { paintFrame } from './pixels.mjs'
import { validateState, layerOf } from './model.mjs'
import { prepView, controlView, icon } from './views.mjs'

export const prepId = 'gms.presentation.prepare',
  controlId = 'gms.presentation.monitor'
export function mountPresentation({
  state,
  host,
  providers,
  save,
  notice,
  editLayers,
  status = () => {},
}) {
  validateState(state)
  const { sources } = providers
  const views = new Map(),
    past = [],
    future = []
  const refresh = () => {
    for (const view of views.values()) view.render()
  }
  const controls = () => {
    status(director)
    for (const v of views.values()) v.control?.()
  }
  const director = new Director(host, sources, controls)
  let previewTimer
  const off = sources.subscribe(({ id, revoke }) => {
    if (sources.items.get(id)?.type === 'video') return
    if (!draft()?.layers.some((l) => l.id === id && l.visible)) return
    const repaint = () => {
      previewTimer = null
      for (const v of views.values()) v.preview?.()
    }
    if (revoke) {
      clearTimeout(previewTimer)
      repaint()
    } else if (!previewTimer) previewTimer = setTimeout(repaint, 80)
  })
  const draft = () => state.scenes.find((s) => s.key === state.selected)
  function apply(fn) {
    const before = structuredClone({ scenes: state.scenes, selected: state.selected })
    try {
      fn(draft())
      validateState(state)
    } catch (e) {
      Object.assign(state, before)
      notice(e.message)
      refresh()
      return
    }
    past.push(before)
    if (past.length > 60) past.shift()
    future.length = 0
    save()
    refresh()
  }
  function history(redo = false) {
    const a = redo ? future : past,
      b = redo ? past : future
    if (!a.length) return
    b.push(structuredClone({ scenes: state.scenes, selected: state.selected }))
    Object.assign(state, a.pop())
    save()
    refresh()
  }
  const api = {
    director,
    host,
    editLayers,
    providers,
    save,
    notice,
    refresh,
    controls,
    draft,
    state,
    apply,
    history,
    past,
    future,
    async preview(data, size) {
      const l = data.layers[0]
      if (
        data.layers.length === 1 &&
        l.visible &&
        !l.x &&
        !l.y &&
        l.scale === 100 &&
        sources.items.get(l.id)?.type === 'map'
      ) {
        const { value } = await sources.resolve(l, size, true, true)
        return paintFrame(value)
      }
      return renderScene(await compose(data, sources, size, true), size)
    },
    revoke() {
      const ids = director.active?.layers.map((l) => l.id) || []
      director.curtain('revoked')
      for (const id of new Set(ids)) providers.permission(id, false)
      refresh()
    },
  }
  const content = (id, name, glyph, make) => ({
    id,
    name,
    icon: () => icon(glyph),
    category: 'Эфир',
    create({ areaId, doc }) {
      const node = doc.createElement('section')
      const view = make(node, api, areaId)
      views.set(node, view)
      view.render()
      return node
    },
    dispose(node) {
      views.get(node)?.dispose?.()
      views.delete(node)
    },
  })
  return {
    director,
    controls,
    history,
    monitorLive() {
      for (const v of views.values()) v.monitorLive?.()
    },
    prepare(id) {
      if (draft().layers.length === 1 && draft().layers[0].id === id && draft().layers[0].visible)
        return
      apply((s) => {
        s.layers = [layerOf(id)]
      })
    },
    refresh,
    contents: [
      content(prepId, 'Подготовка', 'layers', prepView),
      content(controlId, 'Пульт игроков', 'monitor', controlView),
    ],
    dispose() {
      for (const v of views.values()) v.dispose?.()
      views.clear()
      off()
      clearTimeout(previewTimer)
      director.dispose()
    },
  }
}
