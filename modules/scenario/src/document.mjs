// One schema is shared by import, the headless commands and the live editor.
import { getSchema, Node } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import { Plugin, Selection, TextSelection } from '@tiptap/pm/state'
import { ensure, uid, validId } from '../../../.deps/cards/core.mjs'

export const kinds = {
  text: 'Текст',
  note: 'Заметка',
  condition: 'Условие',
  action: 'Действие',
  event: 'Событие',
}
export const types = { node: 'Карточка', scene: 'Сцена', map: 'Карта', media: 'Медиа' }
export const objectRef = (a) => a.kind === 'node' || a.kind === 'scene'
export const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export const piece = (kind = 'text', content = [{ type: 'paragraph' }]) => ({
  type: 'piece',
  attrs: { id: uid(), kind, group: '', shared: false },
  content,
})
export const blank = () => ({ type: 'doc', content: [piece()] })
export const mention = (kind, target, label = '', view = 'compact') => ({
  type: 'mention',
  attrs: { id: uid(), kind, target, label, view },
})

export function extensions(views = {}) {
  return [
    StarterKit.configure({
      document: false,
      undoRedo: false,
      link: false,
      trailingNode: false,
      heading: { levels: [1, 2, 3] },
      codeBlock: false,
      code: false,
      horizontalRule: false,
    }),
    Highlight,
    Node.create({ name: 'doc', topNode: true, content: 'piece+' }),
    Node.create({
      name: 'piece',
      content: 'block+',
      isolating: true,
      defining: true,
      addAttributes: () => ({
        id: { default: null },
        kind: { default: 'text' },
        group: { default: '' },
        shared: { default: false },
      }),
      renderHTML: ({ node }) => ['section', { 'data-piece': node.attrs.id }, 0],
      addNodeView: () => views.piece,
      addProseMirrorPlugins() {
        // Select all + Delete can synthesize the schema's empty section.
        return [
          new Plugin({
            appendTransaction(transactions, _, state) {
              if (!transactions.some((t) => t.docChanged)) return
              let tr
              state.doc.forEach((n, pos) => {
                if (!n.attrs.id)
                  (tr ??= state.tr).setNodeMarkup(pos, undefined, { ...n.attrs, id: uid() })
              })
              return tr
            },
          }),
        ]
      },
    }),
    Node.create({
      name: 'mention',
      group: 'inline',
      inline: true,
      atom: true,
      selectable: true,
      addAttributes: () => ({
        id: { default: null },
        kind: { default: 'node' },
        target: { default: null },
        label: { default: '' },
        view: { default: 'compact' },
      }),
      renderHTML: () => ['span', {}, 'Ссылка'],
      addNodeView: () => views.mention,
    }),
  ]
}

export const schema = getSchema(extensions())
export function visit(node, fn) {
  fn(node)
  node.content?.forEach((c) => visit(c, fn))
}
export function checkDocument(doc) {
  const ids = new Set()
  const parsed = schema.nodeFromJSON(doc)
  parsed.check()
  visit(doc, (n) => {
    const a = n.attrs
    if (n.type === 'mention' || n.type === 'piece') {
      ensure(validId(a.id) && !ids.has(a.id), 'Неверный или повторный ID фрагмента или ссылки')
      ids.add(a.id)
      ensure(typeof a.kind === 'string')
      if (n.type === 'piece')
        ensure(
          Object.hasOwn(kinds, a.kind) &&
            typeof a.group === 'string' &&
            typeof a.shared === 'boolean',
        )
      else
        ensure(
          Object.hasOwn(types, a.kind) &&
            validId(a.target) &&
            typeof a.label === 'string' &&
            ['compact', 'wide'].includes(a.view),
          'Некорректная ссылка',
        )
    }
    if (n.type === 'heading') ensure([1, 2, 3].includes(a.level))
    if (n.type === 'orderedList')
      ensure(
        Number.isSafeInteger(a.start) &&
          (a.type == null || ['1', 'i', 'I', 'a', 'A'].includes(a.type)),
      )
  })
  // Round trip removes unknown fields. Compare structurally, allowing JSON key reordering.
  ensure(sameTree(doc, parsed.toJSON()), 'Неизвестные поля документа')
  return doc
}
function sameTree(x, y) {
  if (x === y) return true
  if (
    !x ||
    !y ||
    typeof x !== 'object' ||
    typeof y !== 'object' ||
    Array.isArray(x) !== Array.isArray(y)
  )
    return false
  return (
    Object.keys(x).length === Object.keys(y).length &&
    Object.keys(x).every((k) => Object.hasOwn(y, k) && sameTree(x[k], y[k]))
  )
}
export function occurrences(doc) {
  const out = []
  visit(doc, (n) => {
    if (n.type === 'mention') out.push(n.attrs)
  })
  return out
}

// The range and the label are independent of the target identity.
export function insertReference(state, ref) {
  const { $from, $to } = state.selection
  ensure($from.sameParent($to) && $from.parent.inlineContent, 'Выберите текст внутри одного абзаца')
  const tr = state.tr.replaceSelectionWith(state.schema.nodeFromJSON(ref), false)
  ensure(tr.docChanged, 'Не удалось вставить ссылку')
  return tr
}
export function pieceAt(state) {
  return state.selection.$from.node(1)?.attrs.id ?? state.doc.firstChild.attrs.id
}
export function position(doc, id) {
  let result
  doc.forEach((p, at) => {
    if (p.attrs.id === id) result = at
  })
  ensure(result !== undefined, 'Фрагмент уже удалён')
  return result
}
export function rearrange(state, id, action, option) {
  const pieces = Array.from(state.doc.content.content),
    i = pieces.findIndex((n) => n.attrs.id === id)
  ensure(i >= 0)
  const row = pieces[i],
    tr = state.tr
  let focus = id
  if (action === 'insert') {
    const fresh = state.schema.nodeFromJSON(piece(option))
    pieces.splice(i + 1, 0, fresh)
    focus = fresh.attrs.id
  } else if (action === 'delete') {
    ensure(pieces.length > 1, 'На полотне нужен хотя бы один фрагмент')
    pieces.splice(i, 1)
    focus = pieces[Math.min(i, pieces.length - 1)].attrs.id
  } else if (action === 'properties') {
    return tr.setNodeMarkup(position(state.doc, id), undefined, { ...row.attrs, ...option, id })
  } else {
    const together = action === 'groupUp' || action === 'groupDown'
    const group = row.attrs.group
    ensure(!together || group, 'Сначала укажите название группы')
    const match = (n) => (together ? n.attrs.group === group : n === row)
    const selected = pieces.filter(match),
      rest = pieces.filter((n) => !match(n))
    let where
    if (action === 'before') {
      where = rest.findIndex((n) => n.attrs.id === option)
      ensure(where >= 0)
    } else {
      const start = pieces.indexOf(selected[0]),
        end = pieces.indexOf(selected.at(-1))
      where = action === 'up' || action === 'groupUp' ? start - 1 : end - selected.length + 2
      ensure(where >= 0 && where <= rest.length, 'Достигнута граница полотна')
    }
    rest.splice(where, 0, ...selected)
    pieces.splice(0, pieces.length, ...rest)
  }
  tr.replaceWith(0, state.doc.content.size, pieces)
  return tr
    .setSelection(Selection.near(tr.doc.resolve(position(tr.doc, focus) + 1)))
    .scrollIntoView()
}

export function matches(doc, term, resolve) {
  const hits = []
  if (!term) return hits
  const q = term.toLocaleLowerCase()
  doc.descendants((n, pos) => {
    if (!n.isTextblock) return
    const line = n.textBetween(0, n.content.size, '', '\uFFFC').toLocaleLowerCase()
    for (let i = line.indexOf(q); i !== -1; i = line.indexOf(q, i + q.length))
      hits.push({ from: pos + i + 1, to: pos + i + q.length + 1 })
    n.forEach((child, offset) => {
      if (child.type.name !== 'mention') return
      const target = resolve(child.attrs)
      if (target && (child.attrs.label || target.name).toLocaleLowerCase().includes(q))
        hits.push({ from: pos + offset + 1, to: pos + offset + 2 })
    })
    return false
  })
  return hits.sort((a, b) => a.from - b.from)
}

export function restoreSelection(tr, json) {
  if (json) {
    try {
      const s = Selection.fromJSON(tr.doc, json)
      if (
        !(s instanceof TextSelection) ||
        (s.$from.parent.inlineContent && s.$to.parent.inlineContent)
      )
        return tr.setSelection(s)
    } catch {
      /* A bookmark may outlive a deleted section. */
    }
  }
  return tr.setSelection(Selection.atStart(tr.doc))
}
