import {
  Store,
  empty,
  ensure,
  uid,
  node,
  nameOf,
  identity,
  resource,
  add,
  fork,
  isResource,
  byKey,
  validId,
} from '../../object-cards/core.mjs'
export { ensure, uid, nameOf, identity, isResource, byKey, validId }
export const rootId = 'gms-map-project'
export const state = (s) => s.get('nodes', rootId).workspace
export const selectable = (n) =>
  !!n && n.id !== rootId && !n.blocks.some((b) => b.defId === 'gms-scenario-v1')
export const nodes = (s) => s.values('nodes').filter(selectable)
// New references use the block ID. Reject ambiguous definition aliases from older maps.
export function fieldBlock(n, key) {
  const exact = n.blocks.find((b) => b.id === key)
  if (exact) return exact
  const legacy = n.blocks.filter((b) => b.defId === key)
  if (legacy.length === 1) return legacy[0]
}
export const address = (n) => identity(n).location
export function object(s, id) {
  const n = s.get('nodes', id)
  ensure(selectable(n), 'Объект недоступен')
  return n
}
export function newMap(title, zone, image, ratio = 0.625) {
  const id = uid(),
    layer = uid()
  return {
    id,
    title,
    zone,
    image,
    x: 0,
    y: 0,
    width: 40,
    ratio,
    grid: { type: 'square', size: 2, x: 0, y: 0, snap: false, show: false, public: false },
    tokens: {},
    layers: [{ id: layer, title: 'Заметки', show: true, public: false }],
    marks: [],
    gates: [],
    fog: { cover: false, strokes: [], los: null },
    terrain: { source: null, range: 10, edits: [] },
    public: false,
  }
}
export function newZone(title) {
  return {
    id: uid(),
    title,
    light: {
      enabled: false,
      clock: false,
      hour: 15,
      ambient: 0.45,
      cloud: 0.2,
      sun: { angle: 315, alt: 32 },
      moon: { angle: 45, alt: 25 },
      lamps: [],
    },
  }
}
export function project(title = 'Перевал', image = null, ratio) {
  const data = empty()
  data.categories.none = { id: 'none', name: 'Без категории', group: 'Мир' }
  const root = node('Рабочее пространство карт', 'none')
  root.id = rootId
  root.secret = true
  const zone = newZone(title),
    map = newMap(title, zone.id, image, ratio)
  root.workspace = {
    zones: { [zone.id]: zone },
    maps: { [map.id]: map },
    hour: 12,
    parties: {},
    pulse: 0.7,
    styles: {
      basic: {
        id: 'basic',
        title: 'Базовый',
        color: '#64e2c4',
        frame: 'circle',
        text: true,
        pulse: null,
        fields: [],
      },
    },
  }
  data.nodes[rootId] = root
  return openStore(data)
}
// Only the spatial adapter can write the protected extensions. World replay
// uses the same data lane. Editors can change ordinary components as usual.
const spatial = Symbol('spatial')
export function openStore(data, options = {}) {
  const store = new Store(data, {
    ...options,
    permit: (type, c, meta) => {
      if (options.permit && !options.permit(type, c, meta)) return false
      if (c.table !== 'nodes' || meta[spatial] || meta.redoOf || meta.undoOf) return true
      if (c.id === rootId) return false
      if (!c.after) return type === 'scenario.undo' && canRemoveNode(store, c.id)
      return JSON.stringify(c.before && address(c.before)) === JSON.stringify(address(c.after))
    },
  })
  return store
}
export function canRemoveNode(store, id) {
  const w = state(store)
  return (
    selectable(store.get('nodes', id)) &&
    !Object.values(w.maps).some((m) => m.tokens[id] || m.marks.some((a) => a.link === id)) &&
    !Object.values(w.parties).some((p) => p.ids.includes(id)) &&
    !nodes(store).some((n) => address(n)?.owner === id)
  )
}
export function change(s, command, fn) {
  return s.transact(command, (tx) => fn(tx.edit('nodes', rootId).workspace, tx), {
    [spatial]: true,
    origin: 'map',
    gameTime: state(s).hour,
  })
}
export function newNode(label = '', meter) {
  const n = node(label.trim() || 'Без имени', 'none', meter ? [meter] : [])
  if (!label.trim()) byKey(identity(n), 'name').value += ' · ' + n.id.slice(0, 4)
  return n
}
export function token(id) {
  return {
    id,
    style: 'basic',
    override: {},
    public: false,
    fields: [],
    portrait: false,
    locked: false,
  }
}
export function placeNode(tx, m, n, p) {
  ensure(Number.isFinite(p.x) && Number.isFinite(p.y), 'Нужна точка зоны')
  identity(n).location = { zone: m.zone, x: p.x, y: p.y }
  m.tokens[n.id] ??= token(n.id)
  return tx.put('nodes', n)
}
export function create(s, map, p, label, meter) {
  const n = newNode(label, meter)
  change(s, 'map.create', (w, tx) => placeNode(tx, w.maps[map], n, p))
  return n.id
}
export function addResource(s, ids, title, max, mapId) {
  ensure(title.trim() && max > 0 && Number.isFinite(max), 'Укажите имя и предел')
  const r = resource(title, uid(), { initial: max }, max)
  return attachResource(s, ids, r, mapId)
}
export function useResource(s, ids, definitionId, mapId) {
  const def = s.get('definitions', definitionId)
  ensure(isResource(def?.schema), 'Определение ресурса недоступно')
  return attachResource(s, ids, def.schema, mapId)
}
function attachResource(s, ids, r, mapId) {
  change(s, 'map.addResource', (w, tx) => {
    ensure(ids.length && new Set(ids).size === ids.length, 'Выберите объекты')
    for (const id of ids) {
      object(s, id)
      const b = fork(r)
      add(tx.edit('nodes', id), b)
      if (mapId) {
        const m = w.maps[mapId],
          t = m.tokens[id]
        ensure(t && address(object(s, id))?.zone === m.zone, 'Токен недоступен')
        t.override.fields = [...styleOf(w, t).fields, b.id + '/hp']
      }
    }
  })
  return r.defId
}
export function adjustResource(s, id, defId, delta) {
  const b = fieldBlock(object(s, id), defId)
  ensure(isResource(b), 'У объекта нет такого ресурса')
  return s.dispatch(
    'resource',
    { id, block: b.id, action: delta > 0 ? 'increase' : 'decrease', amount: Math.abs(delta) },
    { origin: 'map' },
  )
}
export function fieldValue(n, ref, store) {
  const [def, key] = ref.split('/')
  const block = fieldBlock(n, def)
  const f = block && byKey(block, key)
  if (!f) return
  if (['number', 'integer', 'date', 'text', 'boolean'].includes(f.type)) return f.value
  if (['term', 'multi'].includes(f.type) && store) {
    const domain = store.get('domains', f.domain)
    const values = f.type === 'multi' ? f.value : [f.value]
    return values
      .map((id) => domain?.values.find((v) => v.id === id)?.label)
      .filter(Boolean)
      .join(', ')
  }
}
export function styleOf(w, t) {
  return { ...w.styles[t.style], ...t.override }
}
// A token grant can narrow the card permissions, never override them.
export function publicField(n, t, ref) {
  if (!t.fields.includes(ref)) return false
  const [id, key] = ref.split('/')
  const block = id === 'identification' ? identity(n) : fieldBlock(n, id)
  const field = block && byKey(block, key)
  return !!field && !block.secret && !field.secret && !field.unknown && !field.links?.length
}
export function tokens(s, m, viewer = false, visible = () => true, imageFor = () => undefined) {
  const w = state(s),
    out = []
  if (viewer && m.public !== true) return out
  for (const t of Object.values(m.tokens)) {
    const n = object(s, t.id),
      p = address(n)
    if (p?.zone !== m.zone || (viewer && (n.secret || t.public !== true || !visible(p)))) continue
    const style = styleOf(w, t),
      can = (ref) => !viewer || publicField(n, t, ref)
    const fields = []
    for (const ref of style.fields) {
      if (!can(ref)) continue
      const v = fieldValue(n, ref, s)
      if (v === undefined || (style.nonzero && !v)) continue
      fields.push(typeof v === 'boolean' ? (v ? 'Да' : 'Нет') : String(v))
    }
    const name =
      style.text && can('identification/name')
        ? viewer
          ? byKey(identity(n), 'name').value.trim()
          : nameOf(n)
        : ''
    // A viewer gets primitive render properties only. No ID, references or templates.
    out.push({
      x: p.x,
      y: p.y,
      color: style.color,
      frame: style.frame,
      pulse: style.pulse ?? w.pulse,
      name,
      fields,
      portrait: (!viewer || t.portrait === true) && style.image ? imageFor(style.image) : undefined,
      ...(!viewer ? { id: t.id, locked: t.locked } : {}),
    })
  }
  return out
}
