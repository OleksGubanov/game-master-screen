import { useSyncExternalStore } from 'react'
import { type Entity, type Kind, emptyWorld, uid } from '../world/model'
import { type Command, type Book, newBook, execute, seal } from '../world/history'
import { create } from '../world/commands'
import { type Images, frame } from '../world/frame'
import { type AreaId, type Area, type Layout, initialLayout, areaIds } from './layout'
import {
  type Project,
  type Listing,
  catalog,
  lastOpened,
  readProject,
  writeLayout,
  writeProject,
  archive,
  unpack,
  checkImage,
} from './storage'

type State = {
  project: Project
  ui: Layout
  images: Images
  worlds: Listing[]
  busy: boolean
  saving: 'saved' | 'pending' | 'failed' | 'layout-error'
  message: string
  source?: string
  player?: Window
}
let state: State = {
  project: { key: '', book: newBook(emptyWorld('')), assets: {} },
  ui: initialLayout(),
  images: {},
  worlds: [],
  busy: true,
  saving: 'saved',
  message: '',
}
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export const current = () => state
export const useDesk = () => useSyncExternalStore(subscribe, current)
export const world = () => state.project.book.world
function update(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((fn) => fn())
}
let clear = 0
export function tell(message: string) {
  window.clearTimeout(clear)
  update({ message })
  clear = window.setTimeout(() => update({ message: '' }), 4000)
}
function failed(e: unknown) {
  tell(e instanceof Error ? e.message : 'Не удалось выполнить действие')
}

// Keep one editable draft, including during composition. Every command commits it first.
let draft: (() => void) | undefined,
  typing = 0
export function flush() {
  window.clearTimeout(typing)
  const finish = draft
  draft = undefined
  finish?.()
}
export function stage(finish: () => void) {
  draft = finish
  window.clearTimeout(typing)
  typing = window.setTimeout(flush, 550)
  if (state.saving === 'saved') update({ saving: 'pending' })
}

let stored: Project | undefined, storedUI: Layout | undefined
let writing: Promise<boolean> | undefined,
  delay = 0
async function drain() {
  while (state.project.key && (state.project !== stored || state.ui !== storedUI)) {
    const { project, ui } = state
    try {
      if (project !== stored) {
        await writeProject(project, stored)
        stored = project
      }
      if (ui !== storedUI) {
        await writeLayout(project.key, ui)
        storedUI = ui
      }
    } catch {
      update({ saving: stored === project ? 'layout-error' : 'failed' })
      return false
    }
  }
  update({ saving: draft ? 'pending' : 'saved' })
  return true
}
export async function save() {
  flush()
  window.clearTimeout(delay)
  do {
    if (!writing)
      writing = drain().finally(() => {
        writing = undefined
      })
    if (!(await writing)) return false
  } while (state.project.key && (stored !== state.project || storedUI !== state.ui))
  return true
}
function dirty(patch: Partial<State>) {
  update({ ...patch, saving: 'pending' })
  window.clearTimeout(delay)
  delay = window.setTimeout(() => void save(), 160)
}
export function layout(values: Partial<Layout>) {
  dirty({ ui: { ...state.ui, ...values } })
}
export function area(id: AreaId, values: Partial<Area>) {
  const areas = state.ui.areas
  layout({ areas: { ...areas, [id]: { ...areas[id], ...values } } })
}
export function select(id?: string) {
  if (id && !world().nodes[id]) return
  layout({
    selected: id,
    recent: id ? [id, ...state.ui.recent.filter((x) => x !== id)].slice(0, 24) : state.ui.recent,
  })
}
export function focusNow(id: string) {
  const now = state.ui.now
  layout({ now: now.includes(id) ? now.filter((x) => x !== id) : [id, ...now] })
}
function apply(book: Book, extra?: { id: string; file: File }) {
  const { project, ui, source } = state
  if (book === project.book) {
    if (!draft && stored === project && storedUI === ui) update({ saving: 'saved' })
    return
  }
  const assets = extra ? { ...project.assets, [extra.id]: extra.file } : project.assets
  const images = extra ? { ...state.images, [extra.id]: URL.createObjectURL(extra.file) } : state.images
  const exists = (id: string) => !!book.world.nodes[id]
  let next = ui
  if (Object.keys(project.book.world.nodes).length > Object.keys(book.world.nodes).length) {
    next = {
      ...ui,
      selected: ui.selected && exists(ui.selected) ? ui.selected : undefined,
      now: ui.now.filter(exists),
      recent: ui.recent.filter(exists),
      slots: ui.slots.map((x) => (x && exists(x) ? x : null)),
      areas: { ...ui.areas },
    }
    for (const id of areaIds) {
      const a = ui.areas[id]
      next.areas[id] = {
        ...a,
        pin: a.pin && exists(a.pin) ? a.pin : undefined,
        canvas: a.canvas && exists(a.canvas) ? a.canvas : undefined,
      }
    }
  }
  dirty({
    project: { ...project, book, assets },
    images,
    ui: next,
    source: source && frame(book.world, source, images) ? source : undefined,
  })
}
export function run(cmd: Command, extra?: { id: string; file: File }) {
  flush()
  try {
    apply(execute(state.project.book, cmd, state.ui.nature), extra)
    return true
  } catch (e) {
    failed(e)
    return false
  }
}
export function snapshot(name: string) {
  flush()
  apply(seal(state.project.book, name))
}
export function add(kind: Kind, title: string, options?: Parameters<typeof create>[3]) {
  const id = uid()
  if (run(create(id, kind, title.trim(), options))) {
    select(id)
    return id
  }
}
export async function upload(file: File, owner?: string) {
  const project = state.project.key
  try {
    const mime = await checkImage(file),
      id = uid()
    if (project !== state.project.key || state.busy) return
    if (run(create(id, 'image', file.name, { resource: { mime, owner } }), { id, file })) {
      if (!owner) select(id)
      return id
    }
  } catch {
    tell('Изображение не открывается. Выберите PNG, JPEG или WebP')
  }
}

export function hide() {
  update({ source: undefined })
}
export function openPlayer() {
  if (state.player && !state.player.closed) return state.player
  const player = window.open('about:blank')
  if (!player) {
    tell('Не удалось открыть экран игроков')
    return
  }
  player.document.title = 'GMS · Игроки'
  player.document.body.style.cssText = 'background:black;margin:0;overflow:hidden;color:white'
  update({ player, source: undefined })
  const poll = window.setInterval(() => {
    if (player.closed || state.player !== player) {
      window.clearInterval(poll)
      if (state.player === player) update({ player: undefined, source: undefined })
    }
  }, 300)
  return player
}
export function closePlayer() {
  state.player?.close()
  update({ player: undefined, source: undefined })
}
export function show(id: string) {
  flush()
  if (!frame(world(), id, state.images)) {
    tell('Источник недоступен для показа')
    return
  }
  if (openPlayer()) update({ source: id })
}
async function switchTo(load: () => Promise<{ project: Project; layout: Layout; fresh?: boolean }>) {
  if (state.busy) return false
  update({ busy: true })
  try {
    if (!(await save())) return false
    const { project, layout: ui, fresh } = await load()
    if (fresh) await writeProject(project)
    const worlds = await catalog()
    await writeLayout(project.key, ui)
    const images: Images = {}
    for (const [id, file] of Object.entries(project.assets)) images[id] = URL.createObjectURL(file)
    closePlayer()
    for (const url of Object.values(state.images)) URL.revokeObjectURL(url)
    stored = project
    storedUI = ui
    update({ project, ui, images, worlds, saving: 'saved', message: '' })
    return true
  } catch (e) {
    failed(e)
    return false
  } finally {
    update({ busy: false })
  }
}
export function openWorld(key: string) {
  return switchTo(() => readProject(key))
}
export function newWorld(title: string) {
  return switchTo(async () => ({
    project: { key: uid(), assets: {}, book: newBook(emptyWorld(title.trim())) },
    layout: initialLayout(),
    fresh: true,
  }))
}
export function importFile(file: File) {
  return switchTo(async () => {
    try {
      return { project: await unpack(file), layout: initialLayout(), fresh: true }
    } catch {
      throw Error('Не удалось открыть ZIP. Проверьте версию, связи и ресурсы проекта.')
    }
  })
}
export async function download() {
  if (!(await save())) return
  try {
    const project = state.project
    const href = URL.createObjectURL(await archive(project))
    const link = document.createElement('a')
    link.href = href
    link.download = project.book.world.title + '.zip'
    link.click()
    setTimeout(() => URL.revokeObjectURL(href), 30000)
  } catch {
    tell('Не удалось создать ZIP')
  }
}
export async function start() {
  window.gmsHost?.onClose(save)
  try {
    const worlds = await catalog()
    update({ worlds, busy: false })
    const key = await lastOpened()
    if (key && worlds.some((w) => w.key === key)) await openWorld(key)
  } catch {
    update({ busy: false })
    tell('Локальное хранилище недоступно')
  }
}
export function drag(e: React.DragEvent, node: Entity, edge?: string) {
  e.stopPropagation()
  e.dataTransfer.effectAllowed = 'copyMove'
  e.dataTransfer.setData('application/x-gms-node', node.id)
  if (edge) e.dataTransfer.setData('application/x-gms-edge', edge)
}
export function accept(e: React.DragEvent) {
  if (e.dataTransfer.types.includes('application/x-gms-node')) {
    e.preventDefault()
    e.stopPropagation()
  }
}
export function dropped(e: React.DragEvent) {
  e.preventDefault()
  e.stopPropagation()
  return world().nodes[e.dataTransfer.getData('application/x-gms-node')]
}
