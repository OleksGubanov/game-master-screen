// Bundle this fixture for an isolated browser page. No demo globals or test
// privileges are exported by the application.
import {
  project,
  state,
  create,
  updateTokens,
  MapSource,
} from '../.deps/map/modules/map/src/index.mjs'
import { publicFrame, identity, byKey, Store } from '../.deps/cards/core.mjs'
import { piece, scenarioWorld } from '../.deps/scenario/modules/scenario/src/index.mjs'
import { worldAdapters, permittedMap } from '../modules/presentation/src/index.mjs'

export function compare() {
  const store = project('SECRET MAP')
  const map = Object.keys(state(store).maps)[0]
  const current = () => state(store).maps[map]
  const media = new Map()
  const id = create(store, map, { x: 20, y: 10 }, 'SECRET NAME')
  const invisible = create(store, map, { x: 15, y: 9 }, 'HIDDEN TOKEN')
  const edit = (fn) => updateTokens(store, map, [id], fn)
  edit((token, m) => {
    m.public = true
    token.public = true
    m.marks.push({
      id: 'a',
      public: true,
      kind: 'text',
      layer: m.layers[0].id,
      text: 'SECRET LAYER',
      points: [{ x: 10, y: 10 }],
      color: '#ff0000',
    })
  })
  const scenario = scenarioWorld(store, { canProject: () => true })
  const pieceOf = (value) =>
    piece('text', [{ type: 'paragraph', content: [{ type: 'text', text: value }] }])
  const visible = pieceOf('Public')
  visible.attrs.shared = true
  const canvas = scenario.create('SECRET SCENE', {
    type: 'doc',
    content: [visible, pieceOf('SECRET TEXT')],
  })
  const grant = () => ({
    id,
    allowed: true,
    label: 'Guide',
    fields: [{ block: identity(store.get('nodes', id)).id, key: 'summary' }],
  })
  const api = worldAdapters({
    publicFrame,
    store,
    grant,
    scenarioWorld: scenario,
    canvas,
    map: { MapSource, media, map, current },
  })
  const image = () => api.map({ mode: 'fit' }, { width: 500, height: 287 })
  const before = image()
  store.transact('test.private', (tx) => {
    byKey(identity(tx.edit('nodes', id)), 'name').value = 'changed name'
    byKey(identity(tx.edit('nodes', invisible)), 'name').value = 'changed token'
  })
  edit((_, m) => (m.marks[0].text = 'changed layer'))
  const same = before === image()
  edit((t, m) => {
    t.fields = ['identification/name']
    m.layers[0].public = true
  })
  const different = before !== image()
  const card = api.card(),
    text = api.scenario()
  store.transact('test.secret', (tx) => {
    byKey(identity(tx.edit('nodes', id)), 'name').secret = true
  })
  return {
    same,
    different,
    card,
    text,
    access: permittedMap(store, current(), media),
    shared: store instanceof Store,
  }
}
