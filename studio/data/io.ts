import { fields, groups, modes, orders, newCatalog } from './catalog'
import { checkLinks, InvalidBook } from './integrity'
import { log } from '../engine/diagnostics'
import { Zip, ZipPassThrough, unzipSync, strFromU8, strToU8 } from 'fflate'
import { z } from 'zod'
import { upgrade } from './upgrade'
import { uid, type Book, type Tree, type Asset, type Composition } from './model'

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
        'music',
      ]),
    }),
    z.object({ id, axis: z.enum(['x', 'y']), ratio: unit, a: tree, b: tree }),
  ]),
)
const labels=z.object({name:bool,hp:bool,bar:bool,states:bool})
const asset = base.extend({
  revision:id.optional(),
  private: bool.optional(),
  kind: z.enum(['audio', 'video', 'image']),
  folder: s, folderId: z.union([id,z.literal('')]).optional(), parents:id.array().optional(), tags:id.array().optional(),
  src: s.regex(
    /^(?:data:(?:image\/(?:png|jpeg|gif|webp)|audio\/[\w.+-]+|video\/[\w.+-]+);base64,[A-Za-z0-9+/=]+)?$/,
  ),
})
const layer = base
  .extend({
    shortcut: n.int().min(1).max(9).optional(),
    kind: z.enum(['fog', 'ink']),
    shape: z.enum(['rect', 'ellipse', 'polygon', 'free', 'line', 'arrow']),
    path: xy.array().min(2).max(4096),
    visible: bool,
    color: s.regex(/^#[a-f0-9]{6}$/i),
  })
  .refine(
    (l) =>
      l.kind !== 'fog' ||
      (!['line', 'arrow'].includes(l.shape) &&
        (l.shape === 'rect' || l.shape === 'ellipse' || l.path.length >= 3)),
  )
const composition: z.ZodType<Composition> = z.lazy(() =>
  z.union([
    z.object({
      id,
      axis: z.enum(['x', 'y']),
      ratio: unit.min(0.05).max(0.95),
      a: composition,
      b: composition,
    }),
    z.object({
      id,
      kind: z.enum(['map', 'cast', 'blank', 'asset']),
      asset: id.optional(),
      fill: bool.optional(),
    }),
  ]),
)
const file = z.object({
  world: base.extend({
    actors: base.extend({ role: s, photo: s, hp: n, ac: n, bonus: n, bio: s }).array(),
    assets: asset.array(),
    catalog:z.object({
      folders:base.extend({parent:z.union([id,z.literal('')])}).array(),
      categories:base.extend({color:s.regex(/^#[a-f0-9]{6}$/i)}).array(),
      tags:base.extend({category:id}).array(),
    }).default(newCatalog),
    tags: s.array(),
    scenes: base
      .extend({
        art: s,
        stage: composition.optional(),
        playlist: id.optional(),
        actors: id.array(),
        sounds: id.array(),
        blocks: z
          .object({
            id,
            kind: z.enum(['text', 'secret', 'read', 'check']),
            text: s,
            title: s,
            point: id.optional(),
            collection: s.optional(), collectionId:id.optional(),
            dc: n.optional(),
          })
          .array(),
        views: base
          .extend({
            image: s,
            grid: bool,
            mesh:z.object({type:z.enum(['square','flat','pointy']),size:n.min(.5).max(100),x:n.min(-100).max(100),y:n.min(-100).max(100),color:s.regex(/^#[a-f0-9]{6}$/i),opacity:unit,width:n.min(.25).max(10),snap:bool,players:bool}).optional(),
            labels:z.object({master:labels,players:labels}).optional(),
            layers: layer.array().optional(),
            points: xy
              .extend({
                id,
                name: s,
                note: s,
                collection: s.optional(), collectionId:id.optional(),
                tags: s.array(),
                token:bool.optional(),image:id.optional(),actor: id.optional(),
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
      conditions:z.record(id,s).optional(),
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
      layers: z.record(id, layer.array()).optional(),
      fog: z.record(id, xy.extend({ w: unit, h: unit }).array()),
    })
    .array()
    .min(1),
  current: id,
  desk: z.object({
    active: id,
    shelves:base.extend({rules:z.object({field:z.enum(fields),value:s}).array().min(1).array(),
      byRule:bool.optional(),group:z.enum(groups),mode:z.enum(modes),sort:z.enum(orders),size:n.min(108).max(320),closed:bool}).array().optional(),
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
    cameras: z.record(id, z.object({x:n,y:n, zoom: n.min(.01).max(8) })),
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
    muted: id.array().optional(),
    lists: base.extend({ tracks: id.array() }).array().optional(),
    repeat: z.enum(['none', 'all', 'one']).optional(),
    channels: base.extend({ gain: unit }).array(),
    routing: z.record(id, id),
    folders: z.record(s, id),
    volume: unit,
  }),
  output: z.object({ roster: bool, follow: bool, fill: bool }),
})
export async function pack(b: Book) {
  const chunks: Blob[] = []
  const zip = new Zip((err, chunk) => {
    if (err) throw err
    chunks.push(new Blob([new Uint8Array(chunk)]))
  })
  const write = (name: string, data: Uint8Array) => {
    const part = new ZipPassThrough(name)
    zip.add(part)
    part.push(data, true)
  }
  write('format', strToU8('shirma-studio/2'))
  for (const [key, v] of Object.entries(b)) {
    const section =
      key === 'world'
        ? {
            ...b.world,
            assets: b.world.assets.map((a) => (a.binary ? { ...a, src: '', binary: undefined } : a)),
          }
        : v
    write(key + '.json', strToU8(JSON.stringify(section)))
  }
  for (const a of b.world.assets)
    if (a.binary) {
      const blob = a.binary
      write('audio/' + a.id + '.type', strToU8(blob.type))
      const file = new ZipPassThrough('audio/' + a.id)
      zip.add(file)
      const stream = blob.stream().getReader()
      while (true) {
        const { done, value } = await stream.read()
        if (done) break
        file.push(value, false)
      }
      file.push(new Uint8Array(0), true)
    }
  zip.end()
  if (
    chunks.reduce((n, c) => n + c.size, 0) > 768 * 1024 ** 2 ||
    b.world.assets.filter((a) => a.binary).length > 2496
  )
    throw Error('Проект слишком большой для архива')
  const url = URL.createObjectURL(new Blob(chunks))
  const link = document.createElement('a')
  link.href = url
  link.download = b.world.name + '.gmsdesk'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
export const dataURL = (f: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(f)
  })
export async function media(f: File, folder: string): Promise<Asset> {
  if (/^(audio|video)\/[a-z0-9.+-]+$/i.test(f.type)) {
    const binary = new Blob([f], { type: f.type })
    return { id: uid(), name: f.name, kind: 'audio', folder, binary, src: URL.createObjectURL(binary) }
  }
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
  if (f.size > 768 * 1024 ** 2) throw Error('Слишком большой архив')
  const entries = new Set<string>()
  const files = unzipSync(new Uint8Array(await f.arrayBuffer()), {
    filter(e) {
      if (entries.has(e.name)) throw Error('Повтор секции архива')
      entries.add(e.name)
      if ((size += e.originalSize) > 1024 ** 3 || ++count > 5000) throw Error('Превышен размер проекта')
      return true
    },
  })
  const read = (p: string) => JSON.parse(strFromU8(files[p]).replace(/^\uFEFF/, ''))
  if (!files.format || !['shirma-studio/1', 'shirma-studio/2'].includes(strFromU8(files.format)))
    throw Error('Неизвестный формат')
  const result = Object.fromEntries(Object.keys(file.shape).map((key) => [key, read(key + '.json')]))
  const b: Book = file.parse(result)
  for (const a of b.world.assets) {
    const payload = files['audio/' + a.id]
    if (!payload || a.kind === 'image') continue
    const type = strFromU8(files['audio/' + a.id + '.type'])
    if (!type.startsWith(a.kind+'/') || !/^(audio|video)\/[a-z0-9.+-]+$/i.test(type)) throw Error('Неизвестный формат медиа')
    a.binary = new Blob([new Uint8Array(payload)], { type })
  }
  checkLinks(b)
  b.world.id = uid()
  return upgrade(b,!result.world.catalog)
}

let connection: Promise<IDBDatabase> | undefined
function database() {
  return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('shirma-studio-1', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('projects')
    req.onsuccess = () => {
      req.result.onclose = () => {
        connection = undefined
        stored = undefined
      }
      req.result.onversionchange = () => {
        req.result.close()
        connection = undefined
        stored = undefined
      }
      resolve(req.result)
    }
    req.onerror = () => {
      connection = undefined
      reject(req.error)
    }
  }))
}

const blocks = ['world', 'runs', 'current', 'desk', 'mix', 'output'] as const
const catalog = new Map<string, string>()
let stored: Book | undefined
const completed = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? Error('Transaction aborted'))
  })

// Enumerate section keys as well as the index, so pre-index projects remain discoverable.
async function startup() {
  const tx = (await database()).transaction('projects')
  const table = tx.objectStore('projects')
  const keys = table.getAllKeys()
  const current = table.get('@current')
  const names = table.getAll(IDBKeyRange.bound(['@name'], ['@name', []]))
  await completed(tx)
  for (const k of keys.result)
    if (Array.isArray(k) && typeof k[0] === 'string' && k[1] === 'world')
      catalog.set(k[0], 'Проект ' + k[0])
  let legacy: string | null = null
  try {
    legacy = localStorage.getItem('studio-id')
    for (const key of catalog.keys()) {
      const name = localStorage.getItem('studio-book:' + key)
      if (name) catalog.set(key, name)
    }
  } catch {
    log('storage', 'legacy-read', 'warning')
  }
  for (const item of names.result)
    if (catalog.has(item?.id) && typeof item.name === 'string') catalog.set(item.id, item.name)
  if (current.result !== undefined && !catalog.has(current.result)) log('storage', 'catalog', 'warning')
  const known = [current.result, legacy].find((k) => catalog.has(k))
  if (known) return known as string
  if (catalog.size > 1) throw new InvalidBook('ambiguous-catalog')
  return catalog.keys().next().value
}

export async function load(id?: string): Promise<Book | undefined> {
  id ??= await startup()
  if (!id) return
  const tx = (await database()).transaction('projects')
  const table = tx.objectStore('projects')
  const req = blocks.map((key) => table.get([id, key]))
  await completed(tx)
  const book = Object.fromEntries(blocks.map((key, i) => [key, req[i].result])) as Book
  if (book.world?.id !== id) throw Error('Project mismatch')
  const warnings = validate(book)
  if (warnings.length) issues.set(id, warnings)
  return upgrade(book)
}

const issues = new Map<string, string[]>()
export const warningsFor = (id: string) => issues.get(id) ?? []

function validate(b: Book) {
  try {
    // Published sections are immutable. Avoid scanning unchanged media on every journal edit.
    for (const key of blocks) {
      if (stored?.[key] === b[key]) continue
      if (key === 'world') {
        file.shape.world.parse({
          ...b.world,
          assets: b.world.assets.map((a) => (a.binary instanceof Blob ? { ...a, src: '' } : a)),
        })
      } else file.shape[key].parse(b[key])
    }
  } catch {
    log('integrity', 'schema', 'error')
    throw new InvalidBook('schema')
  }
  return checkLinks(b)
}

export async function save(b: Book) {
  const warnings = validate(b)
  const { id, name } = b.world
  const tx = (await database()).transaction('projects', 'readwrite')
  const table = tx.objectStore('projects')
  const done = completed(tx)
  try {
    for (const key of blocks)
      if (id !== stored?.world.id || stored[key] !== b[key]) table.put(b[key], [id, key])
    table.put({ id, name }, ['@name', id])
    table.put(id, '@current')
  } catch (error) {
    tx.abort()
    await done.catch(() => {})
    throw error
  }
  await done
  issues.set(id, warnings)
  stored = b
  catalog.set(id, name)
  try {
    localStorage.setItem('studio-id', id)
    localStorage.setItem('studio-book:' + id, name)
  } catch {
    log('storage', 'legacy-write', 'warning')
  }
}
export const library = () => [...catalog]
