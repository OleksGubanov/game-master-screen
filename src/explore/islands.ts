import type { CollectionReturnValue, Core, Position } from 'cytoscape'
import type { Edge, Entity } from '../domain/types'

export function topology(nodes: Entity[], edges: Edge[]) {
  const ids = new Set(nodes.map(n => n.id))
  return [
    ...nodes.map(n => ({ data: { id: n.id, title: n.name, kind: n.kind } })),
    ...edges.filter(e => ids.has(e.from) && ids.has(e.to)).map(e => ({
      data: { id: e.id, source: e.from, target: e.to, title: e.label },
      classes: e.directed ? 'directed' : ''
    }))
  ]
}

export function componentsOf(collection: CollectionReturnValue) {
  if (!collection.length) return []
  return collection.components().sort((a, b) => b.nodes().length - a.nodes().length)
}

export function subgraph(cy: Core, ids: Set<string>) {
  return cy.elements().filter(n => n.isNode() ? ids.has(n.id()) : ids.has(n.data('source')) && ids.has(n.data('target')))
}

// The island boundaries depend solely on semantic connections. A cluster of
// isolated objects shares a grid below the rings without becoming one island.
export function place(groups: ReturnType<typeof componentsOf>, manual: Record<string, Position> = {}) {
  let x = 0, y = 0, bottom = 0, single = 0
  const colors = ['#65d6c2', '#e9ba75', '#b49aed', '#79bbf2', '#e98f99']
  const width = Math.max(820, Math.sqrt(groups.reduce((s, c) => s + c.nodes().length, 0)) * 200)
  groups.forEach((group, i) => {
    const nodes = group.nodes()
    const neighbors = new Map<string, Set<string>>(nodes.map(n => [n.id(), new Set<string>()]))
    group.edges().forEach(e => {
      neighbors.get(e.data('source'))!.add(e.data('target'))
      neighbors.get(e.data('target'))!.add(e.data('source'))
    })
    // Visit branches in order so that adjacent satellites stay next to each
    // other on the ring, even if the document was imported in random order.
    const ranked = nodes.sort((a,b) => neighbors.get(b.id())!.size - neighbors.get(a.id())!.size ||
      a.data('title').localeCompare(b.data('title'), 'ru'))
    const order = new Map<string, number>()
    const stack = [ranked[0].id()]
    while (stack.length) {
      const key = stack.pop()!
      if (order.has(key)) continue
      order.set(key, order.size)
      const nearby = [...neighbors.get(key)!].filter(k => !order.has(k))
      nearby.sort((a,b) => neighbors.get(b)!.size - neighbors.get(a)!.size)
      for (const key of nearby) stack.push(key)
    }
    const n = nodes.length
    const color = n > 1 ? colors[i % colors.length] : '#95a6bd'
    nodes.data('shade', color)
    if (n === 1) {
      const cols = Math.floor(width / 135)
      nodes[0].position(manual[nodes[0].id()] ?? { x: 70 + 135 * (single % cols), y: bottom + 47 + 83 * Math.floor(single / cols) })
      single++
      return
    }
    const slots = Math.min(n - 1, 17)
    const radius = n === 2 ? 78 : Math.max(117, slots * 23)
    const rings = Math.ceil((n - 1) / slots)
    const w = radius * 2 + 150 + (rings - 1) * 244, h = w * .73
    if (x && x + w > width) { x = 0; y = bottom }
    const cx = x + w / 2, cy = y + h / 2
    nodes.forEach(node => {
      const j = order.get(node.id())!
      const r = !j ? 0 : radius + 122 * Math.floor((j - 1) / slots)
      const angle = (j - 1) * 2 * Math.PI / slots
      node.position(manual[node.id()] ?? (n === 2 ? { x: cx + (j ? radius : -radius), y: cy } :
        { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r * .74 }))
    })
    x += w
    bottom = Math.max(bottom, y + h)
  })
}
