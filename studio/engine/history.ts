import { applyPatches, enablePatches, produceWithPatches, type Patch } from 'immer'
import type { Book } from '../data/model'

enablePatches()
type Step = { before: Book; after: Book; forward: Patch[]; inverse: Patch[]; gesture?: symbol }
const past: Step[] = [],
  future: Step[] = []
export const canUndo = () => past.length > 0
export const canRedo = () => future.length > 0
export function clearHistory() {
  past.length = future.length = 0
}

export function editBook(before: Book, edit: (b: Book) => void, record: boolean | symbol) {
  const [after, forward, inverse] = produceWithPatches(before, edit)
  if (before === after) return before
  if (record) {
    future.length = 0
    const last = past.at(-1)
    if (
      typeof record === 'symbol' &&
      last?.gesture === record &&
      last.after === before &&
      last.forward.length === 1 &&
      forward.length === 1 &&
      forward[0].op === 'replace' &&
      JSON.stringify(last.forward[0].path) === JSON.stringify(forward[0].path)
    ) {
      last.after = after
      last.forward = [{ ...last.forward[0], value: forward[0].value }]
    } else {
      past.push({
        before,
        after,
        forward,
        inverse,
        gesture: typeof record === 'symbol' ? record : undefined,
      })
      if (past.length > 40) past.shift()
    }
  }
  return after
}

// A deletion may have replaced the entire list or shifted its indices. Keep
// later inline names on the surviving objects, matching by ID within that list.
function keepNames<T extends { id: string; name: string }>(before: T[], after: T[]) {
  if (before.length === after.length) return
  const names = new Map(before.map((x) => [x.id, x.name]))
  after.forEach((item, i) => {
    const name = names.get(item.id)
    if (name !== undefined && name !== item.name) after[i] = { ...item, name }
  })
}

function keepIndependent(book: Book, expected: Book, draft: Book) {
  const { desk, mix } = book
  if (desk !== expected.desk) {
    keepNames(desk.layouts, draft.desk.layouts)
    if (desk.active !== expected.desk.active && draft.desk.layouts.some(l => l.id === desk.active))
      draft.desk.active = desk.active
    for (const [scene, view] of Object.entries(desk.view))
      if (view !== expected.desk.view[scene] &&
          draft.world.scenes.find(s => s.id === scene)?.views.some(v => v.id === view))
        draft.desk.view[scene] = view
  }
  if (mix !== expected.mix && mix.lists && draft.mix.lists) keepNames(mix.lists, draft.mix.lists)
  if (book.runs !== expected.runs)
    book.runs.forEach((run, i) => {
      for (const [id, layers] of Object.entries(run.layers ?? {})) {
        const current = draft.runs[i]
        if (current?.id !== run.id) continue
        const list = current.layers?.[id]
        if (list) keepNames(layers, list)
      }
    })
  if (book.world !== expected.world) keepNames(book.world.assets, draft.world.assets)
  if (book.world !== expected.world)
    book.world.scenes.forEach((scene, i) => {
      const current = draft.world.scenes[i]
      if (current?.id !== scene.id) return
      scene.views.forEach((view, j) => {
        const target = current.views[j]
        if (target?.id === view.id && target.layers && view.layers)
          keepNames(view.layers, target.layers)
      })
    })
}

export function replay(book: Book, redo: boolean) {
  const from = redo ? future : past
  const step = from.at(-1)
  if (!step) return
  const expected = redo ? step.before : step.after
  let next = redo ? step.after : step.before
  if (book !== expected) {
    // Capture the actual inverse. Undoing creation after a rename must allow
    // Redo to restore the edited object, even after another independent edit.
    const [result, applied, reverse] = produceWithPatches(book, draft => {
      applyPatches(draft, redo ? step.forward : step.inverse)
      keepIndependent(book, expected, draft)
    })
    next = result
    step.before = redo ? book : next
    step.after = redo ? next : book
    step.forward = redo ? applied : reverse
    step.inverse = redo ? reverse : applied
  }
  from.pop()
  ;(redo ? past : future).push(step)
  return next
}

// Only structural edits can remove files. Independent stage drafts and audio
// queues can start using one of them after the original step was recorded.
export function removing(redo:boolean) {
  const step=(redo?future:past).at(-1)
  if(!step)return []
  const from=redo?step.before:step.after, to=redo?step.after:step.before
  if(from.world.assets===to.world.assets)return []
  const keep=new Map(to.world.assets.map(a=>[a.id,a.src]))
  return from.world.assets.filter(a=>keep.get(a.id)!==a.src)
}
