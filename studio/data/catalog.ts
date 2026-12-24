import { uid, type Asset, type Book, type World } from './model'

export type Named = { id: string; name: string }
export type Folder = Named & { parent: string }
export type Category = Named & { color: string }
export type Tag = Named & { category: string; color?: string }
export type Catalog = { folders: Folder[]; categories: Category[]; tags: Tag[] }
export const fields = ['tag', 'category', 'name', 'folder', 'kind', 'format'] as const
export const groups = ['flat', 'tags', 'types', 'folders', 'rules'] as const
export const modes = ['grid', 'rows', 'list'] as const
export const orders = ['name', 'recent', 'format'] as const
export type Rule = { field: (typeof fields)[number]; value: string }
export type Shelf = Named & {
  rules: Rule[][]
  byRule?:boolean
  group: (typeof groups)[number]
  mode: (typeof modes)[number]
  sort: (typeof orders)[number]
  size: number
  closed: boolean
}
export function newShelf(name: string, id = uid() as string): Shelf {
  return { id, name, rules: [], group: 'flat', mode: 'grid', sort: 'name', size: 174, closed: false }
}
export function newCatalog(): Catalog {
  return {
    folders: [],
    tags: [],
    categories: ['Персонажи', 'Локации', 'Назначение', 'Состояние подготовки'].map((name, i) => ({
      id: uid(),
      name,
      color: ['#ddad75', '#76c2ad', '#9aa9ec', '#d88c9e'][i],
    })),
  }
}
export const byId = <T extends Named>(list: T[], id: string) => list.find((x) => x.id === id)
export const fold = (s: string) => s.trim().toLocaleLowerCase('ru')
export const kinds = { image: 'Изображения', audio: 'Аудио', video: 'Видео' }
export function format(a: Asset) {
  const mime = a.binary?.type || a.src.slice(5, 64).split(';')[0]
  const ext = mime.split('/')[1]?.toUpperCase().replace(/^X-/, '')
  return ext === 'MPEG' && a.kind === 'audio' ? 'MP3' : ext || 'Встроенный'
}
export function trail(c: Catalog, id: string) {
  const result: Folder[] = []
  while (id) {
    const folder = byId(c.folders, id)
    if (!folder || result.length >= c.folders.length) throw Error('folder-cycle')
    result.unshift(folder)
    id = folder.parent
  }
  return result
}
export const pathOf = (c: Catalog, id: string) =>
  trail(c, id)
    .map((x) => x.name)
    .join(' / ')
export function ensurePath(c: Catalog, path: string, parent = '') {
  if (!path) return parent
  for (const name of path.split(' / ')) {
    let folder = c.folders.find((x) => x.parent === parent && fold(x.name) === fold(name))
    if (!folder) {
      folder = { id: uid(), name, parent }
      c.folders.push(folder)
    }
    parent = folder.id
  }
  return parent
}
export function place(w: World, a: Asset, id: string) {
  const chain = trail(w.catalog, id)
  a.folderId = id
  a.folder = chain.map((x) => x.name).join(' / ')
  a.parents = chain.map((x) => x.id)
}
export const collectionLinks = (w: World) =>
  w.scenes.flatMap((s) => [...s.blocks, ...s.views.flatMap((v) => v.points)]).filter((x) => x.collection)
export function migrateCatalog(b: Book, legacy = !b.world.catalog) {
  const w = b.world
  w.catalog ??= newCatalog()
  const c = w.catalog
  for (const a of w.assets) place(w, a, a.folderId ?? ensurePath(c, a.folder))
  for (const link of collectionLinks(w)) {
    link.collectionId ??= ensurePath(c, link.collection!)
    link.collection = pathOf(c, link.collectionId)
  }
  if (legacy) {
    b.mix.folders = Object.fromEntries(
      Object.entries(b.mix.folders).map(([path, route]) => [ensurePath(c, path), route]),
    )
  }
  b.desk.shelves ??= []
  return b
}
export function missing(c: Catalog, r: Rule) {
  return r.field === 'tag'
    ? !byId(c.tags, r.value)
    : r.field === 'category'
      ? !byId(c.categories, r.value)
      : r.field === 'folder'
        ? !!r.value && !byId(c.folders, r.value)
        : false
}
export function matches(c: Catalog, a: Asset, r: Rule) {
  switch (r.field) {
    case 'tag':
      return !!a.tags?.includes(r.value)
    case 'category':
      return !!a.tags?.some((id) => byId(c.tags, id)?.category === r.value)
    case 'name':
      return fold(a.name).includes(fold(r.value))
    case 'folder':
      return r.value ? !!a.parents?.includes(r.value) : !a.folderId
    case 'kind':
      return a.kind === r.value
    case 'format':
      return fold(format(a)) === fold(r.value)
  }
}
// Outer OR, inner AND. A deleted definition cannot broaden a saved search.
export function included(c: Catalog, a: Asset, rules: Rule[][]) {
  return (
    !rules.length ||
    rules.some((row) => row.length && row.every((r) => !missing(c, r) && matches(c, a, r)))
  )
}
export function ruleName(c: Catalog, r: Rule) {
  if (missing(c, r)) return 'Удалено · замените условие'
  switch (r.field) {
    case 'tag':
      return byId(c.tags, r.value)!.name
    case 'category':
      return byId(c.categories, r.value)!.name
    case 'folder':
      return pathOf(c, r.value) || 'Корень'
    case 'kind':
      return kinds[r.value as Asset['kind']]
    default:
      return r.value
  }
}
export type Album = { id: string; name: string; items: Asset[]; color?: string }
export function sections(c: Catalog, files: Asset[], s: Shelf):{name:string;albums:Album[]}[] {
  if(s.byRule && s.rules.length && s.group!=='flat' && s.group!=='rules')return s.rules.map((row,i)=>({
    name:row.map(r=>ruleName(c,r)).join(' + '),
    albums:sections(c,files.filter(a=>included(c,a,[row])),{...s,byRule:false}).flatMap(group=>group.albums.filter(a=>a.items.length).map(a=>({...a,id:i+'/'+a.id})))
  }))
  const result = new Map<string, { name: string; albums: Album[] }>()
  function add(key: string, name: string, album: Album) {
    if (!result.has(key)) result.set(key, { name, albums: [] })
    result.get(key)!.albums.push(album)
  }
  if (s.group === 'tags') {
    for (const cat of c.categories) {
      for (const tag of c.tags.filter((t) => t.category === cat.id))
        add(cat.id, cat.name, {
          ...tag,
          color: tag.color??cat.color,
          items: files.filter((a) => a.tags?.includes(tag.id)),
        })
    }
    add('', 'Остальные', { id: '', name: 'Без тегов', items: files.filter((a) => !a.tags?.length) })
  }
  if (s.group === 'types') {
    for (const [k, name] of Object.entries(kinds)) {
      const list = files.filter((a) => a.kind === k)
      for (const f of new Set(list.map(format)))
        add(k, name, { id: k + '/' + f, name: f, items: list.filter((a) => format(a) === f) })
    }
  }
  if (s.group === 'folders') {
    for (const id of new Set(files.map((a) => a.folderId || '')))
      add('', 'Папки', {
        id,
        name: pathOf(c, id) || 'Корень',
        items: files.filter((a) => a.folderId === id),
      })
  }
  if (s.group === 'rules')
    s.rules.forEach((row, i) =>
      row.forEach((r, j) =>
        add(String(i), 'Группа ' + (i + 1), {
          id: i + '/' + j,
          name: ruleName(c, r),
          items: files.filter((a) => matches(c, a, r)),
        }),
      ),
    )
  return Array.from(result.values())
}
