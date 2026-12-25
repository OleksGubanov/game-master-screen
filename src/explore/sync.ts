import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { EditorState, type Transaction } from '@tiptap/pm/state'
import { Step } from '@tiptap/pm/transform'

const peers = new Map<string, Set<Editor>>()
const owners = new Map<string, Editor>()
const notify = new WeakMap<Editor, (value: boolean) => void>()
export const external = 'gms-external'
export const owns = (id: string, editor: Editor) => owners.get(id) === editor

// Preserve the view, selection and marks. Local undo never crosses a handoff
// or a world checkout, even when the two versions happen to have equal text.
function clearHistory(editor: Editor) {
  const { doc, selection, storedMarks, plugins } = editor.state
  editor.view.updateState(EditorState.create({ doc, selection, storedMarks, plugins }))
}
export function take(id: string, editor: Editor) {
  const previous = owners.get(id)
  if (previous === editor) return true
  if (previous?.view.composing || !peers.get(id)?.has(editor)) return false
  previous?.setEditable(false, false)
  if (previous) notify.get(previous)?.(false)
  owners.set(id, editor)
  clearHistory(editor)
  editor.setEditable(true, false)
  notify.get(editor)?.(true)
  return true
}

export function register(id: string, editor: Editor, changed: (value: boolean) => void) {
  notify.set(editor, changed)
  const set = peers.get(id) ?? new Set<Editor>()
  set.add(editor)
  peers.set(id, set)
  if (!owners.has(id)) take(id, editor)
  else { editor.setEditable(false, false); changed(false) }
  return () => {
    set.delete(editor)
    notify.delete(editor)
    if (owns(id, editor)) {
      owners.delete(id)
      const next = set.values().next().value
      if (next) take(id, next)
    }
    if (!set.size) peers.delete(id)
  }
}

function applyExternal(editor: Editor, tr: Transaction) {
  editor.view.dispatch(tr.setMeta(external, true).setMeta('addToHistory', false).setMeta('preventUpdate', true))
}

// Deliver the actual steps, including appended transactions. Equal substrings
// are ambiguous in a text diff, so only use a diff for out-of-band changes.
export function broadcast(id: string, source: Editor, batch: Transaction[]) {
  if (!owns(id, source)) return
  for (const peer of peers.get(id) ?? []) {
    if (source === peer || peer.isDestroyed) continue
    // Each Tiptap instance owns a separate Schema, even with identical
    // extensions. Steps carry node types from their source schema.
    const schema = peer.schema
    const local = (doc: Node) => doc.type.schema === schema ? doc : schema.nodeFromJSON(doc.toJSON())
    const next = local(source.state.doc)
    if (peer.state.doc.eq(next)) continue
    let tr = peer.state.tr
    if (tr.doc.eq(local(batch[0].before))) {
      for (const tx of batch) for (const step of tx.steps) tr = tr.step(Step.fromJSON(schema, step.toJSON()))
    }
    if (tr.doc.eq(next)) applyExternal(peer, tr)
    else syncDocument(peer, next)
  }
}

export function delta(state: EditorState, next: Node) {
  const a = state.doc.content, b = next.content
  const start = a.findDiffStart(b)
  if (start == null) return null
  const end = a.findDiffEnd(b)!
  const overlap = Math.max(0, start - Math.min(end.a, end.b))
  return state.tr.replace(start, end.a + overlap, next.slice(start, end.b + overlap))
}

export function syncDocument(editor: Editor, next: Node) {
  const tr = delta(editor.state, next)
  if (!tr) return
  applyExternal(editor, tr)
  clearHistory(editor)
}
