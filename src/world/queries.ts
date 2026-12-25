import {
  type Located,
  type World,
  type Entity,
  type Edge,
  type Of,
  type Point,
  type Gate,
  nameOf,
  requireThat,
  container,
  physical,
  nodeOf,
} from './model'

export function sessionOf(w: World) {
  const s = w.sessions.at(-1)
  return s && (s.status === 'active' || s.status === 'paused') ? s : undefined
}
export function mapOf(w: World, zone: string) {
  return Object.values(w.nodes).find((n): n is Of<'map'> => n.kind === 'map' && n.zone === zone)
}
export function address(w: World, id: string) {
  return Object.values(w.edges).find((e): e is Located => e.kind === 'located' && e.a === id)
}
export function route(w: World, id: string) {
  const path: string[] = []
  for (let e = address(w, id); e; e = address(w, e.b)) {
    requireThat(e.b !== id && !path.includes(e.b), 'Нельзя положить предмет внутрь себя')
    path.push(e.b)
  }
  return path
}
export function where(w: World, id: string) {
  const path = route(w, id)
  return path.length ? path.map((i) => nameOf(w.nodes[i])).join(' → ') : 'Без адреса'
}
export const opposite = (e: Edge, id: string) => (e.a === id ? e.b : e.a)
export const gateEnd = (e: Gate, id: string) => (e.a === id ? e.from : e.to)
export function edgeLabel(e: Edge, id: string) {
  if (e.kind === 'located')
    return e.a === id ? (e.point ? 'На местности' : 'Внутри') : e.point ? 'В зоне' : 'Содержит'
  if (e.kind === 'gate') return e.open ? 'Проход' : 'Проход закрыт'
  return (e.planned ? 'План · ' : '') + e.role
}
export const isCurrent = (e: Edge) => e.kind !== 'relation' || !e.planned
export function indexEdges(edges: World['edges']) {
  const byNode = new Map<string, Edge[]>()
  for (const e of Object.values(edges))
    for (const id of [e.a, e.b]) {
      if (!byNode.has(id)) byNode.set(id, [])
      byNode.get(id)!.push(e)
    }
  return byNode
}
export function islands(w: World) {
  const index = indexEdges(w.edges)
  const visited = new Set<string>()
  const groups: { nodes: string[]; count: number }[] = []
  for (const id of Object.keys(w.nodes)) {
    if (visited.has(id)) continue
    const nodes = [id],
      edges = new Set<string>()
    visited.add(id)
    for (const next of nodes)
      for (const edge of index.get(next) ?? []) {
        if (!isCurrent(edge)) continue
        edges.add(edge.id)
        const other = opposite(edge, next)
        if (!visited.has(other)) {
          visited.add(other)
          nodes.push(other)
        }
      }
    groups.push({ nodes, count: edges.size })
  }
  return groups.sort((a, b) => a.nodes.length - b.nodes.length)
}
export function search(w: World, query: string, now: string[] = [], recent: string[] = []) {
  const q = query.trim().toLocaleLowerCase()
  const near = new Set<string>()
  for (const e of Object.values(w.edges))
    if (isCurrent(e)) {
      if (now.includes(e.a)) near.add(e.b)
      if (now.includes(e.b)) near.add(e.a)
    }
  function rank(n: Entity) {
    const priority = q && !nameOf(n).toLocaleLowerCase().startsWith(q) ? 1000 : 0
    const i = recent.indexOf(n.id)
    return priority + (now.includes(n.id) ? 0 : near.has(n.id) ? 1 : i >= 0 ? 2 + i : 100)
  }
  return Object.values(w.nodes)
    .filter((n) => [nameOf(n), n.roles, n.tags].some((v) => v.toLocaleLowerCase().includes(q)))
    .sort((a, b) => rank(a) - rank(b) || nameOf(a).localeCompare(nameOf(b), 'ru'))
}
export function inZone(zone: Of<'zone'>, p: Point) {
  return p.x >= 0 && p.x < zone.cols && p.y >= 0 && p.y < zone.rows
}
export function position(zone: Of<'zone'>, p: Point) {
  const adjust = (n: number, max: number) =>
    Math.min(max - 0.5, Math.max(0.5, zone.snap ? Math.floor(n) + 0.5 : Math.round(n * 100) / 100))
  return { x: adjust(p.x, zone.cols), y: adjust(p.y, zone.rows) }
}
export function validate(w: World) {
  const check = (ok: unknown) => requireThat(ok, 'Нарушена целостность мира')
  const located = new Set<string>(),
    zones = new Set<string>()
  for (const [id, e] of Object.entries(w.edges)) {
    const a = w.nodes[e.a],
      b = w.nodes[e.b]
    check(e.id === id && a && b && a !== b)
    if (e.kind === 'located') {
      check(physical(a) && !located.has(a.id))
      located.add(a.id)
      check(e.point ? b.kind === 'zone' && inZone(b, e.point) : a.kind === 'item' && container(b))
      route(w, a.id)
    }
    if (e.kind === 'gate')
      check(a.kind === 'zone' && b.kind === 'zone' && inZone(a, e.from) && inZone(b, e.to))
  }
  for (const [id, n] of Object.entries(w.nodes)) {
    check(id === n.id && (!n.image || w.nodes[n.image]?.kind === 'image'))
    for (const chip of n.note)
      if (typeof chip !== 'string') {
        const e = w.edges[chip.edge]
        check(e?.kind === 'relation' && e.a === id)
      }
    if (n.kind === 'canvas')
      for (const block of n.blocks) check(w.nodes[block.target] && block.target !== id)
    if (n.kind === 'map') {
      const z = nodeOf(w, n.zone, 'zone')
      check(!zones.has(z.id))
      zones.add(z.id)
      for (const key of Object.keys(n.tokens)) check(w.nodes[key] && physical(w.nodes[key]))
      for (const mark of n.marks)
        check(inZone(z, mark) && (!mark.ref || ['zone', 'material'].includes(w.nodes[mark.ref]?.kind)))
      for (const f of n.fog)
        check(
          Number.isInteger(f.x) &&
            Number.isInteger(f.y) &&
            inZone(z, f) &&
            f.x + f.w <= z.cols &&
            f.y + f.h <= z.rows,
        )
    }
  }
  for (const n of Object.values(w.nodes)) if (n.kind === 'zone') check(zones.has(n.id))
  const entries = new Map(w.tree.map((e) => [e.id, e]))
  check(entries.size === w.tree.length)
  for (const entry of w.tree) {
    if (entry.target) check(w.nodes[entry.target])
    let p = entry.parent
    const seen = new Set([entry.id])
    while (p) {
      const group = entries.get(p)
      check(group && !group.target && !seen.has(p))
      seen.add(p)
      p = group?.parent
    }
  }
  w.sessions.forEach((s, i) =>
    check(
      s.number === i + 1 &&
        (i === w.sessions.length - 1 || s.status === 'ended' || s.status === 'cancelled'),
    ),
  )
}
