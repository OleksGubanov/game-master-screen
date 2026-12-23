import { inside, masks, layerList, geometry, revealed } from './layers'
import {
  active,
  type Composition,
  type Geometry,
  allowed,
  visible,
  locate,
  home,
  type Book,
  type Camera,
  type Pos,
} from '../data/model'
export type PublicActor = { name: string; photo: string }
export type Frame = {
  kind: 'map' | 'image' | 'video' | 'text'
  source: string
  title: string
  src: string
  roster: PublicActor[]
  tokens: (Pos & { photo: string })[]
  fog: Geometry[]
  ink: (Geometry & { color: string })[]
  plan?: Composition
  media?: Record<string, { src: string; video: boolean }>
  cast?: PublicActor[]
  background?: string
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
    ink: [],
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
  f.background = v.image
  f.fog = masks(v, r)
  f.ink = layerList(v, r)
    .filter((x) => x.kind === 'ink' && revealed(x, r))
    .map((x) => ({ ...geometry(x), color: x.color }))
  f.fill = b.output.fill
  f.grid = v.grid
  f.follow = b.output.follow
  f.camera = f.follow ? cam : home
  for (const p of v.points) {
    const a = party.find((x) => x.id === p.actor)
    if (!visible(p, r) || (p.actor && !a)) continue
    const { x, y } = locate(p, r)
    if (f.fog.some((zone) => inside({ x, y }, zone))) continue
    f.tokens.push({ x, y, photo: a ? url(a.photo) : '' })
    if (a && b.output.roster) f.roster.push({ name: a.name, photo: url(a.photo) })
  }

  return f
}

export function zones(t: Composition): Extract<Composition, { kind: string }>[] {
  return 'kind' in t ? [t] : [...zones(t.a), ...zones(t.b)]
}
export function hasMap(f: Frame | undefined, id: string) {
  return (
    !!f &&
    f.kind === 'map' &&
    f.source === id &&
    (!f.plan || zones(f.plan).some((x) => x.kind === 'map'))
  )
}
export function compose(b: Book, plan: Composition, base = project(b)): Frame {
  const frame = { ...base, plan, media: {} as NonNullable<Frame['media']>, cast: base.roster }
  for (const z of zones(plan)) {
    if (z.kind !== 'asset' || !z.asset) continue
    const a = allowed(b.world, z.asset)
    if (a && a.kind !== 'audio') frame.media[z.id] = { src: a.src, video: a.kind === 'video' }
  }
  if (!base.roster.length) {
    const withCast = project({ ...b, output: { ...b.output, roster: true } })
    frame.cast = withCast.roster
  }
  frame.roster = []
  return frame
}
// Rebuild old slots with current permissions and masks, retaining the chosen camera and crop.
export function refresh(b: Book, old: Frame): Frame | undefined {
  if (old.kind === 'text') return old
  if (old.kind !== 'map') return allowed(b.world, old.source)?.src === old.src ? old : undefined
  const s = b.world.scenes.find((s) =>
    s.views.some((v) => v.id === old.source && v.image === old.background),
  )
  if (!s) return
  const selected = {
    ...b,
    desk: { ...b.desk, view: { ...b.desk.view, [s.id]: old.source } },
    runs: b.runs.map((r) => (r.id === b.current ? { ...r, scene: s.id } : r)),
  }
  const f = project(selected)
  if (old.src !== f.src) return
  f.fill = old.fill
  f.follow = old.follow
  f.camera = old.follow ? active(selected).cam : old.camera
  return old.plan ? compose(selected, old.plan, f) : f
}
