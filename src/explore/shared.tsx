import { useMemo } from 'react'
import { ArrowUpRight, AudioLines, BookOpen, Box, CircleUserRound, Compass, File, FileText, Flag, Group, Image, Layers, Map, MapPin, Search, Users, type LucideIcon } from 'lucide-react'
import { kinds, type Entity, type Kind } from '../domain/types'
import type { PanelProps } from '../panel'
import { filterNodes, folderName, resourceType, searchIndex, type Filters } from './data'

const icons: Record<Kind, LucideIcon> = {
  person: CircleUserRound, item: Box, zone: Compass, map: Map, note: BookOpen,
  clue: Search, asset: File, card: Layers, point: MapPin, party: Users,
  group: Group, event: Flag, other: FileText,
}
export function Glyph({ node, size = 15 }: { node: Entity; size?: number }) {
  const type = resourceType(node)
  const Icon = type === 'image' ? Image : type === 'audio' ? AudioLines : icons[node.kind] ?? File
  return <Icon size={size} aria-label={kinds[node.kind]} />
}
export function navigate(p: PanelProps, n: Entity) {
  p.select(n.id)
  const editor = n.kind === 'note' ? 'note' : n.kind === 'zone' || n.kind === 'map' ? 'map' :
    n.kind === 'card' ? 'card' : n.kind === 'asset' ? 'library' : 'inspector'
  p.open(editor, n.id)
}
export function useResults(p: PanelProps, filters: Filters) {
  const enabled = !!filters.query?.trim()
  const index = useMemo(() => enabled ? searchIndex(Object.values(p.world.nodes)) : undefined, [enabled, p.world.nodes])
  return filterNodes(p.world, filters, index)
}
export function KindOptions() {
  return Object.entries(kinds).map(([key, title]) => <option key={key} value={key}>{title}</option>)
}
export function FolderOptions({ p }: { p: PanelProps }) {
  return p.world.folders.map(f => <option key={f.id} value={f.id}>{folderName(p.world.folders, f.id)}</option>)
}
export function Inspect({ p, node }: { p: PanelProps; node: Entity }) {
  return <button title="Открыть свойства" onClick={() => { p.select(node.id); p.open('inspector', node.id) }}><ArrowUpRight size={15}/> Свойства</button>
}
export function SearchInput({ query, change, title = 'Поиск', focus }: {
  query: string; change: (value: string) => void; title?: string; focus?: boolean
}) {
  return <label className="ex-search"><Search size={14}/>
    <input aria-label={title} autoFocus={focus} type="search" placeholder={title} value={query || ''} onChange={e => change(e.target.value)}/>
  </label>
}
