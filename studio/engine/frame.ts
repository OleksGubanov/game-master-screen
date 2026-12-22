import { active, allowed, visible, locate, home, type Book, type Camera, type Pos } from '../data/model'
export type PublicActor = { name: string; photo: string }
export type Frame = {
  kind: 'map' | 'image' | 'video' | 'text'
  source: string
  title: string
  src: string
  roster: PublicActor[]
  tokens: (Pos & { photo: string })[]
  fog: (Pos & { w: number; h: number })[]
  camera: Camera
  follow: boolean
  fill: boolean
  grid: boolean
}
export function still(kind: Frame['kind'], title: string, src = '', source = ''): Frame {
  return {
    kind,
    title,
    src,
    source,
    roster: [],
    tokens: [],
    fog: [],
    camera: home,
    follow: false,
    fill: false,
    grid: false,
  }
}
export function project(b: Book): Frame {
  const { v, r, cam, party } = active(b),
    url = (id: string) => allowed(b.world, id)?.src || ''
  const f = still('map', v.name, url(v.image), v.id)
  f.fill = b.output.fill
  f.grid = v.grid
  f.follow = b.output.follow
  f.camera = f.follow ? cam : home
  for (const p of v.points) {
    const a = party.find((x) => x.id === p.actor)
    if (!visible(p, r) || (p.actor && !a)) continue
    const { x, y } = locate(p, r)
    f.tokens.push({ x, y, photo: a ? url(a.photo) : '' })
    if (a && b.output.roster) f.roster.push({ name: a.name, photo: url(a.photo) })
  }
  f.fog = r.fog[v.id] || []
  return f
}
