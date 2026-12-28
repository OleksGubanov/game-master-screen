import { gridShapes } from './grid.mjs'
import { z } from 'zod'
import { validId, ensure, openStore, state, nodes, object, address, rootId } from './world.mjs'
import { locate } from './space.mjs'
const id = z.string().refine(validId),
  txt = z.string().max(8192),
  num = z.number().min(-1e7).max(1e7)
const positive = z.number().min(0.001).max(1e6),
  bool = z.boolean(),
  color = z.string().regex(/^#[\da-f]{6}$/i)
const point = z.object({ x: num, y: num }),
  clock = z.number().min(0).max(24)
const lightBody = z.object({ angle: num, alt: z.number().min(-90).max(90) })
export const lighting = z.object({
  enabled: bool,
  clock: bool,
  hour: clock,
  ambient: z.number().min(0).max(2),
  cloud: z.number().min(0).max(1),
  sun: lightBody,
  moon: lightBody,
  lamps: z
    .array(
      point.extend({
        id,
        height: positive,
        range: positive,
        color,
        enabled: bool.optional(),
        marker: bool.optional(),
        owner: id.optional(),
        strength: z.number().min(0).max(8).optional(),
        softness: z.number().min(0).max(1).optional(),
      }),
    )
    .max(64),
})
const origin = z.object({ mark: id, map: id })
const shape = z.object({
  kind: z.enum(['brush', 'rect', 'ellipse']),
  points: z.array(point).min(1).max(30000),
  radius: positive,
})
const ref = z.string().refine((v) => v.split('/').length === 2 && v.split('/').every(validId))
const fields = z.array(ref).max(200)
const style = z.object({
  color,
  frame: z.enum(['circle', 'square', 'diamond']),
  text: bool,
  fields,
  pulse: z.number().min(0).max(5).nullable(),
  nonzero: bool.optional(),
  image: id.nullable().optional(),
  scale: z.number().min(0.25).max(6).optional(),
  rotation: z.number().min(-360).max(360).optional(),
  order: num.optional(),
})
const mark = z.object({
  id,
  layer: id,
  kind: z.enum(['brush', 'line', 'rect', 'ellipse', 'text']),
  points: z
    .array(point.extend({ pressure: z.number().min(0).max(1).optional() }))
    .min(1)
    .max(30000),
  diameter: z.number().min(0.05).max(8).optional(),
  text: txt,
  color,
  public: bool,
  link: id.optional(),
})
export const terrain = z.object({
  source: id.nullable(),
  range: positive,
  edits: z.array(shape.extend({ value: num, mode: z.enum(['set', 'add', 'reset']) })),
})
const map = point.extend({
  id,
  title: txt,
  zone: id,
  image: id.nullable(),
  width: positive,
  ratio: z.number().min(0.02).max(50),
  public: bool,
  grid: point.extend({
    type: z.enum(gridShapes.map(([key]) => key)),
    size: positive,
    color: color.optional(),
    alpha: z.number().min(0).max(1).optional(),
    snap: bool,
    show: bool,
    public: bool,
  }),
  tokens: z.record(
    id,
    z.object({
      id,
      style: id,
      override: style.partial(),
      public: bool,
      fields,
      portrait: bool,
      locked: bool,
    }),
  ),
  layers: z
    .array(z.object({ id, title: txt, show: bool, public: bool, locked: bool.optional() }))
    .min(1),
  marks: z.array(mark),
  gates: z.array(
    z.object({
      id,
      title: txt,
      origin: origin.optional(),
      point,
      to: id,
      exit: point,
      available: bool,
      discovered: bool,
      public: bool,
    }),
  ),
  fog: z.object({
    cover: bool,
    strokes: z.array(shape.extend({ cover: bool })),
    los: point.extend({ range: positive, height: positive }).nullable(),
  }),
  terrain,
})
const world = z.object({
  hour: clock,
  zones: z.record(id, z.object({ id, title: txt, light: lighting })),
  maps: z.record(id, map),
  pulse: z.number().min(0).max(5),
  styles: z.record(id, style.extend({ id, title: txt })),
  parties: z.record(id, z.object({ id, title: txt, ids: z.array(id).min(1) })),
})
const addressType = z.union([
  point.strict().extend({ zone: id }),
  z.strictObject({ owner: id, kind: z.enum(['equipment', 'container']) }),
])
const camera = point.extend({ zoom: z.number().min(0.15).max(24) })
const context = z.object({
  map: id,
  cameras: z.record(id, camera),
  selection: z.array(id),
  section: txt,
  inspector: bool.optional(),
  tool: txt,
  layer: id.optional(),
  brush: positive.optional(),
  ink: color.optional(),
  inkDiameter: z.number().min(0.05).max(8).optional(),
  note: txt.optional(),
  height: num.optional(),
  mode: z.enum(['set', 'add', 'reset']).optional(),
  form: z.enum(['brush', 'ellipse', 'rect']).optional(),
  draft: z.object({ map: id, base: z.string(), light: lighting, terrain }).optional(),
})
const workspace = z.object({
  layout: z.string().optional(),
  contexts: z.record(z.string(), context).default({}),
  cards: z.record(z.string(), z.unknown()).default({}),
})
const file = z.string().regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/)
const bundle = z.object({
  format: z.literal(2),
  world: z.object({}).passthrough(),
  files: z.record(id, file),
  workspace,
  journal: z
    .array(
      z
        .object({
          eventId: id,
          transactionId: id,
          projectId: id,
          commandType: txt,
          targetIds: z.array(id),
          lane: z.enum(['data', 'layout']),
          timestamp: z.string(),
          information: z.array(z.object({ id, labels: z.array(z.string()) })).optional(),
        })
        .passthrough(),
    )
    .max(200),
})
function unique(items) {
  ensure(new Set(items.map((i) => i.id)).size === items.length, 'Повторный ID')
}
export function validate(s, files) {
  const w = state(s)
  ensure(s.get('nodes', rootId).secret && s.get('categories', 'none'), 'Нет служебных данных')
  world.parse(w)
  ensure(Object.keys(w.maps).length && w.styles.basic, 'Нет карт или оформления')
  for (const table of [w.maps, w.zones, w.styles, w.parties])
    for (const [key, v] of Object.entries(table)) ensure(key === v.id)
  const media = (k) => ensure(!k || files[k], 'Отсутствует растр')
  for (const v of Object.values(w.styles)) media(v.image)
  for (const z of Object.values(w.zones)) unique(z.light.lamps)
  for (const m of Object.values(w.maps)) {
    ensure(w.zones[m.zone], 'Зона отсутствует')
    media(m.image)
    media(m.terrain.source)
    unique([...m.layers, ...m.marks, ...m.gates])
    for (const shape of [...m.terrain.edits, ...m.fog.strokes, ...m.marks]) {
      if (['rect', 'line', 'ellipse'].includes(shape.kind))
        ensure(shape.points.length === 2, 'Требуются две опорные точки')
    }
    for (const a of m.marks) {
      ensure(
        m.layers.some((l) => l.id === a.layer),
        'Нет слоя',
      )
      if (a.link) object(s, a.link)
    }
    for (const g of m.gates) ensure(w.maps[g.to], 'Переход без цели')
    for (const [key, t] of Object.entries(m.tokens)) {
      ensure(key === t.id && w.styles[t.style], 'Нет шаблона токена')
      object(s, key)
      media(t.override.image)
    }
  }
  const members = new Set()
  for (const party of Object.values(w.parties))
    for (const key of party.ids) {
      object(s, key)
      ensure(!members.has(key), 'Участник в двух партиях')
      members.add(key)
    }
  for (const n of nodes(s)) {
    const p = address(n)
    if (!p) continue
    addressType.parse(p)
    if (p.zone) ensure(w.zones[p.zone], 'Адрес вне мира')
    locate(s, n.id)
  }
}
export function pack(s, files = {}, workspace = {}) {
  return {
    format: 2,
    world: s.snapshot(),
    journal: structuredClone(s.journal),
    files: { ...files },
    workspace: structuredClone(workspace),
  }
}
export function unpack(input, checkBindings) {
  const data = structuredClone(input)
  // Draft format 1 had no workspace or event log. Never patch the input.
  if (data.format === 1) {
    data.format = 2
    data.workspace = {}
    data.journal = []
  }
  const saved = bundle.parse(data)
  ensure(
    saved.journal.every((item) => item.projectId === saved.world.projectId),
    'Чужой журнал',
  )
  const store = openStore(saved.world, {
    journal: saved.journal,
    permit(type, c, meta) {
      if (c.id === rootId && (meta.undoOf || meta.redoOf)) {
        const w = c.after.workspace
        if (w.table && checkBindings) checkBindings(w.table, saved.files)
        const exists = (id) => !id || Object.hasOwn(saved.files, id)
        ensure(
          Object.values(w.maps).every(
            (m) =>
              exists(m.image) &&
              exists(m.terrain.source) &&
              Object.values(m.tokens).every((t) => exists(t.override.image)),
          ) && Object.values(w.styles).every((t) => exists(t.image)),
          'Файл карты был удалён',
        )
      }
      return true
    },
  })
  validate(store, saved.files)
  for (const ctx of Object.values(saved.workspace.contexts)) {
    if (ctx.draft) {
      ensure(ctx.draft.map === ctx.map, 'Черновик другой карты')
      const source = ctx.draft.terrain.source
      ensure(!source || saved.files[source], 'Растр черновика отсутствует')
    }
  }
  return { store, files: saved.files, workspace: saved.workspace }
}
