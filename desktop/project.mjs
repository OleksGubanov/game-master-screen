import { DockCore, single } from '../vendor/spatial-dock/dist/core/index.js'
import { ensure, validId, workbench } from '../modules/object-cards/core.mjs'
import { project, state, pack, unpack, save, decode, typeId } from '../modules/map/src/index.mjs'
import {
  scenarioWorld,
  scenarioType,
  validateCanvases,
  validateContexts,
} from '../modules/scenario/src/index.mjs'
import {
  composition,
  validateState,
  prepId,
  controlId,
} from '../modules/presentation/src/index.mjs'
import { z } from 'zod'
import { checkAudio } from './media.mjs'
import { tableId, validateTable, usedFiles, viewSchema } from './table-state.mjs'

export const cardId = 'gms.cards.workspace'
const known = [
  cardId,
  tableId,
  'gms.cards.library',
  'gms.cards.classification',
  typeId,
  scenarioType,
  prepId,
  controlId,
]
export const activities = { prepare: 'Подготовка', game: 'Игра', combat: 'Бой', show: 'Показ' }
// Only initial split commands. SpatialDock owns sizing, guards, dragging and
// serialization. Stable area IDs keep the same editor when changing tasks.
const plans = {
  original: [
    ['story', scenarioType],
    ['story', 'atlas', 'right', 404, typeId],
    ['atlas', 'cards', 'right', 1050, cardId],
    ['atlas', 'prepare', 'bottom', 522, prepId],
    ['cards', 'monitor', 'bottom', 522, controlId],
  ],
  prepare: [
    ['story', scenarioType],
    ['story', 'atlas', 'right', 439, typeId],
    ['atlas', 'cards', 'right', 1046, cardId],
    ['atlas', 'table', 'bottom', 507, tableId],
    ['cards', 'shelf', 'bottom', 466, 'gms.cards.library'],
  ],
  game: [
    ['story', scenarioType],
    ['story', 'atlas', 'right', 348, typeId],
    ['atlas', 'cards', 'right', 1064, cardId],
    ['atlas', 'table', 'bottom', 546, tableId],
    ['cards', 'monitor', 'bottom', 463, controlId],
  ],
  combat: [
    ['table', tableId],
    ['table', 'atlas', 'right', 365, typeId],
    ['atlas', 'cards', 'right', 1092, cardId],
    ['cards', 'monitor', 'bottom', 465, controlId],
  ],
  show: [
    ['prepare', prepId],
    ['prepare', 'monitor', 'right', 858, controlId],
    ['monitor', 'table', 'bottom', 540, tableId],
  ],
}
const activity = z.enum(Object.keys(plans))
export function layout(saved, mode = 'original') {
  if (saved) {
    const d = new DockCore(saved)
    ensure(
      d.layout.areas.every((a) => validId(a.id) && (!a.content || known.includes(a.content))),
      'Неизвестный док',
    )
    return d
  }
  const [[root, first], ...commands] = plans[activity.parse(mode)]
  const model = single(1460, 880, root)
  model.areas[0].content = first
  const core = new DockCore(model)
  for (const [id, newId, side, at, content] of commands) {
    const r = core.execute({ type: 'split', id, newId, side, at, content })
    ensure(r.ok, r.reason)
  }
  return new DockCore(JSON.parse(core.serialize()))
}
const key = z.string().refine(validId)
const volume = z.number().min(0).max(1)
export const defaultMix = () => ({ background: 0.52, effect: 0.68, loop: true })
const permissions = z.object({
  grants: z.record(key, z.boolean()),
  epochs: z.record(key, z.number().int().nonnegative()),
  fields: z.record(key, z.array(z.object({ block: key, key }))),
  names: z.record(key, z.string().max(500)),
  categories: z.record(key, z.string().max(120)).default({}),
  texts: z.record(key, z.string().trim().min(1).max(4000)).default({}),
  audio: z
    .record(
      key,
      z
        .string()
        .max(66666800)
        .regex(/^data:audio\/(mpeg|ogg|wav|flac|mp4);base64,[A-Za-z0-9+/]+=*$/),
    )
    .default({}),
  mix: z.object({ background: volume, effect: volume, loop: z.boolean() }).default(defaultMix),
  videos: z.record(key, z.string().regex(/^data:video\/(mp4|webm);base64,[A-Za-z0-9+/]+=*$/)),
  shots: z.record(
    key,
    z.object({
      url: z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/),
      parent: key,
      epoch: z.number().int().nonnegative(),
      name: z.string(),
    }),
  ),
})
function start({ store, files = {}, workspace = {} }) {
  const scene = scenarioWorld(store).create('Сценарий')
  const a = composition('Карта', 'map-' + Object.keys(state(store).maps)[0])
  return {
    format: 'gms.unified',
    version: 1,
    map: pack(store, files, workspace),
    layout: workspace.layout ? JSON.parse(workspace.layout) : JSON.parse(layout().serialize()),
    scenario: {},
    first: scene,
    show: { version: 1, scenes: [a], selected: a.key, contexts: {} },
    assets: {
      grants: {},
      epochs: {},
      fields: {},
      names: {},
      videos: {},
      shots: {},
      audio: {},
      texts: {},
      categories: {},
      mix: defaultMix(),
    },
  }
}
export const blank = () => start({ store: project('Новая карта') })
export async function openProject(raw) {
  // Upgrade on a staging copy. Nothing in the active project changes until commit.
  const data = [1, 2].includes(raw?.format) ? start(unpack(raw)) : structuredClone(raw)
  ensure(data?.format === 'gms.unified' && data.version === 1, 'Неизвестная версия проекта')
  const { store, files, workspace } = unpack(data.map, (t, images) => {
    for (const id of usedFiles(t))
      ensure(
        images[id] || data.assets.audio[id] || data.assets.texts[id] || data.assets.videos[id],
        'Отмена ссылается на удалённый файл',
      )
  })
  const t = state(store).table
  validateTable(t)
  data.tableView = viewSchema.parse(data.tableView)
  const core = layout(data.layout)
  data.activity = activity.parse(data.activity ?? 'original')
  data.spaces ??= {}
  ensure(typeof data.spaces === 'object' && !Array.isArray(data.spaces), 'Компоновки повреждены')
  for (const [mode, value] of Object.entries(data.spaces)) {
    activity.parse(mode)
    ensure(value && typeof value === 'object', 'Компоновка недоступна')
    layout(value)
  }
  validateCanvases(store)
  validateContexts(data.scenario)
  scenarioWorld(store).read(data.first)
  validateState(data.show)
  for (const id of Object.keys(data.assets?.shots ?? {}))
    ensure(id.startsWith('shot-'), 'Неверный ключ снимка')
  const ids = [files, data.assets?.videos, data.assets?.audio, data.assets?.texts].flatMap((v) =>
    Object.keys(v || {}),
  )
  ensure(ids.length === new Set(ids).size, 'Повторный ID материала')
  z.record(key, z.object({}).passthrough()).parse(data.show.contexts)
  z.record(key, z.unknown()).parse(workspace.contexts)
  z.record(key, z.object({ projectId: z.literal(store.projectId) }).passthrough()).parse(
    workspace.cards,
  )
  data.assets = permissions.parse(data.assets)
  if (t) {
    const present = new Set(ids)
    for (const key of usedFiles(t))
      ensure(present.has(key), 'Нет материала · ' + (data.assets.names[key] || key))
    ensure(
      Object.keys(t.details).every((id) => store.get('nodes', id)) &&
        t.combat.order.every((row) => store.get('nodes', row.id)),
      'Нет карточки за столом',
    )
  }
  for (const [id, url] of Object.entries(data.assets.audio)) {
    try {
      await checkAudio(url)
    } catch {
      throw Error('Повреждён звук · ' + (data.assets.names[id] || id))
    }
  }
  for (const [id, shot] of Object.entries(data.assets.shots)) {
    ensure(/^(map|card|scene|file)-/.test(shot.parent) && id !== shot.parent, 'Недопустимый снимок')
    await decode(shot.url)
  }
  workbench(store.projectId, data.preferences)
  const media = new Map()
  for (const [id, url] of Object.entries(files)) media.set(id, await decode(url))
  return { data, core, store, files, media, workspace }
}
export function writer({ db, revision, capture, status, write = save }) {
  let dirty = 0,
    written = 0,
    pending,
    timer,
    locked = false
  function changed() {
    if (locked) return
    dirty++
    status('Изменено')
    clearTimeout(timer)
    timer = setTimeout(() => flush().catch(() => {}), 350)
  }
  async function drain() {
    while (written !== dirty) {
      const ticket = dirty
      status('Запись…')
      try {
        const snapshot = capture()
        revision = await write(db, snapshot, revision, true)
        written = ticket
      } catch (e) {
        status('Не записано · ' + e.message, true)
        throw e
      }
    }
    status('Сохранено локально')
  }
  function flush() {
    clearTimeout(timer)
    if (!pending)
      pending = drain().finally(() => {
        pending = null
      })
    return pending
  }
  return {
    changed,
    flush,
    get busy() {
      return locked || !!pending || written !== dirty
    },
    async replace(data) {
      ensure(!locked, 'Дождитесь завершения открытия')
      locked = true
      try {
        await flush()
        status('Открытие…')
        revision = await write(db, data, revision, true)
      } catch (e) {
        locked = false
        status('Замена отменена · ' + e.message, true)
        throw e
      }
    },
  }
}
