import { Editor } from '@tiptap/core'
import { Step } from '@tiptap/pm/transform'
import { Fragment, Slice } from '@tiptap/pm/model'
import { TextSelection, Selection, NodeSelection } from '@tiptap/pm/state'
import { ensure } from '../../../.deps/cards/core.mjs'
import {
  extensions,
  restoreSelection,
  insertReference,
  mention,
  rearrange,
  position,
  pieceAt,
  equal,
} from './document.mjs'
import { nodeViews, dragType, pieceType } from './views.mjs'

// Documents from Store are immutable. Use editor-local node types, including
// when identical words make matching by text ambiguous (Foundation UI-10).
export function synchronize(ui, steps, selection) {
  const { editor, session } = ui
  const { state, schema, view } = editor
  const doc = schema.nodeFromJSON(session.sync())
  if (doc.eq(state.doc) && !selection) return
  const top = ui.scroll.scrollTop
  let tr = state.tr
  if (steps && !steps.some((s) => s.from === 0 && s.to === state.doc.content.size)) {
    try {
      for (const step of steps) tr = tr.step(Step.fromJSON(schema, step))
    } catch {
      tr = state.tr
    }
  }
  if (!tr.doc.eq(doc)) {
    const { $from, $to } = state.selection
    const offset = $from.depth ? $from.start(1) : 0
    const piece = pieceAt(state)
    tr = state.tr.replaceWith(0, state.doc.content.size, doc.content)
    if (!selection && $from.sameParent($to)) {
      const at = doc.content.content.findIndex((n) => n.attrs.id === piece)
      if (at !== -1) {
        const diff = position(doc, piece) + 1 - offset
        const clamp = (p) => Math.max(0, Math.min(doc.content.size, p + diff))
        tr.setSelection(
          TextSelection.between(tr.doc.resolve(clamp($from.pos)), tr.doc.resolve(clamp($to.pos))),
        )
      }
    }
  }
  if (selection) restoreSelection(tr, selection)
  view.dispatch(tr.setMeta('preventUpdate', true))
  ui.scroll.scrollTop = top
  ui.refresh()
}

function keyboard(ui, e) {
  if (e.isComposing || e.altKey) return false
  if (e.key === 'Escape' && ui.panel) {
    ui.close()
    return true
  }
  if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
    ui.linkPanel()
    return true
  }
  if (!e.ctrlKey && !e.metaKey) return false
  switch (e.code) {
    case 'KeyZ':
      ui.travel(e.shiftKey)
      return true
    case 'KeyY':
      ui.travel(true)
      return true
    case 'KeyF':
      ui.find()
      return true
    case 'KeyK':
      ui.linkPanel()
      return true
    default:
      return false
  }
}

function drop(ui, view, event) {
  const data = event.dataTransfer
  const internal = data.getData(pieceType),
    payload = data.getData(dragType)
  const nexus = data.getData('application/x-nexus-node')
  if (!internal && !payload && !nexus) {
    // Native drags within this editor are schema checked. No foreign HTML.
    if (view.dragging) return false
    event.preventDefault()
    return true
  }
  event.preventDefault()
  ui.try(() => {
    const hit = view.posAtCoords({ left: event.clientX, top: event.clientY })
    ensure(hit, 'Укажите позицию в тексте')
    const $pos = view.state.doc.resolve(hit.pos)
    if (internal) {
      const { canvas, id } = JSON.parse(internal)
      ensure(canvas === ui.context.target && $pos.depth, 'Перетащите фрагмент в пределах полотна')
      const target = $pos.node(1).attrs.id
      if (id !== target)
        ui.dispatch(rearrange(view.state, id, 'before', target), { command: 'scenario.arrange' })
    } else {
      const ref = payload ? JSON.parse(payload) : { kind: 'node', target: nexus }
      ensure(ui.world.resolve(ref), 'Цель недоступна')
      view.dispatch(view.state.tr.setSelection(Selection.near($pos)))
      ui.dispatch(insertReference(view.state, mention(ref.kind, ref.target)), {
        command: 'scenario.link',
      })
    }
    view.focus()
  })
  return true
}

function pasteText(view, e) {
  e.preventDefault()
  const text = e.clipboardData?.getData('text/plain')
  if (!text) return true
  const { state } = view
  const { schema } = state
  const marks = state.storedMarks || state.selection.$from.marks()
  const lines = text.split(/\r\n?|\n/)
  const content = lines.map((line) =>
    schema.nodes.paragraph.create(null, line ? schema.text(line, marks) : null),
  )
  view.dispatch(
    state.tr
      .replaceSelection(new Slice(Fragment.from(content), 1, 1))
      .setMeta('paste', true)
      .scrollIntoView(),
  )
  return true
}

export function createEditor(ui, mount) {
  let before
  const editor = new Editor({
    element: mount,
    content: ui.session.doc,
    extensions: extensions(nodeViews(ui)),
    injectCSS: false,
    editable: ui.writable,
    enableContentCheck: true,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': 'Текст полотна',
        'aria-multiline': 'true',
        spellcheck: 'false',
      },
      handleKeyDown: (_, event) => keyboard(ui, event),
      handleDOMEvents: {
        paste: (view, e) => view.editable && pasteText(view, e),
        dragover: (view, e) => {
          if (
            view.editable &&
            [...e.dataTransfer.types].some(
              (t) => t === dragType || t === pieceType || t === 'application/x-nexus-node',
            )
          ) {
            e.preventDefault()
            e.dataTransfer.dropEffect = e.dataTransfer.types.includes(pieceType) ? 'move' : 'copy'
            return true
          }
          return false
        },
        drop: (view, e) => view.editable && drop(ui, view, e),
        contextmenu: (view, e) => {
          const { selection } = view.state
          if (!view.editable || e.shiftKey || e.target.closest('.sc-link,.sc-handle')) return false
          const hit = view.posAtCoords({ left: e.clientX, top: e.clientY })
          if (hit && (hit.pos < selection.from || hit.pos > selection.to || selection.empty))
            view.dispatch(
              view.state.tr.setSelection(Selection.near(view.state.doc.resolve(hit.pos))),
            )
          e.preventDefault()
          ui.linkPanel({ left: e.clientX, bottom: e.clientY })
          return true
        },
      },
    },
    onTransaction: ({ editor }) => {
      if (ui.editor === editor) ui.syncToolbar()
    },
    onSelectionUpdate: ({ editor }) => {
      if (ui.editor !== editor) return
      const selection = editor.state.selection.toJSON()
      if (!equal(selection, ui.page.selection)) {
        ui.page.selection = selection
        ui.changed()
      }
    },
    onUpdate: ({ editor, transaction, appendedTransactions }) => {
      if (editor !== ui.editor) return
      const extra = transaction.getMeta('scenario') || {}
      const steps = [transaction, ...appendedTransactions].flatMap((t) =>
        t.steps.map((s) => s.toJSON()),
      )
      const doc = editor.getJSON()
      try {
        const s = steps[0]
        const typing =
          !extra.command &&
          !transaction.getMeta('paste') &&
          steps.length === 1 &&
          s.stepType === 'replace' &&
          s.to === s.from &&
          s.slice?.content?.length === 1 &&
          s.slice.content[0].type === 'text'
        ui.session.apply(doc, {
          before,
          after: editor.state.selection.toJSON(),
          steps,
          typing,
          ...extra,
        })
      } catch (error) {
        ui.rejected = true
        if (!extra.command) {
          ui.page.recovery = doc
          ui.page.tool = 'draft'
          ui.page.hidden = false
          ui.changed()
        }
        synchronize(ui, null, before)
        ui.notify(error.message, true)
      }
      ui.refresh()
    },
  })
  editor.on('beforeTransaction', ({ editor, transaction }) => {
    if (transaction.docChanged) before = editor.state.selection.toJSON()
  })
  return editor
}

export function linkRange(editor) {
  const { doc, selection } = editor.state
  const ref =
    selection instanceof NodeSelection && selection.node.type.name === 'mention'
      ? selection.node.attrs
      : null
  const text = doc.textBetween(selection.from, selection.to, ' ', '\uFFFC').trim()
  return { ref, text: !ref && !text.includes('\uFFFC') ? text : '', selection }
}
