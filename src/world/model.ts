import { z } from 'zod'

const id = z.uuid()
const text = z.string()
const point = z.object({ x: z.number(), y: z.number() })
export type Point = z.infer<typeof point>
export const fogSchema = point.extend({ w: z.int().positive(), h: z.int().positive(), cover: z.boolean() })
export type Fog = z.infer<typeof fogSchema>
const mark = point.extend({ id, title: text, hint: text, ref: id.optional(), seen: z.boolean() })
export type Mark = z.infer<typeof mark>
const token = z.object({
  visible: z.boolean(),
  public: z.boolean(),
  size: z.number().min(0.25).max(12),
  portrait: z.boolean(),
})
export type Token = z.infer<typeof token>
export const privateToken: Token = { visible: true, public: false, size: 1, portrait: true }
const note = z.array(z.union([text, z.object({ id, edge: id })]))
export type Note = z.infer<typeof note>

const common = z.object({
  id,
  title: text,
  roles: text,
  tags: text,
  archived: z.boolean(),
  image: id.optional(),
  fields: z.array(z.object({ id, name: text, value: text })),
  note,
})
export const nodeSchema = z.discriminatedUnion('kind', [
  common.extend({
    kind: z.literal('creature'),
    hp: z.number(),
    maxHp: z.number().positive(),
    conditions: text,
  }),
  common.extend({ kind: z.literal('item'), bag: z.boolean() }),
  common.extend({ kind: z.literal('group') }),
  common.extend({ kind: z.literal('material'), publicText: text, privateText: text }),
  common.extend({ kind: z.literal('canvas'), blocks: z.array(z.object({ id, target: id })) }),
  common.extend({ kind: z.literal('campaign') }),
  common.extend({ kind: z.literal('adventure') }),
  common.extend({
    kind: z.literal('zone'),
    cols: z.int().min(2).max(200),
    rows: z.int().min(2).max(200),
    scale: z.number().positive(),
    snap: z.boolean(),
    grid: z.boolean(),
  }),
  common.extend({
    kind: z.literal('map'),
    zone: id,
    tokens: z.record(id, token),
    marks: z.array(mark),
    fog: z.array(fogSchema),
  }),
  common.extend({ kind: z.literal('image'), mime: z.enum(['image/png', 'image/jpeg', 'image/webp']) }),
])
export type Entity = z.infer<typeof nodeSchema>
export type Kind = Entity['kind']
export type Of<K extends Kind> = Extract<Entity, { kind: K }>
export const kinds: Record<Kind, string> = {
  material: 'Материал',
  creature: 'Существо',
  item: 'Предмет',
  group: 'Группа',
  canvas: 'Полотно',
  zone: 'Зона',
  map: 'Карта',
  adventure: 'Приключение',
  campaign: 'Кампания',
  image: 'Изображение',
}
export const keys = Object.keys(kinds) as Kind[]

const ends = z.object({ id, a: id, b: id })
const edgeSchema = z.discriminatedUnion('kind', [
  ends.extend({
    kind: z.literal('relation'),
    role: text.trim().min(1),
    planned: z.boolean(),
    mutual: z.boolean(),
  }),
  ends.extend({ kind: z.literal('located'), point: point.optional() }),
  ends.extend({
    kind: z.literal('gate'),
    from: point,
    to: point,
    discovered: z.boolean(),
    open: z.boolean(),
    show: z.boolean(),
  }),
])
export type Edge = z.infer<typeof edgeSchema>
export type Relation = Extract<Edge, { kind: 'relation' }>
export type Located = Extract<Edge, { kind: 'located' }>
export type Gate = Extract<Edge, { kind: 'gate' }>

const session = z.object({
  id,
  number: z.int().positive(),
  title: text,
  status: z.enum(['active', 'paused', 'ended', 'cancelled']),
})
export type Session = z.infer<typeof session>
const entry = z.object({ id, parent: id.optional(), title: text, target: id.optional() })
export type Entry = z.infer<typeof entry>
export const worldSchema = z.object({
  id,
  title: text.trim().min(1),
  nodes: z.record(id, nodeSchema),
  edges: z.record(id, edgeSchema),
  tree: z.array(entry),
  sessions: z.array(session),
})
export type World = z.infer<typeof worldSchema>
export const uid = () => crypto.randomUUID()
export const emptyWorld = (title: string): World => ({
  id: uid(),
  title,
  nodes: {},
  edges: {},
  tree: [],
  sessions: [],
})
export function nameOf(node?: Entity) {
  if (!node) return 'Без адреса'
  const teaser =
    node.kind === 'material' ? node.note.find((part) => typeof part === 'string' && part.trim()) : undefined
  return (
    node.title.trim() ||
    (typeof teaser === 'string' && teaser.trim().split('\n')[0].slice(0, 56)) ||
    kinds[node.kind]
  )
}
export const physical = (n: Entity) => ['creature', 'group', 'item'].includes(n.kind)
export const container = (n: Entity) =>
  n.kind === 'creature' || n.kind === 'group' || (n.kind === 'item' && n.bag)
export function requireThat(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message)
}
export function nodeOf<K extends Kind>(w: World, id: string, kind: K): Of<K> {
  const n = w.nodes[id]
  requireThat(n?.kind === kind, 'Объект недоступен')
  return n as Of<K>
}
export function edgeOf<K extends Edge['kind']>(w: World, id: string, kind: K) {
  const e = w.edges[id]
  requireThat(e?.kind === kind, 'Связь недоступна')
  return e as Extract<Edge, { kind: K }>
}
