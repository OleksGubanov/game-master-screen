import {
  type Point,
  type Of,
  type Gate,
  type Mark,
  type Fog,
  type Token,
  uid,
  privateToken,
  nodeOf,
  edgeOf,
  physical,
  container,
  requireThat,
  nameOf,
} from './model'
import { address, route, where, gateEnd, opposite, mapOf, position, inZone } from './queries'
import type { Command } from './history'

export type Destination = { to: string; point?: Point }
export function move(id: string, dest?: Destination, expected?: string | null): Command {
  return (w) => {
    const n = w.nodes[id]
    requireThat(n && physical(n), 'Нужен физический объект')
    const old = address(w, id)
    requireThat(expected === undefined || (old?.b ?? null) === expected, 'Адрес изменился. Выберите заново')
    const from = where(w, id),
      ids = [id, ...route(w, id)]
    if (old && !dest) delete w.edges[old.id]
    if (dest) {
      const b = w.nodes[dest.to]
      requireThat(b && b !== n, 'Нельзя поместить в себя')
      const edgeId = old?.id ?? uid()
      if (b.kind === 'zone') {
        requireThat(dest.point && inZone(b, dest.point), 'За границей зоны')
        const point = position(b, dest.point)
        if (old?.b !== b.id || old.point?.x !== point.x || old.point?.y !== point.y)
          w.edges[edgeId] = { kind: 'located', id: edgeId, a: id, b: b.id, point }
        const map = mapOf(w, b.id)!
        const style = map.tokens[id] ?? privateToken
        if (!map.tokens[id] || !style.visible || old?.b !== b.id)
          map.tokens[id] = { ...style, visible: true, public: old?.b === b.id && style.public }
      } else {
        requireThat(n.kind === 'item' && container(b) && !dest.point, 'Нужен владелец или контейнер')
        if (old?.b !== b.id) w.edges[edgeId] = { kind: 'located', id: edgeId, a: id, b: b.id }
      }
      ids.push(...route(w, id))
    }
    return { label: from + ' → ' + where(w, id), ids }
  }
}
export function tokenStyle(map: string, id: string, change: Partial<Token>): Command {
  return (w) => {
    const m = nodeOf(w, map, 'map')
    requireThat(address(w, id)?.b === m.zone, 'Фишка сменила зону')
    const t = m.tokens[id] ?? { ...privateToken }
    if (!m.tokens[id]) m.tokens[id] = t
    Object.assign(t, change)
    if (!t.visible) t.public = false
    return { label: t.visible ? 'Вид фишки' : 'Снятие фишки', ids: [id, map] }
  }
}
export function geography(
  id: string,
  change: Partial<Pick<Of<'zone'>, 'rows' | 'cols' | 'scale' | 'grid' | 'snap'>>,
): Command {
  return (w) => {
    const z = nodeOf(w, id, 'zone')
    Object.assign(z, change)
    requireThat(
      [z.cols, z.rows].every((v) => Number.isInteger(v) && v >= 2 && v <= 200) &&
        Number.isFinite(z.scale) &&
        z.scale > 0,
      'Стороны от 2 до 200 клеток, масштаб больше нуля',
    )
    const m = mapOf(w, id)!
    const inside = (p: Point) =>
      requireThat(inZone(z, p), 'Сначала перенесите объекты или очистите туман у границ')
    for (const mark of m.marks) inside(mark)
    for (const fog of m.fog) inside({ x: fog.x + fog.w - 1, y: fog.y + fog.h - 1 })
    for (const e of Object.values(w.edges)) {
      if (e.kind === 'located' && e.b === id && e.point) inside(e.point)
      if (e.kind === 'gate' && (e.a === id || e.b === id)) inside(gateEnd(e, id))
    }
    return { label: 'Размеры и сетка', ids: [id, m.id], nature: 'plan' }
  }
}
export function fog(map: string, rect?: Fog): Command {
  return (w) => {
    const m = nodeOf(w, map, 'map'),
      zone = nodeOf(w, m.zone, 'zone')
    if (rect) {
      requireThat(
        inZone(zone, rect) && rect.x + rect.w <= zone.cols && rect.y + rect.h <= zone.rows,
        'За границей зоны',
      )
      if (rect.w === zone.cols && rect.h === zone.rows) m.fog = rect.cover ? [rect] : []
      else m.fog.push(rect)
    } else if (m.fog.length) m.fog = []
    return { label: rect?.cover ? 'Закрытие туманом' : 'Раскрытие карты', ids: [map, m.zone] }
  }
}
export function markAt(map: string, id: string, values?: Mark): Command {
  return (w) => {
    const m = nodeOf(w, map, 'map')
    const i = m.marks.findIndex((p) => p.id === id)
    const before = m.marks[i]
    if (values) {
      requireThat(values.id === id && inZone(nodeOf(w, m.zone, 'zone'), values), 'Проверьте точку')
      if (values.ref)
        requireThat(['material', 'zone'].includes(w.nodes[values.ref]?.kind), 'Нужна зона или материал')
      if (!before) m.marks.push(values)
      else if (JSON.stringify(before) !== JSON.stringify(values)) m.marks[i] = values
    } else if (before) m.marks.splice(i, 1)
    const ref = values?.ref ?? before?.ref
    return {
      label:
        (values?.seen && !before?.seen ? 'Осмотр · ' : values ? 'Точка · ' : 'Снятие точки · ') +
        (values?.title ?? before.title),
      ids: [map, m.zone, ...(ref ? [ref] : [])],
    }
  }
}
export function gate(id: string, values?: Gate): Command {
  return (w) => {
    const e = values ?? edgeOf(w, id, 'gate')
    requireThat(
      e.id === id &&
        e.a !== e.b &&
        inZone(nodeOf(w, e.a, 'zone'), e.from) &&
        inZone(nodeOf(w, e.b, 'zone'), e.to),
      'Проверьте обе стороны прохода',
    )
    if (values) w.edges[id] = e
    else delete w.edges[id]
    return { label: values ? 'Настройка прохода' : 'Удаление прохода', ids: [e.a, e.b] }
  }
}
export function traverse(id: string, zone: string, members: string[]): Command {
  return (w) => {
    const e = edgeOf(w, id, 'gate')
    requireThat(
      (zone === e.a || zone === e.b) && e.open && members.length,
      'Проход закрыт или никто не выбран',
    )
    const to = opposite(e, zone),
      end = gateEnd(e, to)
    const z = nodeOf(w, to, 'zone')
    for (const [i, member] of members.entries()) {
      nodeOf(w, member, 'creature')
      move(member, { to, point: { x: Math.min(z.cols - 0.5, end.x + i), y: end.y } }, zone)(w)
    }
    return { label: 'Переход · ' + nameOf(w.nodes[zone]) + ' → ' + nameOf(z), ids: [...members, zone, to] }
  }
}
