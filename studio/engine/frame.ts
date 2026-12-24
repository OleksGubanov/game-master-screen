import { gridOf } from './grid'
import { defaults } from './board'
import type { Grid, View, Point, Run, Actor } from '../data/model'
export type Badge = { name?: string; hp?: string; bar?: number; states?: string }
export function badge(v: View, r: Run, p: Point, a: Actor | undefined, side: 'master' | 'players') {
  const flags = (v.labels ?? defaults)[side]
  const result: Badge = {}
  if (flags.name) result.name = a?.name || p.name
  if (a) {
    const hp = r.hp[a.id] ?? a.hp
    if (flags.hp) result.hp = hp + ' / ' + a.hp
    if (flags.bar) result.bar = hp / a.hp
    if (flags.states && r.conditions?.[a.id]) result.states = r.conditions[a.id]
  }
  return Object.keys(result).length ? result : undefined
}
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
  tokens: (Pos & { photo: string; point: string; badge?: Badge })[]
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
  mesh?: Grid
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
    url = (id: string) => {
      const a = allowed(b.world, id)
      return a?.kind === 'image' ? a.src : ''
    }
  const f = still('map', v.name, url(v.image), v.id)
  f.background = v.image
  f.fog = masks(v, r)
  f.ink = layerList(v, r)
    .filter((x) => x.kind === 'ink' && revealed(x, r))
    .map((x) => ({ ...geometry(x), color: x.color }))
  f.fill = b.output.fill
  f.grid = v.mesh?.players ?? v.grid
  if (f.grid) f.mesh = { ...gridOf(v), snap: false }
  f.follow = b.output.follow
  f.camera = f.follow ? cam : home
  for (const p of v.points) {
    const a = party.find((x) => x.id === p.actor)
    if (!visible(p, r) || (p.actor && !a)) continue
    const { x, y } = locate(p, r)
    if (f.fog.some((zone) => inside({ x, y }, zone))) continue
    const label = badge(v, r, p, a, 'players')
    f.tokens.push({
      x,
      y,
      point: p.id,
      photo: url(a?.photo || p.image || ''),
      ...(label ? { badge: label } : {}),
    })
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
  const slots = zones(plan)
  for (const z of slots) {
    if (z.kind !== 'asset' || !z.asset) continue
    const a = allowed(b.world, z.asset)
    if (a?.src && a.kind !== 'audio') frame.media[z.id] = { src: a.src, video: a.kind === 'video' }
  }
  if (!base.roster.length) {
    const withCast = project({ ...b, output: { ...b.output, roster: true } })
    frame.cast = withCast.roster
  }
  // A file-only composition has no implicit map or roster. Otherwise changes
  // to invisible tokens could trip the history/paused-frame privacy guard.
  if (!slots.some((z) => z.kind === 'map')) {
    frame.src = ''
    frame.background = undefined
    frame.tokens = []
    frame.fog = []
    frame.ink = []
    if (!slots.some((z) => z.kind === 'cast')) frame.cast = []
  }
  frame.roster = []
  return frame
}
// Rebuild old slots with current permissions and masks, retaining the chosen camera and crop.
export function refresh(b: Book, old: Frame): Frame | undefined {
  if (old.kind === 'text') return old
  if (old.kind !== 'map')
    return old.src && allowed(b.world, old.source)?.src === old.src ? old : undefined
  const usesMap = hasMap(old, old.source)
  const s = b.world.scenes.find((s) =>
    s.views.some((v) => v.id === old.source && (!usesMap || v.image === old.background)),
  )
  if (!s) return
  const selected = {
    ...b,
    desk: { ...b.desk, view: { ...b.desk.view, [s.id]: old.source } },
    runs: b.runs.map((r) => (r.id === b.current ? { ...r, scene: s.id } : r)),
  }
  const f = project(selected)
  if (usesMap && ((old.background && !f.src) || old.src !== f.src)) return
  f.fill = old.fill
  f.follow = old.follow
  f.camera = old.follow ? active(selected).cam : old.camera
  return old.plan ? compose(selected, old.plan, f) : f
}

// A frozen picture may keep old positions, but cannot retain withdrawn sources,
// names, ink or tokens. Reversing the comparison detects expansion on undo.
export function permitted(picture: Frame, permissions: Frame) {
  const includes = (items: PublicActor[], allowed: PublicActor[]) =>
    items.every((a) => allowed.some((x) => a.name === x.name && a.photo === x.photo))
  return (
    picture.src === permissions.src &&
    (!picture.grid || permissions.grid) &&
    permissions.fog.every((mask) =>
      picture.fog.some(
        (old) => mask.shape === old.shape && JSON.stringify(mask.path) === JSON.stringify(old.path),
      ),
    ) &&
    picture.tokens.every((t) =>
      permissions.tokens.some(
        (x) =>
          x.point === t.point &&
          x.photo === t.photo &&
          JSON.stringify(x.badge) === JSON.stringify(t.badge),
      ),
    ) &&
    picture.ink.every((line) =>
      permissions.ink.some((x) => x.shape === line.shape && x.path === line.path),
    ) &&
    includes(picture.roster, permissions.roster) &&
    includes(picture.cast ?? [], permissions.cast ?? []) &&
    Object.entries(picture.media ?? {}).every(
      ([key, item]) => permissions.media?.[key]?.src === item.src,
    )
  )
}

export function affected(old: Book, b: Book, frame: Frame) {
  if (frame.kind === 'text') return false
  if (old.world.assets !== b.world.assets) {
    // Metadata edits do not resend the public picture. Check permissions and
    // payloads separately, including sources that become available again.
    const allowedFiles = (book: Book) =>
      new Map(book.world.assets.filter((a) => !a.private).map((a) => [a.id, a.src]))
    const before = allowedFiles(old),
      after = allowedFiles(b)
    const referenced = new Set([
      frame.source,
      frame.background,
      ...(frame.plan ? zones(frame.plan).map((z) => z.asset) : []),
    ])
    if (frame.kind === 'map') for (const a of b.world.actors) referenced.add(a.photo)
    if (frame.kind === 'map')
      for (const s of b.world.scenes)
        for (const v of s.views)
          if (v.id === frame.source) for (const p of v.points) referenced.add(p.image)
    for (const id of referenced) if (id && before.get(id) !== after.get(id)) return true
  }
  if (frame.kind !== 'map') return false
  const { r, v } = active(b),
    prior = active(old).r
  const scene = b.world.scenes.find((s) => s.views.some((x) => x.id === frame.source))
  if (!scene) return true
  if (frame.plan && !zones(frame.plan).some((z) => z.kind === 'cast' || z.kind === 'map')) return false
  const was = old.world.scenes.find((s) => s.id === scene.id)
  if (
    old.world.actors !== b.world.actors ||
    was?.actors !== scene.actors ||
    prior.cast?.[scene.id] !== r.cast?.[scene.id]
  )
    return true
  const view = scene.views.find((x) => x.id === frame.source)!
  if (
    (view.labels &&
      (prior.hp !== r.hp || prior.conditions !== r.conditions) &&
      (view.labels.players.hp || view.labels.players.bar || view.labels.players.states)) ||
    view !== was?.views.find((x) => x.id === frame.source) ||
    prior.removed !== r.removed ||
    prior.layers?.[view.id] !== r.layers?.[view.id]
  )
    return true
  if (
    view === v &&
    (b.output !== old.output || (frame.follow && old.desk.cameras[v.id] !== b.desk.cameras[v.id]))
  )
    return true
  if (prior.visible === r.visible && prior.positions === r.positions) return false
  return [...view.points, ...layerList(view, r)].some(
    ({ id }) => prior.visible[id] !== r.visible[id] || prior.positions[id] !== r.positions[id],
  )
}
