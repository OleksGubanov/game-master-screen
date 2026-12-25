import { zipSync, strToU8, strFromU8 } from 'fflate'
import { extract } from '../zip/extract'
import { worldSchema, requireThat, uid, type Of } from '../world/model'
import { validate } from '../world/queries'
import { type Book, type Operation, historySchema, validateHistory } from '../world/history'
import { type Layout, initialLayout, reconcile } from './layout'

export type Project = { key: string; book: Book; assets: Record<string, Blob> }
export type Listing = { key: string; title: string; updated: number }
function database(name: string, stores: string[]) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => {
      for (const store of stores) request.result.createObjectStore(store)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
const projects = database('gms-next-worlds-1', ['current', 'log', 'assets', 'catalog'])
const preferences = database('gms-next-desks-1', ['layout'])
function transaction(db: IDBDatabase, stores: string[], write: (t: IDBTransaction) => void) {
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    try {
      write(tx)
    } catch (e) {
      tx.abort()
      reject(e)
    }
  })
}
function result<T>(r: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}
export async function catalog(): Promise<Listing[]> {
  const rows: Listing[] = await result(
    (await projects).transaction('catalog').objectStore('catalog').getAll(),
  )
  return rows.sort((a, b) => b.updated - a.updated)
}
export async function lastOpened(): Promise<string | undefined> {
  return result((await preferences).transaction('layout').objectStore('layout').get('last'))
}
export async function writeLayout(key: string, value: Layout) {
  await transaction(await preferences, ['layout'], (t) => {
    const store = t.objectStore('layout')
    store.put(value, key)
    store.put(key, 'last')
  })
}
export async function writeProject(p: Project, previous?: Project) {
  const {
    key,
    assets,
    book: { world, ops, shots },
  } = p
  const from = previous?.book.ops.length ?? 0
  await transaction(await projects, ['current', 'log', 'assets', 'catalog'], (t) => {
    t.objectStore('catalog').put({ key, title: world.title, updated: Date.now() }, key)
    t.objectStore('current').put({ world, shots, seq: ops.length }, key)
    for (let i = from; i < ops.length; i++) t.objectStore('log').put(ops[i], [key, ops[i].seq])
    if (assets !== previous?.assets)
      for (const [id, bytes] of Object.entries(assets))
        if (!previous?.assets[id]) t.objectStore('assets').put(bytes, [key, id])
  })
}
export async function readProject(key: string) {
  const tx = (await projects).transaction(['current', 'log', 'assets'])
  const range = IDBKeyRange.bound([key], [key, []])
  const [head, ops, ids, blobs] = await Promise.all([
    result(tx.objectStore('current').get(key)),
    result<Operation[]>(tx.objectStore('log').getAll(range)),
    result(tx.objectStore('assets').getAllKeys(range)),
    result<Blob[]>(tx.objectStore('assets').getAll(range)),
  ])
  requireThat(head && head.seq === ops.length, 'Не удалось восстановить журнал')
  const assets: Project['assets'] = {}
  ids.forEach((tuple, i) => {
    assets[(tuple as string[])[1]] = blobs[i]
  })
  const book: Book = { world: head.world, ops, shots: head.shots }
  const layout: Layout =
    (await result((await preferences).transaction('layout').objectStore('layout').get(key))) ??
    initialLayout()
  return { project: { key, book, assets }, layout: reconcile(layout, book.world.nodes) }
}

export async function checkImage(file: Blob): Promise<Of<'image'>['mime']> {
  const mime = file.type
  requireThat(
    mime === 'image/png' || mime === 'image/jpeg' || mime === 'image/webp',
    'Используйте PNG, JPEG или WebP',
  )
  const img = await createImageBitmap(file)
  img.close()
  return mime
}
export async function archive(project: Project) {
  const { world, ops, shots } = project.book
  const json = (value: unknown) => strToU8(JSON.stringify(value))
  const data: Record<string, Uint8Array> = {
    'manifest.json': json({ version: 1, world: world.id, seq: ops.length }),
    'world.json': json(world),
    'history.json': json({ ops, shots }),
  }
  for (const [id, blob] of Object.entries(project.assets))
    data['assets/' + id] = new Uint8Array(await blob.arrayBuffer())
  const bytes = zipSync(data, { level: 1 })
  return new Blob([new Uint8Array(bytes)], { type: 'application/zip' })
}
export async function unpack(file: File): Promise<Project> {
  const { result: files } = await extract(file)
  function parse(path: string) {
    requireThat(files[path], 'Нет файла ' + path)
    return JSON.parse(strFromU8(files[path]))
  }
  const manifest = parse('manifest.json')
  requireThat(manifest?.version === 1, 'Неизвестный формат проекта')
  const world = worldSchema.parse(parse('world.json'))
  const book = { world, ...historySchema.parse(parse('history.json')) }
  requireThat(world.id === manifest.world && book.ops.length === manifest.seq, 'Мир и журнал не совпадают')
  validate(world)
  validateHistory(book)
  const assets: Project['assets'] = {}
  for (const node of Object.values(world.nodes)) {
    if (node.kind !== 'image') continue
    const bytes = files['assets/' + node.id]
    requireThat(bytes, 'В копии нет изображения')
    const blob = new Blob([new Uint8Array(bytes)], { type: node.mime })
    await checkImage(blob)
    assets[node.id] = blob
  }
  return { key: uid(), book, assets }
}
