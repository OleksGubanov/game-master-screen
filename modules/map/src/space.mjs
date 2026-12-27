import {
  state,
  object,
  address,
  identity,
  uid,
  ensure,
  change,
  newMap,
  newZone,
  token,
  newNode,
  placeNode,
  validId,
} from './world.mjs'
export function addMap(s, title, image, ratio, zoneId) {
  const zone = zoneId ? state(s).zones[zoneId] : newZone(title)
  ensure(zone && title.trim() && ratio > 0 && Number.isFinite(ratio), 'Проверьте карту и зону')
  const m = newMap(title, zone.id, image, ratio)
  change(s, 'map.add', (w) => {
    w.zones[zone.id] = zone
    w.maps[m.id] = m
  })
  return m.id
}
export function edit(s, map, key, fn, expected) {
  ensure(!expected || state(s).maps[map] === expected, 'Карта уже изменилась. Повторите действие')
  change(s, 'map.' + key, (w, tx) => {
    const m = w.maps[map]
    ensure(m, 'Карта недоступна')
    fn(m, w, tx)
  })
}
export function locate(s, id) {
  const seen = new Set()
  while (id) {
    ensure(!seen.has(id), 'Нельзя создать цикл вложения')
    seen.add(id)
    const p = address(object(s, id))
    if (!p || p.zone) return p
    id = p.owner
  }
}
function group(ids) {
  ensure(ids.length && new Set(ids).size === ids.length && ids.every(validId), 'Проверьте состав группы')
}
export function contain(s, id, owner, kind = 'container') {
  ensure(['container', 'equipment'].includes(kind), 'Неизвестный вид вложения')
  object(s, id)
  object(s, owner)
  for (let at = owner; at; at = address(object(s, at))?.owner)
    ensure(at !== id, 'Нельзя создать цикл вложения')
  change(s, 'space.contain', (_, tx) => {
    identity(tx.edit('nodes', id)).location = { owner, kind }
  })
}
export function move(s, from, ids, target, { expected, gate, confirmed = false, place = false } = {}) {
  group(ids)
  const source = state(s).maps[from]
  const portal = gate && source.gates.find((g) => g.id === gate)
  if (gate) ensure(portal?.available === true && confirmed, 'Переход закрыт или не подтверждён')
  const dest = gate ? portal.to : from
  const first = address(object(s, ids[0]))
  const point = gate ? portal.exit : target
  ensure(Number.isFinite(point.x) && Number.isFinite(point.y), 'Нужна точка')
  edit(s, from, gate ? 'travel' : place ? 'place' : 'move', (m, w, tx) => {
    const out = w.maps[dest]
    ensure(out, 'Нет карты назначения')
    ids.forEach((id, i) => {
      const p = address(object(s, id))
      ensure(!expected || p === expected[i], 'Позиция уже изменилась')
      if (!place) {
        ensure(m.tokens[id] && p?.zone === m.zone, 'Объект вне зоны')
        ensure(!m.tokens[id].locked, 'Снимите фиксацию точки')
      } else {
        ensure(ids.length === 1, 'Выберите один объект')
        ensure(!p || p.zone === m.zone || confirmed, 'Подтвердите изменение адреса')
      }
      const x = point.x + (place ? 0 : p.x - first.x),
        y = point.y + (place ? 0 : p.y - first.y)
      ensure([x, y].every(Number.isFinite))
      identity(tx.edit('nodes', id)).location = { zone: out.zone, x, y }
      out.tokens[id] ??= { ...token(id), style: m.tokens[id]?.style || 'basic' }
      // A new visit must not reactivate stale permissions on another view.
      if (p?.zone !== out.zone)
        for (const view of Object.values(w.maps)) {
          if (view.zone === out.zone && view.tokens[id]) view.tokens[id].public = false
        }
    })
  })
  return dest
}
export function party(s, ids, title) {
  group(ids)
  ids.forEach((id) => object(s, id))
  ensure(title.trim(), 'Нужно название партии')
  const id = uid()
  change(s, 'map.party', (w) => {
    for (const p of Object.values(w.parties)) {
      p.ids = p.ids.filter((i) => !ids.includes(i))
      if (!p.ids.length) delete w.parties[p.id]
    }
    w.parties[id] = { id, title, ids }
  })
  return id
}
export function updateTokens(s, map, ids, fn) {
  group(ids)
  edit(s, map, 'appearance', (m, w) => {
    for (const id of ids) {
      ensure(m.tokens[id] && address(object(s, id))?.zone === m.zone, 'Токен недоступен')
      fn(m.tokens[id], m, w)
    }
  })
}
export function gateAt(m, to, point, title = 'Переход', origin) {
  return {
    id: uid(),
    title,
    origin,
    point,
    to: to.id,
    exit: center(to),
    available: true,
    discovered: false,
    public: false,
  }
}
export function convert(s, map, id, kind, target) {
  let result
  edit(s, map, 'convert', (m, w, tx) => {
    const i = m.marks.findIndex((a) => a.id === id)
    ensure(i >= 0, 'Рисунок уже изменён')
    const a = m.marks[i],
      p = a.points[0],
      origin = { mark: id, map },
      label = a.text || ''
    if (kind === 'link') {
      object(s, target)
      a.link = target
      a.public = false
      result = target
      return
    }
    if (kind === 'gate') {
      ensure(w.maps[target], 'Выберите карту назначения')
      const g = gateAt(m, w.maps[target], p, label || 'Переход', origin)
      m.gates.push(g)
      result = g.id
    } else {
      ensure(['token', 'node'].includes(kind))
      const n = newNode(label)
      identity(n).origin = origin
      if (kind === 'token') placeNode(tx, m, n, p)
      else tx.put('nodes', n)
      result = n.id
    }
    m.marks.splice(i, 1)
  })
  return result
}
export const center = (m) => ({ x: m.x + m.width / 2, y: m.y + (m.width * m.ratio) / 2 })
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export function camera(m) {
  return { ...center(m), zoom: 1 }
}
export function transform(m, c, width, height) {
  const k = Math.min(width / m.width, height / (m.width * m.ratio)) * c.zoom
  const ox = width / 2 - c.x * k,
    oy = height / 2 - c.y * k
  return {
    k,
    ox,
    oy,
    screen: (p) => ({ x: p.x * k + ox, y: p.y * k + oy }),
    world: (p) => ({ x: (p.x - ox) / k, y: (p.y - oy) / k }),
  }
}
export function zoom(c, p, factor) {
  const zoom = Math.min(24, Math.max(0.15, c.zoom * factor))
  return { zoom, x: p.x + ((c.x - p.x) * c.zoom) / zoom, y: p.y + ((c.y - p.y) * c.zoom) / zoom }
}
// One common metric lattice for drawing and picking. Hex size is the
// distance across opposite edges. The two sublattices tile the plane.
export function lattice(g) {
  const d = g.size,
    r = d / Math.sqrt(3),
    w = g.type === 'flat' ? 3 * r : d,
    h = g.type === 'pointy' ? 3 * r : d
  return {
    w,
    h,
    r,
    offsets:
      g.type === 'square'
        ? [[d / 2, d / 2]]
        : [
            [0, 0],
            [w / 2, h / 2],
          ],
  }
}
export function snap(g, p) {
  if (!g.snap) return p
  const { w, h, offsets } = lattice(g)
  const nearest = (v, origin, step) => origin + Math.round((v - origin) / step) * step
  return offsets
    .map(([x, y]) => ({ x: nearest(p.x, g.x + x, w), y: nearest(p.y, g.y + y, h) }))
    .sort((a, b) => distance(a, p) - distance(b, p))[0]
}
