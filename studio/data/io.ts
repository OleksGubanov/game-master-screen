import { zipSync, unzipSync, strFromU8, strToU8 } from 'fflate'
import { z } from 'zod'
import { active, makeScene, makeView, uid, clamp, type Book, type Tree, type Asset } from './model'
import { createBook } from './demo'

const id = z
  .string()
  .regex(/^[\w-]+$/)
  .refine((k) => !(k in Object.prototype))
const n = z.number(),
  s = z.string(),
  bool = z.boolean(),
  unit = n.min(0).max(1),
  xy = z.object({ x: unit, y: unit }),
  base = z.object({ id, name: s })
const tree: z.ZodType<Tree> = z.lazy(() =>
  z.union([
    z.object({
      id,
      type: z.enum([
        'story',
        'map',
        'party',
        'journal',
        'files',
        'dice',
        'output',
        'audio',
        'index',
        'card',
      ]),
    }),
    z.object({ id, axis: z.enum(['x', 'y']), ratio: unit, a: tree, b: tree }),
  ]),
)
const asset = base.extend({
  private: bool.optional(),
  kind: z.enum(['audio', 'video', 'image']),
  folder: s,
  src: s.regex(
    /^(?:data:(?:image\/(?:png|jpeg|gif|webp)|audio\/[\w.+-]+|video\/[\w.+-]+);base64,[A-Za-z0-9+/=]+)?$/,
  ),
})
const file = z.object({
  world: base.extend({
    actors: base.extend({ role: s, photo: s, hp: n, ac: n, bonus: n, bio: s }).array(),
    assets: asset.array(),
    tags: s.array(),
    scenes: base
      .extend({
        art: s,
        actors: id.array(),
        sounds: id.array(),
        blocks: z
          .object({
            id,
            kind: z.enum(['text', 'secret', 'read', 'check']),
            text: s,
            title: s,
            point: id.optional(),
            collection: s.optional(),
            dc: n.optional(),
          })
          .array(),
        views: base
          .extend({
            image: s,
            grid: bool,
            points: xy
              .extend({
                id,
                name: s,
                note: s,
                collection: s.optional(),
                tags: s.array(),
                actor: id.optional(),
                to: id.optional(),
                visible: bool,
              })
              .array(),
          })
          .array()
          .min(1),
      })
      .array()
      .min(1),
  }),
  runs: base
    .extend({
      scene: id,
      marks: z.record(id, s),
      hp: z.record(id, n),
      positions: z.record(id, xy),
      visible: z.record(id, bool),
      cast: z.record(id, id.array()).optional(),
      draft: s.optional(),
      notes: z.object({ id, time: s, scene: s, text: s }).array(),
      turn: s,
      round: n,
      rolls: base.extend({ time: s, values: n.array(), modifier: n, total: n }).array(),
      initiative: z.record(id, n),
      items: z.record(id, s),
      fog: z.record(id, xy.extend({ w: unit, h: unit }).array()),
    })
    .array()
    .min(1),
  current: id,
  desk: z.object({
    active: id,
    layouts: base
      .extend({
        tree,
        tools: z.enum(['display', 'sound', 'roll', 'time', 'actions']).array(),
        height: n,
        widths: z.record(id, n).optional(),
      })
      .array()
      .min(1),
    view: z.record(id, s),
    cameras: z.record(id, xy.extend({ zoom: n.min(1).max(8) })),
    reader: n.min(13).max(30),
    dice: z.object({
      count: n.int().min(1).max(40),
      modifier: n,
      mode: z.enum(['обычно', 'преимущество', 'помеха']),
    }),
    presets: base
      .omit({ id: true })
      .extend({ count: n.int().min(1).max(40), modifier: n, sides: n.positive() })
      .array(),
  }),
  mix: z.object({
    channels: base.extend({ gain: unit }).array(),
    routing: z.record(id, id),
    folders: z.record(s, id),
    volume: unit,
  }),
  output: z.object({ roster: bool, follow: bool, fill: bool }),
})
export function pack(b: Book) {
  const parts: Record<string, Uint8Array> = { format: strToU8('shirma-studio/1') }
  for (const [key, v] of Object.entries(b)) parts[key + '.json'] = strToU8(JSON.stringify(v))
  const url = URL.createObjectURL(new Blob([new Uint8Array(zipSync(parts, { level: 1 }))]))
  const a = document.createElement('a')
  a.href = url
  a.download = b.world.name + '.gmsdesk'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
export const dataURL = (f: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(f)
  })
export async function media(f: File, folder: string): Promise<Asset> {
  return asset.parse({
    id: uid(),
    name: f.name,
    src: await dataURL(f),
    folder,
    kind: f.type.split('/')[0],
  })
}
export async function unpack(f: File): Promise<Book> {
  let size = 0,
    count = 0
  if (f.size > 150 * 1024 ** 2) throw Error('Слишком большой архив')
  const files = unzipSync(new Uint8Array(await f.arrayBuffer()), {
    filter(e) {
      if ((size += e.originalSize) > 300 * 1024 ** 2 || ++count > 5000)
        throw Error('Превышен размер проекта')
      return true
    },
  })
  const read = (p: string) => JSON.parse(strFromU8(files[p]).replace(/^\uFEFF/, ''))
  const manifest = Object.keys(files).find((k) => k.split('/').at(-1) === 'Приключение.json')
  let result: unknown
  if (manifest) {
    // Import a copy of authored material. Do not reuse IDs from external files.
    const base = manifest.slice(0, -'Приключение.json'.length),
      m = read(manifest)
    if (m.format !== 1) throw Error('Нужен формат 1')
    const b = createBook(String(m.title || 'Импорт')),
      w = b.world
    async function picture(path: string, src: string, name: string) {
      if (!src) return ''
      const key = base + path.slice(0, path.lastIndexOf('/') + 1) + src
      const ext = src.toLowerCase().split('.').pop()
      if (!files[key] || !['png', 'webp', 'jpg', 'jpeg'].includes(ext!)) return ''
      const id = uid()
      w.assets.push({
        id,
        kind: 'image',
        name,
        folder: 'Из приключения',
        src: await dataURL(
          new Blob([new Uint8Array(files[key])], { type: 'image/' + (ext === 'jpg' ? 'jpeg' : ext) }),
        ),
      })
      return id
    }
    const people = new Map<string, string>()
    for (const a of read(base + m.actors)) {
      const id = uid()
      people.set(a.id, id)
      w.actors.push({
        id,
        name: a.name,
        role: a.player ? 'Герой' : 'Персонаж',
        photo: await picture(m.actors, a.portrait, a.name),
        hp: a.hp ?? 10,
        ac: a.ac ?? 10,
        bonus: 0,
        bio: '',
      })
    }
    const sections = new Map<string, string>()
    for (const deck of m.decks || [])
      for (const section of read(base + deck).sections) {
        const folder = 'Карточки / ' + section.title
        sections.set(section.id, folder)
        for (const card of section.cards) {
          const id = await picture(deck, card.image, card.title)
          const a = w.assets.find((x) => x.id === id)
          if (a) {
            a.folder = folder
            a.private = card.public !== true || !!card.for
          }
        }
      }
    const maps = read(base + m.maps)
    w.scenes = []
    for (const page of read(base + m.pages)) {
      const scene = makeScene(page.title)
      scene.actors = (m.director?.pages?.[page.id]?.cast || [...people.keys()])
        .map((id: string) => people.get(id))
        .filter(Boolean)
      for (const block of page.blocks)
        scene.blocks.push({
          id: uid(),
          title: block.title || '',
          collection: sections.get(block.open),
          text: block.text || '',
          kind: block.type === 'read' ? 'read' : block.type === 'note' ? 'secret' : 'text',
        })
      scene.views = []
      for (const map of maps)
        if (
          map.id === page.map ||
          map.page === page.id ||
          m.director?.maps?.[map.id]?.scene === page.id
        ) {
          const v = makeView(map.name, await picture(m.maps, map.image, map.name))
          for (const p of map.points || [])
            v.points.push({
              id: uid(),
              name: p.title || 'Точка',
              collection: sections.get(p.open),
              x: clamp(p.x / 100),
              y: clamp(p.y / 100),
              visible: false,
              tags: [],
              note: '',
            })
          if (map.id === page.map) scene.views.unshift(v)
          else scene.views.push(v)
        }
      if (!scene.views.length) scene.views.push(makeView())
      w.scenes.push(scene)
    }

    b.runs[0].scene = w.scenes[0].id
    result = b
  } else {
    if (!files.format || strFromU8(files.format) !== 'shirma-studio/1') throw Error('Неизвестный формат')
    result = Object.fromEntries(Object.keys(file.shape).map((key) => [key, read(key + '.json')]))
  }
  const b = file.parse(result)
  if (!b.desk.layouts.some((l) => l.id === b.desk.active) || !b.runs.some((r) => r.id === b.current))
    throw Error('Не найдена партия или раскладка')
  if (!b.runs.every((r) => b.world.scenes.some((s) => s.id === r.scene)) || !active(b).layout)
    throw Error('Нарушены связи')
  b.world.id = uid()
  return b
}

const db = new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open('shirma-studio-1', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('projects')
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})

const blocks = ['world', 'runs', 'current', 'desk', 'mix', 'output'] as const
let stored: Book | undefined
export async function load(id = localStorage.getItem('studio-id')): Promise<Book | undefined> {
  if (!id) return
  const tx = (await db).transaction('projects'),
    table = tx.objectStore('projects')
  const req = blocks.map((key) => table.get([id, key]))
  return new Promise((resolve, reject) => {
    tx.oncomplete = () =>
      resolve(
        req[0].result
          ? (Object.fromEntries(blocks.map((key, i) => [key, req[i].result])) as Book)
          : undefined,
      )
    tx.onabort = () => reject(tx.error)
  })
}
export async function save(b: Book) {
  const tx = (await db).transaction('projects', 'readwrite'),
    table = tx.objectStore('projects')
  for (const key of blocks)
    if (b.world.id !== stored?.world.id || stored[key] !== b[key]) table.put(b[key], [b.world.id, key])
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
  stored = b
  localStorage.setItem('studio-id', b.world.id)
  localStorage.setItem('studio-book:' + b.world.id, b.world.name)
}
export const library = () =>
  Object.keys(localStorage)
    .filter((k) => k.startsWith('studio-book:'))
    .map((k) => [k.slice(12), localStorage.getItem(k)!])
