import type { Catalog, Shelf } from './catalog'
export const uid = () => crypto.randomUUID()
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n))
export type Area =
  | 'story'
  | 'map'
  | 'party'
  | 'journal'
  | 'files'
  | 'dice'
  | 'output'
  | 'audio'
  | 'index'
  | 'card'
  | 'music'
export type Tool = 'display' | 'sound' | 'roll' | 'time' | 'actions'
export type Tree =
  { id: string; type: Area } | { id: string; axis: 'x' | 'y'; ratio: number; a: Tree; b: Tree }
export const pane = (type: Area): Tree => ({ id: uid(), type })
export const split = (a: Tree, b: Tree, ratio = 0.5, axis: 'x' | 'y' = 'x'): Tree => ({
  id: uid(),
  axis,
  ratio,
  a,
  b,
})
export const leaves = (t: Tree): Extract<Tree, { type: Area }>[] =>
  'type' in t ? [t] : [...leaves(t.a), ...leaves(t.b)]
export function replace(tree: Tree, id: string, fn: (n: Tree) => Tree): Tree {
  if (tree.id === id) return fn(tree)
  if ('type' in tree) return tree
  return { ...tree, a: replace(tree.a, id, fn), b: replace(tree.b, id, fn) }
}
export function remove(t: Tree, id: string): Tree {
  if ('type' in t) return t
  if (t.a.id === id) return t.b
  if (t.b.id === id) return t.a
  return { ...t, a: remove(t.a, id), b: remove(t.b, id) }
}
export type Layout = {
  id: string
  name: string
  tree: Tree
  tools: Tool[]
  height: number
  widths?: Partial<Record<Tool, number>>
}
export type Pos = { x: number; y: number }
export type Camera = Pos & { zoom: number }
export const home: Camera = { x: 0.5, y: 0.5, zoom: 1 }
export type Point = Pos & {
  id: string
  name: string
  note: string
  collection?: string
  collectionId?: string
  tags: string[]
  token?: boolean
  image?: string
  actor?: string
  to?: string
  visible: boolean
}
export type Shape = 'rect' | 'ellipse' | 'polygon' | 'free' | 'line' | 'arrow'
export type Geometry = { shape: Shape; path: Pos[] }
export type Layer = Geometry & {
  id: string
  name: string
  kind: 'fog' | 'ink'
  color: string
  visible: boolean
  shortcut?: number
}
export type Composition =
  | { id: string; kind: 'map' | 'cast' | 'asset' | 'blank'; asset?: string; fill?: boolean }
  | { id: string; axis: 'x' | 'y'; ratio: number; a: Composition; b: Composition }
export type Grid = { type:'square'|'flat'|'pointy'; size:number; x:number; y:number; color:string; opacity:number; width:number; snap:boolean; players:boolean }
export type Labels = { name:boolean; hp:boolean; bar:boolean; states:boolean }
export type View = {
  mesh?:Grid
  labels?:{master:Labels; players:Labels}
  layers?: Layer[]
  id: string
  name: string
  image: string
  points: Point[]
  grid: boolean
}
export type Block = {
  id: string
  kind: 'read' | 'secret' | 'check' | 'text'
  text: string
  title: string
  point?: string
  collection?: string
  collectionId?: string
  dc?: number
}
export type Scene = {
  id: string
  name: string
  art: string
  blocks: Block[]
  views: View[]
  actors: string[]
  sounds: string[]
  stage?: Composition
  playlist?: string
}
export type Actor = {
  id: string
  name: string
  role: string
  photo: string
  hp: number
  ac: number
  bonus: number
  bio: string
}
export type Asset = {
  id: string
  name: string
  src: string
  kind: 'image' | 'video' | 'audio'
  folder: string
  folderId?: string
  parents?: string[]
  tags?: string[]
  revision?:string
  binary?: Blob
  private?: boolean
}
export type World = {
  id: string
  name: string
  scenes: Scene[]
  actors: Actor[]
  catalog: Catalog
  assets: Asset[]
  tags: string[]
}
export type Roll = {
  id: string
  time: string
  name: string
  values: number[]
  modifier: number
  total: number
}
export type Note = { id: string; time: string; scene: string; text: string }
export type Run = {
  id: string
  name: string
  scene: string
  marks: Record<string, string>
  removed?: Record<string,boolean>
  conditions?: Record<string,string>
  hp: Record<string, number>
  positions: Record<string, Pos>
  visible: Record<string, boolean>
  cast?: Record<string, string[]>
  draft?: string
  notes: Note[]
  turn: string
  round: number
  rolls: Roll[]
  initiative: Record<string, number>
  items: Record<string, string>
  layers?: Record<string, Layer[]>
  fog: Record<string, (Pos & { w: number; h: number })[]>
}
export type Desk = {
  shelves?: Shelf[]
  active: string
  layouts: Layout[]
  view: Record<string, string>
  cameras: Record<string, Camera>
  reader: number
  dice: { count: number; modifier: number; mode: 'обычно' | 'преимущество' | 'помеха' }
  presets: { name: string; sides: number; count: number; modifier: number }[]
}
export type Mixer = {
  muted?: string[]
  lists?: { id: string; name: string; tracks: string[] }[]
  repeat?: 'all' | 'one' | 'none'
  channels: { id: string; name: string; gain: number }[]
  routing: Record<string, string>
  folders: Record<string, string>
  volume: number
}
export type Output = { roster: boolean; follow: boolean; fill: boolean }
export type Book = { world: World; runs: Run[]; current: string; desk: Desk; mix: Mixer; output: Output }
export const allowed = (w: World, id: string) => {
  const a = asset(w, id)
  return a && !a.private ? a : undefined
}
export function newRun(scene: string, name: string): Run {
  return {
    id: uid(),
    name,
    scene,
    marks: {},
    hp: {},
    positions: {},
    visible: {},
    notes: [],
    turn: '',
    round: 0,
    rolls: [],
    initiative: {},
    items: {},
    fog: {},
  }
}
export function active(b: Book) {
  const r = b.runs.find((x) => x.id === b.current)!
  const s = b.world.scenes.find((x) => x.id === r.scene)!
  const v = s.views.find((x) => x.id === b.desk.view[s.id]) || s.views[0]
  const layout = b.desk.layouts.find((l) => l.id === b.desk.active)!
  const party = (r.cast?.[s.id] ?? s.actors)
    .map((id) => b.world.actors.find((x) => x.id === id)!)
    .filter(Boolean)
    .sort((a, b) => (r.initiative[b.id] ?? 0) - (r.initiative[a.id] ?? 0))
  return { r, s, v, layout, party, cam: b.desk.cameras[v.id] || home }
}
export const locate = (p: Point, r: Run) => r.positions[p.id] || p
export const visible = (p: Point, r: Run) => !r.removed?.[p.id] && (r.visible[p.id] ?? p.visible)
export const asset = (w: World, id: string) => w.assets.find((x) => x.id === id)
export function toss(
  sides: number,
  count: number,
  modifier: number,
  mode: Desk['dice']['mode'],
  name = '',
): Roll {
  const values = Array.from(
    { length: mode === 'обычно' ? count : 2 },
    () => 1 + Math.floor(Math.random() * sides),
  )
  const value =
    mode === 'обычно'
      ? values.reduce((a, b) => a + b, 0)
      : mode === 'преимущество'
        ? Math.max(...values)
        : Math.min(...values)
  return {
    id: uid(),
    time: stamp(),
    name: [name, values.length + 'd' + sides, mode === 'обычно' ? '' : mode].filter(Boolean).join(' · '),
    values,
    modifier,
    total: value + modifier,
  }
}
export const stamp = () => new Date().toLocaleTimeString('ru-RU')
export const makeView = (name = 'Главный вид', image = ''): View => ({
  id: uid(),
  name,
  image,
  points: [],
  grid: false,
})
export const makeScene = (name: string): Scene => ({
  id: uid(),
  name,
  art: '',
  blocks: [],
  views: [makeView()],
  actors: [],
  sounds: [],
})
export function channel(m: Mixer, a: Asset) {
  if (m.routing[a.id]) return m.routing[a.id]
  const path = a.parents ? [...a.parents] : a.folder.split(' / ')
  while (path.length) {
    const k = a.parents ? path.at(-1)! : path.join(' / ')
    if (Object.hasOwn(m.folders, k)) return m.folders[k]
    path.pop()
  }
  return a.kind === 'video' ? 'video' : 'fx'
}
