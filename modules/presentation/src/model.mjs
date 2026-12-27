import { color, placement } from './protocol.mjs'
export const layerOf = (id, scale = 100) => ({
  id,
  visible: true,
  x: 0,
  y: 0,
  scale,
  mode: 'fit',
  camera: { x: 20, y: 11.25, zoom: 1.6 },
})
export const composition = (name, source) => ({
  key: crypto.randomUUID(),
  name,
  background: '#090b0f',
  layers: [layerOf(source)],
})
export function validateState(state) {
  const id = (s) => typeof s === 'string' && s.length > 0 && s.length <= 120
  const each = (a) => Array.isArray(a) && a.length > 0 && a.length <= 100
  if (
    state?.version !== 1 ||
    !each(state.scenes) ||
    new Set(state.scenes.map((s) => s.key)).size !== state.scenes.length ||
    !state.scenes.some((s) => s.key === state.selected)
  )
    throw Error('Неизвестная версия или композиция')
  for (const s of state.scenes) {
    if (
      !id(s.key) ||
      !id(s.name) ||
      !color(s.background) ||
      !each(s.layers) ||
      s.layers.length > 12
    )
      throw Error('Проверьте композицию')
    for (const l of s.layers) {
      if (
        !id(l.id) ||
        typeof l.visible !== 'boolean' ||
        !placement(l) ||
        !['fit', 'free', 'follow', 'fixed'].includes(l.mode) ||
        !['x', 'y', 'zoom'].every((k) => Number.isFinite(l.camera[k])) ||
        l.camera.zoom < 0.15 ||
        l.camera.zoom > 24
      )
        throw Error('Проверьте слои')
    }
  }
  return state
}
