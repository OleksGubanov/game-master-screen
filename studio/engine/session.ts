import { useSyncExternalStore } from 'react'
import { clearHistory, editBook, replay } from './history'
import {
  active,
  asset,
  allowed,
  locate,
  newRun,
  stamp,
  toss,
  uid,
  type Book,
  type Pos,
  type Roll,
  type Tree,
  type Desk,
} from '../data/model'
import { createBook } from '../data/demo'
import { load, save } from '../data/io'
import { mixAudio, play, silence } from './audio'
import { inside } from './layers'
import { hasMap, project, refresh, still, type Frame } from './frame'
export type Modal =
  | 'outline'
  | 'collection'
  | 'journal'
  | 'projects'
  | 'scenes'
  | 'clock'
  | 'layout'
  | 'help'
  | 'actor'
  | 'point'
  | 'block'
  | 'view'
  | 'tools'
  | 'roll'
  | 'sound'
  | 'stage'
  | 'area'
  | 'file'
  | 'roster'
type Session = {
  b: Book
  modal?: Modal
  focus: string
  edit: boolean
  detail: string
  area: string
  max: string
  toast: string
  saving: string
  videoAudio: boolean
  curtain: boolean
  air?: Frame
  reserve?: Frame
  history: Frame[]
  paused: boolean
  pulse: Pos[]
  playing: string[]
  connected: boolean
  alarm: number
  stopwatch: number
  elapsed: number
  tab: string
}
function fresh(b: Book): Session {
  return {
    b,
    focus: '',
    edit: false,
    detail: '',
    videoAudio: false,
    curtain: false,
    area: '',
    max: '',
    toast: '',
    saving: '',
    history: [],
    paused: false,
    pulse: [],
    playing: [],
    connected: false,
    alarm: 0,
    stopwatch: 0,
    elapsed: 0,
    tab: '',
  }
}
let state = fresh(createBook())
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export const get = () => state
export function useDesk() {
  const data = useSyncExternalStore(subscribe, get)
  return { ...data, ...active(data.b), world: data.b.world, desk: data.b.desk }
}
export function update(patch: Partial<Session>) {
  state = { ...state, ...patch }
  listeners.forEach((fn) => fn())
}
let toastTimer = 0,
  persistTimer = 0
export function say(toast: string) {
  clearTimeout(toastTimer)
  update({ toast })
  toastTimer = window.setTimeout(() => update({ toast: '' }), 3200)
}
export function open(modal?: Modal, detail = '') {
  update({ modal, detail })
}
export { canUndo, canRedo } from './history'
type Result = { status: 'ok' } | { status: 'error'; reason: string; error: unknown }
let writing: Promise<Result> | undefined
let switching: Promise<Result> | undefined
let committing = false
let closing = false
export const busy = () => !!switching || closing
export const locked = () => committing || closing

function install(b: Book) {
  if (b.mix !== state.b.mix) mixAudio(b.mix)
  update({ b, saving: 'Сохранение…' })
  clearTimeout(persistTimer)
  persistTimer = window.setTimeout(flush, 220)
}
export function change(fn: (b: Book) => void, record: boolean | symbol = true) {
  if (locked()) return say('Дождитесь окончания записи проекта')
  const b = editBook(state.b, fn, record)
  if (b !== state.b) install(b)
}
function failure(error: unknown, reason: string): Result {
  say(reason)
  return { status: 'error', reason, error }
}
async function drain(): Promise<Result> {
  try {
    for (;;) {
      const b = state.b
      await save(b)
      if (b !== state.b) continue
      clearTimeout(persistTimer)
      update({ saving: 'Сохранено' })
      return { status: 'ok' }
    }
  } catch (error) {
    update({ saving: 'Ошибка записи' })
    return failure(error, 'Ошибка записи. Проверьте место на диске и повторите Ctrl+S. Скачайте копию проекта')
  }
}
function persist() {
  clearTimeout(persistTimer)
  return writing ??= drain().finally(() => { writing = undefined })
}
export function flush() {
  return switching ?? persist()
}
export async function finish() {
  closing = true
  const result = await (switching ?? persist())
  if (result.status !== 'ok') closing = false
  return result.status === 'ok'
}
function travel(forward: boolean) {
  if (locked()) return
  const b = replay(state.b, forward)
  if (!b) return
  install(b)
  update({ focus: '', max: '', modal: undefined })
  reconcile()
  say(forward ? 'Изменение повторено' : 'Изменение отменено')
}
export const undo = () => travel(false)
export const redo = () => travel(true)
export async function init() {
  try {
    const b = await load()
    if (b) state = { ...fresh(b), saving: 'Сохранено' }
    else await flush()
  } catch {
    update({ saving: 'Ошибка загрузки' })
    say('Проект не открыт. Проверьте каталог проектов. Загружена отдельная демосцена')
  }
}
function release(b: Book) {
  for (const a of b.world.assets) if (a.binary) URL.revokeObjectURL(a.src)
}
async function replaceBook(source: Book | (() => Promise<Book | undefined>)): Promise<Result> {
  let next: Book | undefined
  try {
    next = typeof source === 'function' ? await source() : source
    if (!next) throw Error('Missing project')
  } catch (error) {
    return failure(error, 'Архив повреждён или содержит неподдерживаемые данные. Проверьте источник')
  }
  committing = true
  const previous = await persist()
  if (previous.status === 'error') {
    release(next)
    return previous
  }
  try {
    await save(next)
  } catch (error) {
    release(next)
    return failure(error, 'Новый проект не записан. Освободите место и повторите. Прежний проект открыт')
  }
  silence()
  clearHistory()
  release(state.b)
  state = { ...fresh(next), connected: state.connected, curtain: true, saving: 'Сохранено' }
  update({})
  return { status: 'ok' }
}
export function switchBook(source: Book | (() => Promise<Book | undefined>)): Promise<Result> {
  if (busy()) return Promise.resolve(failure(null, 'Уже выполняется смена проекта'))
  switching = replaceBook(source).finally(() => {
    committing = false
    switching = undefined
    update({})
  })
  update({})
  return switching
}
export function party(id?: string) {
  if (busy() || (id && !state.b.runs.some(r => r.id === id))) return say('Партия недоступна')
  silence()
  hide()
  update({
    air: undefined,
    curtain: false,
    reserve: undefined,
    history: [],
    focus: '',
    modal: undefined,
    alarm: 0,
    elapsed: 0,
    stopwatch: 0,
  })
  clearHistory()
  change((b) => {
    if (!id) {
      const r = newRun(b.world.scenes[0].id, 'Партия ' + (b.runs.length + 1))
      b.runs.push(r)
      id = r.id
    }
    b.current = id
  }, false)
}
export function scene(id: string) {
  change((b) => {
    const { r } = active(b)
    r.scene = id
    r.turn = ''
    r.round = 0
  })
  update({ focus: '', modal: undefined })
  if (state.air) say('Сцена изменена. У игроков прежний кадр')
}
export function view(id: string) {
  change((b) => {
    b.desk.view[active(b).s.id] = id
  }, false)
  update({ focus: '', modal: undefined })
}
export function layout(id: string) {
  change((b) => {
    b.desk.active = id
  }, false)
  update({ max: '', tab: '', modal: undefined })
}
export const tree = (fn: (t: Tree) => Tree) =>
  change((b) => {
    const { layout } = active(b)
    layout.tree = fn(layout.tree)
  })
export function journal(text: string, item?: { point: string; owner: string }) {
  if (text.trim())
    change((b) => {
      const { r, s } = active(b)
      if (item) r.items[item.point] = item.owner
      r.notes.unshift({ id: uid(), time: stamp(), scene: s.name, text: text.trim() })
    })
}
export function mark(id: string) {
  change((b) => {
    const { r, s } = active(b)
    r.marks[s.id] = id
  })
  say('Место чтения сохранено')
}
export function followPoint(id: string, show = true) {
  const { s } = active(state.b),
    v = s.views.find((v) => v.points.some((p) => p.id === id))
  if (!v) return
  view(v.id)
  update({ focus: id })
  if (show) open('point', id)
}
export function roll(sides: number, opts?: Partial<Desk['dice']> & { name?: string }) {
  const d = { ...state.b.desk.dice, ...opts }
  const result = toss(sides, d.count, d.modifier, d.mode, d.name)
  change((b) => {
    const { r } = active(b)
    r.rolls.unshift(result)
    r.rolls.length = Math.min(100, r.rolls.length)
  }, false)
  return result
}
export const resultText = (x: Roll) =>
  x.name +
  ' · ' +
  x.values.join(', ') +
  (x.modifier ? (x.modifier > 0 ? ' + ' : ' − ') + Math.abs(x.modifier) : '') +
  ' = ' +
  x.total
export function sound(id: string) {
  const a = asset(state.b.world, id)
  if (a?.kind === 'audio')
    void play(a, state.b.mix, (playing) => update({ playing })).catch(() =>
      say('Не удалось воспроизвести файл'),
    )
}
export function hide() {
  update({ curtain: true, videoAudio: false, pulse: [] })
}
export function reveal() {
  if (!state.air) return
  const f = refresh(state.b, state.air)
  if (!f) return say('Источник недоступен')
  update({ curtain: false, air: f, paused: false, toast: '' })
}
export function publish(frame: Frame) {
  const f = refresh(state.b, frame)
  if (!f) return say('Кадр недоступен. Подготовьте новый источник')
  update({
    air: f,
    toast: '',
    curtain: false,
    videoAudio: false,
    reserve:
      state.air && state.air !== frame ? state.air : state.reserve === frame ? undefined : state.reserve,
    history: [f, ...state.history].slice(0, 24),
    paused: false,
    pulse: [],
  })
  if (!state.connected) say('Кадр готов. Откройте экран игроков')
}
export function reconcile() {
  const { b, air, reserve, history } = state
  const fresh = (f?: Frame) => f && refresh(b, f)
  update({
    air: fresh(air),
    reserve: fresh(reserve),
    history: history.map(fresh).filter((f): f is Frame => !!f),
    pulse: [],
  })
}
export function presentMap() {
  const { air, b, curtain } = state
  if (curtain && hasMap(air, active(b).v.id)) reveal()
  else publish(project(b))
}
export function showFile(id: string, draft = false) {
  const a = allowed(state.b.world, id)
  if (!a || a.kind === 'audio') return
  const f = still(a.kind, a.name, a.src, a.id)
  if (draft) update({ reserve: f })
  else publish(f)
}
export function sync(cameraOnly = false) {
  const { air, b, paused } = state
  if (!air || paused || air.kind !== 'map' || air.source !== active(b).v.id) return
  const next = refresh(b, air)
  if (!next) {
    hide()
    return
  }
  if (cameraOnly) {
    next.follow = b.output.follow
    next.camera = project(b).camera
  }
  next.fill = b.output.fill
  update({ air: next, pulse: state.pulse.filter((p) => !next.fog.some((z) => inside(p, z))) })
}
let flashTimer = 0
export function flash(ids: string[]) {
  const { air, b } = state,
    { r, v } = active(b)
  if (!air || !hasMap(air, v.id) || state.curtain || state.paused) {
    say('Сначала покажите эту карту и снимите паузу')
    return
  }
  const pulse = v.points
    .filter((p) => ids.includes(p.id))
    .map((p) => {
      const { x, y } = locate(p, r)
      return { x, y }
    })
  const seen = pulse.filter((p) => !air.fog.some((g) => inside(p, g)))
  if (!seen.length) return say('Подсветку закрывает туман')
  clearTimeout(flashTimer)
  update({ pulse: seen })
  flashTimer = window.setTimeout(() => update({ pulse: [] }), 2600)
}
export function showPoints(ids: readonly string[], value: boolean) {
  change((b) => {
    const { r } = active(b)
    for (const id of ids) r.visible[id] = value
  })
  sync()
}
export function setCamera(cam: import('../data/model').Camera) {
  change((b) => {
    b.desk.cameras[active(b).v.id] = cam
  }, false)
  if (state.air?.follow) sync(true)
}
export function startWatch() {
  update(
    state.stopwatch
      ? { elapsed: state.elapsed + Date.now() - state.stopwatch, stopwatch: 0 }
      : { stopwatch: Date.now() },
  )
}
