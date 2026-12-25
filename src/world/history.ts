import { enablePatches, produceWithPatches } from 'immer'
import { z } from 'zod'
import { type World, uid, nameOf } from './model'
import { sessionOf } from './queries'

enablePatches()
const nature = z.enum(['plan', 'play'])
export type Nature = z.infer<typeof nature>
const patch = z.object({
  op: z.enum(['add', 'remove', 'replace']),
  path: z.array(z.union([z.string(), z.number()])),
  value: z.unknown().optional(),
})
const op = z.object({
  id: z.uuid(),
  prev: z.uuid().optional(),
  seq: z.int().positive(),
  time: z.number(),
  session: z.uuid().optional(),
  nature,
  label: z.string(),
  targets: z.array(z.object({ id: z.uuid(), name: z.string() })),
  before: z.array(patch),
  after: z.array(patch),
  fact: z.boolean(),
})
const snapshot = z.object({
  id: z.uuid(),
  parent: z.uuid().optional(),
  first: z.int().positive(),
  last: z.int().positive(),
  reason: z.string(),
})
export const historySchema = z.object({ ops: z.array(op), shots: z.array(snapshot) })
export type Operation = z.infer<typeof op>
export type Book = z.infer<typeof historySchema> & { world: World }
export const newBook = (world: World): Book => ({ world, ops: [], shots: [] })
export type Command = (draft: World) => {
  label: string
  ids: string[]
  nature?: Nature
  boundary?: boolean
  fact?: boolean
}
export const firstOpen = (book: Book) => (book.shots.at(-1)?.last ?? 0) + 1
export function seal(book: Book, reason: string): Book {
  const first = firstOpen(book)
  if (first > book.ops.length) return book
  const shot = {
    id: uid(),
    parent: book.shots.at(-1)?.id,
    first,
    last: book.ops.length,
    reason: reason.trim() || 'Ручной слепок',
  }
  return { ...book, shots: [...book.shots, shot] }
}
export function execute(book: Book, cmd: Command, mode: Nature): Book {
  let event!: ReturnType<Command>
  const [world, after, before] = produceWithPatches(book.world, (w) => {
    event = cmd(w)
  })
  // A deliberate session mark is itself a fact, even without a change to its subject.
  if (!after.length && !event.fact) return book
  const nature = event.nature ?? mode
  const prev = book.ops.at(-1)
  const session = (sessionOf(world) ?? sessionOf(book.world))?.id
  const boundary = event.boundary || prev?.session !== session
  const reason = boundary ? 'Граница сессии' : 'Смена действия'
  const base = boundary || prev?.nature !== nature ? seal(book, reason) : book
  const targets = Array.from(new Set(event.ids)).map((id) => ({
    id,
    name: nameOf(world.nodes[id] ?? book.world.nodes[id]),
  }))
  const entry: Operation = {
    id: uid(),
    prev: prev?.id,
    seq: book.ops.length + 1,
    time: Date.now(),
    session,
    nature,
    label: event.label,
    targets,
    before: before as Operation['before'],
    after: after as Operation['after'],
    fact: event.fact ?? false,
  }
  const next = { ...base, world, ops: [...base.ops, entry] }
  return event.boundary && !sessionOf(world) ? seal(next, event.label) : next
}
export function validateHistory(book: Book) {
  const sessions = new Set(book.world.sessions.map((s) => s.id))
  if (
    book.ops.some(
      (o, i) =>
        o.seq !== i + 1 || o.prev !== book.ops[i - 1]?.id || (o.session && !sessions.has(o.session)),
    ) ||
    book.shots.some(
      (s, i) =>
        s.parent !== book.shots[i - 1]?.id ||
        s.first !== (book.shots[i - 1]?.last ?? 0) + 1 ||
        s.first > s.last ||
        s.last > book.ops.length,
    )
  )
    throw Error('Повреждена последовательность журнала')
}
