import { active, asset, makeView, type Asset, type Book, type Composition } from '../data/model'
import {
  byId,
  collectionLinks,
  ensurePath,
  fold,
  pathOf,
  place,
  trail,
  type Category,
  type Folder,
  type Shelf,
  type Tag,
} from '../data/catalog'
import { zones, type Frame } from './frame'
import { queued } from './audio'
import type { get } from './session'

type Context = ReturnType<typeof get>
export type ResourceEdit =
  | {
      id: 'asset.import'
      files: Asset[]
      paths: string[]
      parent: string
      music?: string
      replacements?: Asset[]
      reuse?: string[]
      expected?: Asset[]
    }
  | { id: 'asset.access'; file: string; private: boolean }
  | { id: 'asset.newView'; file: string }
  | { id: 'asset.toggleCue'; file: string }
  | { id: 'asset.route'; target: 'file' | 'folder'; key: string; channel: string }
  | { id: 'asset.move'; ids: string[]; parent: string }
  | { id: 'asset.delete'; ids: string[] }
  | { id: 'asset.rename'; file: string; name: string }
  | { id: 'asset.tag'; ids: string[]; tag: Tag; create?: boolean; category?: Category; remove?: boolean }
  | { id: 'folder.remove'; key: string; destination?: string }
  | { id: 'folder.save'; folder: Folder; create: boolean }
  | { id: 'category.save'; category: Category; create: boolean }
  | { id: 'tag.save'; tag: Tag; create: boolean }
  | { id: 'definition.delete'; kind: 'tag' | 'category' | 'folder'; key: string }
  | { id: 'shelf.save'; shelf: Shelf; before?: string }
  | { id: 'asset.link'; file: string; target: 'playlist' | 'sound' | 'cover' | 'map'; list?: string }

function contains(plan: Composition | undefined, id: string) {
  return !!plan && zones(plan).some((z) => z.asset === id)
}
function inFrame(f: Frame | undefined, a: Asset) {
  if (!f) return false
  return (
    f.source === a.id ||
    f.background === a.id ||
    contains(f.plan, a.id) ||
    (!!a.src && [...f.tokens, ...f.roster, ...(f.cast || [])].some((x) => x.photo === a.src))
  )
}
export function usage(ctx: Context, a: Asset, transientOnly = false) {
  const { b, air, reserve, history, playing } = ctx,
    { world: w, mix } = b,
    id = a.id,
    result: string[] = []
  if (!transientOnly) for (const x of w.actors) if (x.photo === id) result.push('Портрет · ' + x.name)
  for (const s of w.scenes) {
    if (contains(s.stage, id)) result.push('Макет · ' + s.name)
    if (transientOnly) continue
    for (const v of s.views)
      for (const p of v.points) if (p.image === id) result.push('Токен · ' + v.name + ' / ' + p.name)
    if (s.art === id) result.push('Обложка · ' + s.name)
    if (s.sounds.includes(id)) result.push('Пульт · ' + s.name)
    for (const v of s.views) if (v.image === id) result.push('Карта · ' + s.name + ' / ' + v.name)
    if (
      a.folderId &&
      [...s.blocks, ...s.views.flatMap((v) => v.points)].some((x) => x.collectionId === a.folderId)
    )
      result.push('Коллекция сценария · ' + s.name)
  }
  if (!transientOnly)
    for (const l of mix.lists ?? []) if (l.tracks.includes(id)) result.push('Плейлист · ' + l.name)
  if (!transientOnly && mix.routing[id])
    result.push('Канал · ' + (byId(mix.channels, mix.routing[id])?.name || mix.routing[id]))
  if (playing.includes(id) || queued(id)) result.push('Воспроизведение или очередь')
  if (inFrame(air, a)) result.push('Публичный кадр')
  if (inFrame(reserve, a)) result.push('Запас')
  if (history.some((f) => inFrame(f, a))) result.push('История показа')
  return result
}
export function consequences(b: Book, kind: 'folder' | 'category' | 'tag', key: string) {
  const c = b.world.catalog,
    ids = c.tags
      .filter((x) => (kind === 'category' ? x.category === key : kind === 'tag' && x.id === key))
      .map((x) => x.id)
  const files = b.world.assets.filter((a) =>
    kind === 'folder' ? a.parents?.includes(key) : a.tags?.some((t) => ids.includes(t)),
  )
  const views =
    b.desk.shelves?.filter((s) =>
      s.rules
        .flat()
        .some(
          (r) => (r.field === kind && r.value === key) || (r.field === 'tag' && ids.includes(r.value)),
        ),
    ) ?? []
  return { ids, files, views }
}
function uniqueName(names: Set<string>, a: Asset) {
  const original = a.name
  let n = 1
  const key = () => a.folderId + '/' + fold(a.name)
  while (names.has(key())) a.name = original.replace(/(\.[^.]+)?$/, ' (' + ++n + ')$1')
  names.add(key())
}
export function folderImpact(ctx: Context, key: string, keep = false) {
  const { b } = ctx,
    w = b.world,
    c = w.catalog
  const folders = c.folders.filter((f) => trail(c, f.id).some((x) => x.id === key))
  const ids = new Set(folders.map((f) => f.id))
  const files = w.assets.filter((a) => a.folderId && ids.has(a.folderId))
  const links = collectionLinks(w)
  const blocked = folders
    .filter((f) => !keep || f.id === key)
    .flatMap((f) => [
      ...(links.some((x) => x.collectionId === f.id) ? ['Сценарий · ' + f.name] : []),
      ...(b.mix.folders[f.id] ? ['Канал · ' + f.name] : []),
    ])
  if (!keep)
    for (const a of files) for (const label of usage(ctx, a)) blocked.push(a.name + ' · ' + label)
  const views =
    b.desk.shelves?.filter((s) =>
      s.rules.flat().some((r) => r.field === 'folder' && ids.has(r.value)),
    ) ?? []
  return { folders, ids, files, blocked, views }
}
type Mutation = (b: Book) => void
export function prepareResource(ctx: Context, cmd: ResourceEdit): Mutation | string {
  const { b } = ctx,
    w = b.world,
    c = w.catalog
  const valid = (id: string) => !id || !!byId(c.folders, id)
  const stale = 'Цель изменилась. Обновите выбор'
  if ('ids' in cmd && (!cmd.ids.length || cmd.ids.some((id) => !asset(w, id)))) return stale
  if ('parent' in cmd && !valid(cmd.parent)) return stale
  switch (cmd.id) {
    case 'asset.import': {
      if (cmd.music && !byId(b.mix.lists || [], cmd.music)) return stale
      if (cmd.expected && cmd.expected !== w.assets) return 'Список файлов изменился. Повторите импорт'
      const replacements = new Map((cmd.replacements ?? []).map((a) => [a.id, a]))
      const reuse = cmd.reuse ?? []
      for (const [id, a] of replacements) {
        const old = asset(w, id)
        if (!old || old.private || !old.src || a.kind !== old.kind || !a.src || usage(ctx, old).length)
          return 'Замена недоступна · проверьте тип файла и привязки'
      }
      if (reuse.some((id) => !asset(w, id))) return stale
      const all = [...w.assets.map((a) => replacements.get(a.id) ?? a), ...cmd.files]
      if (new Set(all.map((a) => a.id)).size !== all.length) return stale
      if (
        all.filter((a) => a.binary).length > 2496 ||
        all.reduce((n, a) => n + (a.binary?.size || a.src.length) + 1024, 0) > 760 * 1024 ** 2
      )
        return 'Архив проекта · до 760 МиБ медиа и 2496 бинарных файлов. Уменьшите объём перед импортом'
      if (all.reduce((n, a) => n + (a.binary ? 0 : a.src.length), 0) > 510 * 1024 ** 2)
        return 'Изображения превышают размер строки JSON в Chromium'
      return (b) => {
        const w = b.world
        for (const [id, source] of replacements) {
          const a = asset(w, id)!
          a.src = source.src
          a.binary = source.binary
          a.revision = source.revision
        }
        const list = byId(b.mix.lists || [], cmd.music || '')
        if (list)
          for (const id of [...reuse, ...replacements.keys()])
            if (!list.tracks.includes(id)) list.tracks.push(id)
        const names = new Set(w.assets.map((a) => a.folderId + '/' + fold(a.name)))
        for (const path of cmd.paths) ensurePath(w.catalog, path, cmd.parent)
        for (const source of cmd.files) {
          const a = { ...source }
          place(w, a, ensurePath(w.catalog, a.folder, cmd.parent))
          uniqueName(names, a)
          w.assets.push(a)
          if (cmd.music !== undefined) {
            const root = a.parents?.[0]
            if (root && !b.mix.folders[root]) b.mix.folders[root] = 'music'
            byId(b.mix.lists || [], cmd.music)?.tracks.push(a.id)
          }
        }
      }
    }
    case 'asset.access': {
      const a = asset(w, cmd.file)
      if (!ctx.edit || !a || a.kind === 'audio') return stale
      if (
        cmd.private &&
        (w.actors.some((x) => x.photo === a.id) ||
          w.scenes.some(
            (x) =>
              x.art === a.id ||
              x.views.some((v) => v.image === a.id || v.points.some((p) => p.image === a.id)),
          ))
      )
        return 'Сначала снимите привязку к сцене, токену или портрету'
      return (book) => {
        asset(book.world, a.id)!.private = cmd.private
      }
    }
    case 'asset.newView': {
      const a = asset(w, cmd.file)
      if (!ctx.edit || a?.kind !== 'image' || a.private) return stale
      return (book) => {
        const v = makeView(a.name, a.id),
          { s } = active(book)
        s.views.push(v)
        book.desk.view[s.id] = v.id
      }
    }
    case 'asset.toggleCue': {
      const a = asset(w, cmd.file)
      if (a?.kind !== 'audio' || a.private) return stale
      return (book) => {
        const { s } = active(book)
        s.sounds = s.sounds.includes(a.id) ? s.sounds.filter((id) => id !== a.id) : [...s.sounds, a.id]
      }
    }
    case 'asset.route': {
      if (
        !cmd.key ||
        !(cmd.target === 'file' ? asset(w, cmd.key) : valid(cmd.key)) ||
        (cmd.channel && !byId(b.mix.channels, cmd.channel))
      )
        return stale
      return (book) => {
        const dict = cmd.target === 'file' ? book.mix.routing : book.mix.folders
        if (cmd.channel) dict[cmd.key] = cmd.channel
        else delete dict[cmd.key]
      }
    }
    case 'asset.move':
      if (new Set(cmd.ids.map((id) => fold(asset(w, id)!.name))).size !== cmd.ids.length)
        return 'В выделении есть одинаковые имена. Переименуйте файлы'
      if (
        cmd.ids.some((id) =>
          w.assets.some(
            (a) =>
              a.folderId === cmd.parent &&
              !cmd.ids.includes(a.id) &&
              fold(a.name) === fold(asset(w, id)!.name),
          ),
        )
      )
        return 'В папке уже есть такое имя. Переименуйте файл'
      return (b) => {
        for (const id of cmd.ids) place(b.world, asset(b.world, id)!, cmd.parent)
      }
    case 'asset.rename':
      const target = asset(w, cmd.file)
      if (!target) return stale
      if (
        w.assets.some(
          (x) => x !== target && x.folderId === target.folderId && fold(x.name) === fold(cmd.name),
        )
      )
        return 'Название уже занято в этой папке'
      return (b) => {
        asset(b.world, cmd.file)!.name = cmd.name
      }
    case 'asset.delete': {
      const selected = new Set(cmd.ids)
      const used = w.assets.filter((a) => selected.has(a.id)).flatMap((a) => usage(ctx, a))
      if (used.length) return 'Сначала снимите привязки · ' + used.join(', ')
      return (b) => {
        b.world.assets = b.world.assets.filter((a) => !selected.has(a.id))
      }
    }
    case 'folder.remove': {
      const { key, destination } = cmd
      const keep = destination !== undefined
      const { ids, blocked, folders, files } = folderImpact(ctx, key, keep)
      if (!ids.has(key)) return stale
      if (blocked.length) return 'Сначала снимите привязки · ' + blocked[0]
      if (keep) {
        if (!valid(destination) || ids.has(destination)) return 'Выберите папку вне удаляемого дерева'
        const collision =
          folders.some(
            (f) =>
              f.parent === key &&
              c.folders.some(
                (x) => x.id !== key && x.parent === destination && fold(x.name) === fold(f.name),
              ),
          ) ||
          files.some(
            (a) =>
              a.folderId === key &&
              w.assets.some((x) => x.folderId === destination && fold(x.name) === fold(a.name)),
          )
        if (collision) return 'Имена совпадают. Выберите другую папку или переименуйте содержимое'
      }
      return (book) => {
        const w = book.world
        w.catalog.folders = w.catalog.folders.filter((f) => (keep ? f.id !== key : !ids.has(f.id)))
        if (!keep) {
          w.assets = w.assets.filter((a) => !ids.has(a.folderId || ''))
          return
        }
        for (const f of w.catalog.folders) if (f.parent === key) f.parent = destination
        for (const a of w.assets)
          if (a.folderId && ids.has(a.folderId))
            place(w, a, a.folderId === key ? destination : a.folderId)
        for (const link of collectionLinks(w)) link.collection = pathOf(w.catalog, link.collectionId!)
      }
    }
    case 'folder.save': {
      const f = cmd.folder
      if (
        !valid(f.parent) ||
        !!byId(c.folders, f.id) === cmd.create ||
        trail(c, f.parent).some((x) => x.id === f.id)
      )
        return 'Недопустимая вложенность'
      if (
        !fold(f.name) ||
        /[\\/]/.test(f.name) ||
        ['.', '..'].includes(f.name) ||
        c.folders.some((x) => x.id !== f.id && x.parent === f.parent && fold(x.name) === fold(f.name))
      )
        return 'Введите уникальное имя папки без разделителей'
      return (b) => {
        const w = b.world
        if (cmd.create) w.catalog.folders.push(f)
        else {
          Object.assign(byId(w.catalog.folders, f.id)!, f)
          for (const a of w.assets) if (a.parents?.includes(f.id)) place(w, a, a.folderId!)
          for (const link of collectionLinks(w)) link.collection = pathOf(w.catalog, link.collectionId!)
        }
      }
    }
    case 'category.save': {
      const cat = cmd.category
      if (
        !fold(cat.name) ||
        !!byId(c.categories, cat.id) === cmd.create ||
        c.categories.some((x) => x.id !== cat.id && fold(x.name) === fold(cat.name))
      )
        return 'Проверьте имя категории'
      return (b) => {
        const list = b.world.catalog.categories
        if (cmd.create) list.push(cat)
        else Object.assign(byId(list, cat.id)!, cat)
      }
    }
    case 'tag.save':
    case 'asset.tag': {
      const cat = 'category' in cmd ? cmd.category : undefined,
        tag = cmd.tag
      if (
        cat &&
        (!fold(cat.name) || c.categories.some((x) => x.id === cat.id || fold(x.name) === fold(cat.name)))
      )
        return 'Категория уже существует или не заполнена'
      if (!byId(c.categories, tag.category) && cat?.id !== tag.category) return 'Выберите категорию'
      if (
        !fold(tag.name) ||
        !!byId(c.tags, tag.id) === !!cmd.create ||
        c.tags.some(
          (x) => x.id !== tag.id && x.category === tag.category && fold(x.name) === fold(tag.name),
        )
      )
        return 'Проверьте имя тега в категории'
      return (b) => {
        const c = b.world.catalog
        if (cat) c.categories.push(cat)
        if (cmd.create) c.tags.push(tag)
        else if (cmd.id === 'tag.save') Object.assign(byId(c.tags, tag.id)!, tag)
        if (cmd.id === 'asset.tag')
          for (const id of cmd.ids) {
            const a = asset(b.world, id)!
            if (cmd.remove) a.tags = a.tags?.filter((t) => t !== tag.id)
            else if (!a.tags?.includes(tag.id)) (a.tags ??= []).push(tag.id)
          }
      }
    }
    case 'definition.delete': {
      const { key, kind } = cmd
      const { ids, files } = consequences(b, kind, key)
      if (kind === 'folder') {
        if (
          !byId(c.folders, key) ||
          files.length ||
          c.folders.some((f) => f.parent === key) ||
          collectionLinks(w).some((x) => x.collectionId === key) ||
          b.mix.folders[key]
        )
          return 'Удаляется только пустая папка без дочерних папок и связей со сценарием или каналом'
        return (b) => {
          b.world.catalog.folders = b.world.catalog.folders.filter((x) => x.id !== key)
        }
      }
      if (kind === 'category' ? !byId(c.categories, key) : !byId(c.tags, key)) return stale
      return (b) => {
        const c = b.world.catalog
        if (kind === 'category') c.categories = c.categories.filter((x) => x.id !== key)
        c.tags = c.tags.filter((x) => !ids.includes(x.id))
        for (const a of b.world.assets)
          if (a.tags?.some((id) => ids.includes(id))) a.tags = a.tags.filter((id) => !ids.includes(id))
      }
    }
    case 'shelf.save':
      if (!fold(cmd.shelf.name) || ['all', 'tags', 'types', 'folders'].includes(cmd.shelf.id))
        return 'Проверьте вкладку'
      return (b) => {
        const list = (b.desk.shelves ??= [])
        const i = list.findIndex((x) => x.id === cmd.shelf.id)
        if (i !== -1) list.splice(i, 1)
        const at = cmd.before !== undefined ? list.findIndex((x) => x.id === cmd.before) : i
        list.splice(at === -1 ? list.length : at, 0, cmd.shelf)
      }
    case 'asset.link': {
      const a = asset(w, cmd.file)
      const audio = cmd.target === 'playlist' || cmd.target === 'sound'
      if (!cmd.file && !audio && ctx.edit)
        return (b) => {
          if (cmd.target === 'map') active(b).v.image = ''
          else active(b).s.art = ''
        }
      if (!a || a.private || a.kind !== (audio ? 'audio' : 'image') || (!audio && !ctx.edit))
        return stale
      if (cmd.target === 'playlist' && (!a.src || !byId(b.mix.lists || [], cmd.list || ''))) return stale
      return (b) => {
        const { v, s } = active(b)
        if (cmd.target === 'map') v.image = a.id
        else if (cmd.target === 'cover') s.art = a.id
        else {
          const ids = cmd.target === 'sound' ? s.sounds : byId(b.mix.lists!, cmd.list!)!.tracks
          if (!ids.includes(a.id)) ids.push(a.id)
        }
      }
    }
  }
}
