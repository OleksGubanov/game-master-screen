import MiniSearch from 'minisearch'
import type { JSONContent } from '@tiptap/core'
import { kinds, type Entity, type Folder, type World } from '../domain/types'

export function resolveRef(world: World, target: string, slot?: string) {
  const base = Object.hasOwn(world.nodes, target) ? world.nodes[target] : undefined
  if (!base || !slot) return base
  return Object.values(world.nodes).find(n => n.address && 'owner' in n.address &&
    n.address.owner === base.id && n.address.slot === slot && !n.archived)
}

export function references(doc?: JSONContent): Set<string> {
  const ids = new Set<string>()
  function scan(node: JSONContent) {
    if (node.type === 'entityRef') ids.add(node.attrs?.target)
    if (node.type === 'image') ids.add(node.attrs?.assetId)
    node.content?.forEach(scan)
  }
  if (doc) scan(doc)
  return ids
}

export function backlinks(world: World, target: string) {
  return Object.values(world.nodes).filter(n => n.image === target || references(n.doc).has(target) ||
    (n.canvas?.type === "map" && n.canvas.background === target) ||
    (n.canvas?.type === "card" && (n.canvas.link === target || n.canvas.layers.some(l => l.asset === target))))
}

export function documentText(doc?: JSONContent): string {
  return doc?.text || doc?.content?.map(documentText).join(' ') || ''
}

export function resourceType(n: Entity) {
  if (!n.file) return ''
  if (/^image\/(png|jpeg|gif|webp|avif|bmp)$/.test(n.file.mime)) return 'image'
  return n.file.mime.startsWith('audio/') ? 'audio' : 'document'
}

export function foldersUnder(folders: Folder[], id: string) {
  const children = new Map<string, string[]>()
  for (const f of folders) {
    if (!children.has(f.parent)) children.set(f.parent, [])
    children.get(f.parent)!.push(f.id)
  }
  const family = new Set([id])
  for (const key of family) children.get(key)?.forEach(child => family.add(child))
  return family
}

export function folderName(folders: Folder[], id: string) {
  const path: string[] = []
  const seen = new Set<string>()
  let folder = folders.find(f => f.id === id)
  while (folder && !seen.has(folder.id)) {
    seen.add(folder.id)
    path.push(folder.name)
    const parent: string = folder.parent
    folder = folders.find(f => f.id === parent)
  }
  return path.reverse().join(' / ')
}

export type Filters = { category?:string; query?: string; kind?: string; format?: string; folder?: string; tags?: string[]; anyTag?: boolean; archive?: boolean }
const normalize = (s: string) => s.toLocaleLowerCase('ru').replaceAll('ё', 'е')
export function searchIndex(nodes: Entity[]) {
  const index = new MiniSearch({
    fields: ['name', 'role', 'terms', 'body'], processTerm: normalize,
    searchOptions: { prefix: true, combineWith: 'AND', boost: { name: 5, role: 2 } }
  })
  index.addAll(nodes.map(n => ({
    id: n.id, name: n.name, role: n.role,
    terms: [kinds[n.kind], n.category, n.file?.name, ...n.tags, ...Object.values(n.fields)].join(' '),
    body: n.description + ' ' + documentText(n.doc)
  })))
  return index
}

export function filterNodes(world: World, filters: Filters, index?: MiniSearch) {
  const { kind, format, folder, tags, archive, anyTag } = filters
  const query = filters.query?.trim()
  let list = Object.values(world.nodes)
  if (query) list = (index ?? searchIndex(list)).search(query).map(hit => world.nodes[hit.id])
  let ids: Set<string> | undefined
  if (folder) {
    const family = foldersUnder(world.folders, folder)
    ids = new Set(world.links.filter(l => family.has(l.parent)).map(l => l.target))
  }
  return list.filter(n => n && Boolean(n.archived) === Boolean(archive) &&
    (!filters.category || n.category===filters.category) && (!ids || ids.has(n.id)) && (!kind || n.kind === kind) &&
    (!format || resourceType(n) === format) &&
    (!tags?.length || (anyTag ? tags.some(t => n.tags.includes(t)) : tags.every(t => n.tags.includes(t)))))
}
