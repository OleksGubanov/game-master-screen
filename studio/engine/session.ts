import { InvalidBook } from '../data/integrity'
import { log } from './diagnostics'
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
import { mixAudio, play, silence, syncRoutes } from './audio'
import { inside } from './layers'
import { affected, permitted, hasMap, project, refresh, still, type Frame } from './frame'
export type Modal =
  | 'collection'
  | 'journal'
  | 'projects'
  | 'scenes'
  | 'clock'
  | 'layout'
  | 'help'
  | 'actor'
  | 'block'
  | 'tools'
  | 'roll'
  | 'sound'
  | 'stage'
  | 'area'
  | 'roster'
type Session = {
  b: Book
  inspectFile?: string
  inspectPoint?: string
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
  revision: number
  confirmed?: number
  pendingError?: boolean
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
    revision: 0,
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
let revision = 0
export function update(patch: Partial<Session>, protectedFrame = false) {
  if (
    'air' in patch ||
    'curtain' in patch ||
    'connected' in patch ||
    'paused' in patch ||
    'pulse' in patch
  ) {
    state = { ...state, ...patch, revision: ++revision, confirmed: undefined, pendingError: false }
    const result = protectedFrame ? 'protected' : !state.connected ? 'offline'
      : state.curtain || !state.air ? 'hidden' : 'pending'
    log('screen', 'projection', result, undefined, revision)
  } else state = { ...state, ...patch }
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
let fallback: Book | undefined
export const busy = () => !!switching || closing
export const locked = () => committing || closing

function install(b: Book, replaying = false) {
  const old=state.b.world.assets
  const current=b.world.assets
  const reroute=current!==old && current.length===old.length &&
    current.some((a,i)=>a.parents!==old[i]?.parents)
  if(reroute)syncRoutes(current,b.mix)
  else if(b.mix!==state.b.mix)mixAudio(b.mix)
  const screen = projection(b, replaying)
  update({ b, saving: 'Сохранение…', ...screen }, screen.curtain === true)
  clearTimeout(persistTimer)
  // Reading a file can outlast the debounce and then fail. Keep the original
  // book's timer independent until the commit phase takes ownership of it.
  persistTimer = window.setTimeout(persist, 220)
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
      log('storage', 'save', state.saving === 'Ошибка записи' ? 'recovered' : 'ok')
      update({ saving: 'Сохранено' })
      return { status: 'ok' }
    }
  } catch (error) {
    log('storage', 'save', 'error', error)
    update({ saving: 'Ошибка записи' })
    if (error instanceof InvalidBook)
      return failure(error, 'Ошибка данных. Отмените последнее изменение или скачайте копию проекта')
    return failure(
      error,
      'Ошибка записи. Проверьте место на диске и повторите Ctrl+S. Скачайте копию проекта',
    )
  }
}
function persist() {
  clearTimeout(persistTimer)
  if (state.b === fallback) return Promise.resolve<Result>({ status: 'ok' })
  return (writing ??= drain().finally(() => {
    writing = undefined
  }))
}
export function flush() {
  // Reading an archive is independent of saving the current book. During
  // commit, only replaceBook may write the new project pointer.
  if ((committing || closing) && switching) return switching
  if (state.b === fallback)
    return Promise.resolve(failure(null, 'Исходный проект не открыт. Выберите исправную копию'))
  return persist()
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
  const visible = state.air && !state.curtain
  install(b, true)
  update({ focus: '', modal: undefined })
  const message = forward ? 'Изменение повторено' : 'Изменение отменено'
  say(visible && state.curtain
    ? message + (state.air ? '. Показ скрыт для защиты. Нажмите «Скрыт» для возврата' : '. Источник недоступен')
    : message)
}
export const undo = () => travel(false)
export const redo = () => travel(true)
export async function init() {
  try {
    const b = await load()
    if (b) state = { ...fresh(b), saving: 'Сохранено' }
    else await flush()
  } catch (error) {
    fallback = state.b
    log('storage', 'load', 'error', error)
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
    log('import', 'read', 'error', error)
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
    log('storage', 'switch', 'error', error)
    release(next)
    if (error instanceof InvalidBook)
      return failure(error, 'Нарушена целостность проекта. Прежняя копия сохранена')
    return failure(error, 'Новый проект не записан. Освободите место и повторите. Прежний проект открыт')
  }
  silence()
  clearHistory()
  log('storage', 'switch', 'ok')
  fallback = undefined
  release(state.b)
  state = { ...fresh(next), connected: state.connected, curtain: true, saving: 'Сохранено' }
  update({ curtain: true })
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
function dismissSelection() {
  if (state.modal) open()
}
export function party(id?: string) {
  if (id && id === state.b.current) return dismissSelection()
  if (busy() || (id !== undefined && (!id || !state.b.runs.some((r) => r.id === id))))
    return say('Партия недоступна')
  silence()
  update({
    air: undefined,
    curtain: true,
    paused: false,
    videoAudio: false,
    pulse: [],
    reserve: undefined,
    history: [],
    focus: '',
    modal: undefined,
    inspectFile:undefined, inspectPoint:undefined,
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
  log('storage', 'party', 'applied')
}
export function scene(id: string) {
  if (id === active(state.b).s.id) return dismissSelection()
  if (locked() || !state.b.world.scenes.some((s) => s.id === id)) return say('Сцена недоступна')
  change((b) => {
    const { r } = active(b)
    r.scene = id
    r.turn = ''
    r.round = 0
  })
  update({ focus: '', modal: undefined })
  log('screen', 'scene', 'applied')
  if (state.air) say('Сцена изменена. У игроков прежний кадр')
}
export function view(id: string) {
  if (id === active(state.b).v.id) return dismissSelection()
  if (locked() || !active(state.b).s.views.some((v) => v.id === id)) return say('Вид недоступен')
  change((b) => {
    b.desk.view[active(b).s.id] = id
  }, false)
  update({ focus: '', modal: undefined })
}
export function layout(id: string, keepEditor = false) {
  if (id === state.b.desk.active) return
  if (locked() || !state.b.desk.layouts.some((l) => l.id === id)) return say('Раскладка недоступна')
  change((b) => {
    b.desk.active = id
  }, false)
  update({ max: '', tab: '', modal: keepEditor ? state.modal : undefined })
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
  if(show)update({inspectPoint:id,inspectFile:undefined})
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
    void play(a, state.b.mix, (playing) => update({ playing })).catch((error) => {
      log('media', 'audio', 'error', error)
      say('Не удалось воспроизвести файл')
    })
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
// Apply permission changes in the same notification as the book edit.
// The held source can only return via refresh, even after a forced blackout.
function projection(b: Book, replaying: boolean): Partial<Session> {
  const { b: old, air, paused } = state
  if (!air || !affected(old, b, air)) return {}
  const next = refresh(b, air)
  const blackout = { curtain: true, videoAudio: false, pulse: [] }
  if (!next) {
    log('screen', 'source-lost', 'warning')
    return { ...blackout, air: undefined, paused: false }
  }
  if (air.kind === 'map' && air.source === active(b).v.id) {
    next.fill = b.output.fill
    if (next.follow !== b.output.follow) {
      next.follow = b.output.follow
      next.camera = project(b).camera
    }
  }
  // A new portrait, restored file or permission must never open a new
  // source on air through editor actions.
  const changedPhoto = next.tokens.some(t=>air.tokens.some(prev=>prev.point===t.point && prev.photo!==t.photo))
  const sourceChange=changedPhoto || old.world.assets!==b.world.assets || old.world.actors.some(
    actor=>actor.photo!==b.world.actors.find(a=>a.id===actor.id)?.photo)
  if(sourceChange && !permitted(next,air))return {...blackout,air:next}
  if (paused) return permitted(air, next) ? {} : blackout
  if (replaying && !permitted(next, air)) return { ...blackout, air: next }
  return { air: next, pulse: [] }
}
export function pauseScreen() {
  if (!state.paused) return update({ paused: true, pulse: [] })
  reveal()
}
export function prepareFile(id: string) {
  const a = allowed(state.b.world, id)
  if (!a || a.kind === 'audio') return
  const f = still(a.kind, a.name, a.src, a.id)
  update({ reserve: f })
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
    .filter((p) => ids.includes(p.id) && ((!p.actor&&!p.token) || air.tokens.some((t) => t.point === p.id)))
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
}
export function setCamera(cam: import('../data/model').Camera) {
  change((b) => {
    b.desk.cameras[active(b).v.id] = cam
  }, false)
}
export function startWatch() {
  update(
    state.stopwatch
      ? { elapsed: state.elapsed + Date.now() - state.stopwatch, stopwatch: 0 }
      : { stopwatch: Date.now() },
  )
}
