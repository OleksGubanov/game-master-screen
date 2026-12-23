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

// The reference shortcut is valid only when nothing intervened. Otherwise
// replay the changed paths on the current book, never a previous whole book.
export function replay(book: Book, redo: boolean) {
  const from = redo ? future : past
  const step = from.at(-1)
  if (!step) return
  const next =
    book === (redo ? step.before : step.after)
      ? redo
        ? step.after
        : step.before
      : applyPatches(book, redo ? step.forward : step.inverse)
  from.pop()
  ;(redo ? past : future).push(step)
  return next
}
