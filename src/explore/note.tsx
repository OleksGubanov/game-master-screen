import { useLayoutEffect, useRef, useState } from 'react'
import { Extension, type Editor, type JSONContent } from '@tiptap/core'
import { EditorContent, useEditor } from '@tiptap/react'
import { NodeSelection, Plugin, Selection, TextSelection, type Transaction } from '@tiptap/pm/state'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import Placeholder from '@tiptap/extension-placeholder'
import { Bold, ChevronDown, ChevronUp, Highlighter, ImagePlus, Italic, Link2, List, ListOrdered, LockKeyhole, Plus, Quote, Redo, Search, Underline, Undo, UserPlus, X } from 'lucide-react'
import { dropped, type PanelProps } from '../panel'
import type { Entity, Kind } from '../domain/types'
import { backlinks, resolveRef, resourceType } from './data'
import { Glyph, KindOptions, SearchInput, useResults } from './shared'
import { AssetImage, EntityRef, LinkedWorld, PrivateBlock } from './nodes'
import { broadcast, external, owns, register, syncDocument, take } from './sync'

const emptyDoc = { type: 'doc', content: [{ type: 'paragraph' }] }
const chip = (target: string, expanded = false) => ({ type: 'entityRef', attrs: { target, expanded } })
const image = (assetId: string) => ({ type: 'image', attrs: { assetId } })

function createNote(p: PanelProps) {
  const id = p.create('note', 'Новое полотно', { doc: emptyDoc })
  if (id) p.setView({ target: id })
}
export function NoteEditor(p: PanelProps) {
  const notes = Object.values(p.world.nodes).filter(n => n.kind === 'note' && !n.archived)
  const note = notes.find(n => n.id === p.view.target) ?? notes[0]
  if (!note) return <div className="ex ex-empty"><button onClick={() => createNote(p)}><Plus/> Создать полотно</button></div>
  const key = p.projectId + ':' + note.id
  return <DocumentEditor key={key} docKey={key} p={p} note={note} notes={notes}/>
}

function findText(editor: Editor, text: string, step: number) {
  if (!text) return
  const query = text.toLowerCase()
  const found: {from: number; to: number}[] = []
  editor.state.doc.descendants((n, start) => {
    if (!n.isTextblock) return
    const line = n.textBetween(0, n.content.size, '', '\uFFFC').toLowerCase()
    for (let i = line.indexOf(query); i >= 0; i = line.indexOf(query, i + query.length)) {
      found.push({ from: start + i + 1, to: start + i + query.length + 1 })
    }
    return false
  })
  const at = editor.state.selection.from
  const hit = step > 0 ? found.find(x => x.from > at) ?? found[0] : found.reverse().find(x => x.from < at) ?? found[0]
  if (hit) editor.chain().setTextSelection(hit).scrollIntoView().run()
  return !!hit
}

// Imported assets are referenced by stable ID. Map the drop position through
// intervening keystrokes while the host writes the file.
async function importFiles(editor: Editor, p: PanelProps, key: string, files: File[], pos?: number) {
  let where = pos == null ? editor.state.selection.getBookmark() :
    Selection.near(editor.state.doc.resolve(pos)).getBookmark()
  const map = ({ transaction }: { transaction: Transaction }) => { where = where.map(transaction.mapping) }
  editor.on('transaction', map)
  try {
    const ids = await p.files(files)
    if (!ids.length) return
    if (!owns(key, editor) || editor.isDestroyed) return p.notify('Ресурсы сохранены в Библиотеке')
    const target = where.resolve(editor.state.doc)
    const content = ids.map((id, i) => files[i]?.type.startsWith('image/') ? image(id) : chip(id))
    editor.chain().focus().insertContentAt({ from: target.from, to: target.to }, content).run()
  } catch (error) { p.notify(String(error)) }
  finally { editor.off('transaction', map) }
}

function DocumentEditor({ docKey, p, note, notes }: { docKey: string; p: PanelProps; note: Entity; notes: Entity[] }) {
  const [writing, setWriting] = useState(false)
  const [mode, setMode] = useState<'find' | 'ref' | 'new' | 'title' | 'links' | ''>('')
  const [term, setTerm] = useState('')
  const [kind, setKind] = useState<Kind>('person')
  const file = useRef<HTMLInputElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const latest = useRef(p)
  latest.current = p
  const recovery = 'note:' + note.id
  const editor = useEditor({
    content: note.doc ?? emptyDoc,
    shouldRerenderOnTransaction: true, injectCSS: false,
    extensions: [
      StarterKit.configure({ link: false, trailingNode: false }),
      Placeholder.configure({ placeholder: 'Начните писать или перетащите сюда объект из Дерева…' }),
      Highlight, EntityRef, AssetImage, PrivateBlock,
      Extension.create({
        name: 'oneWriter',
        addProseMirrorPlugins() {
          return [new Plugin({ filterTransaction: tr => !tr.docChanged || tr.getMeta(external) || owns(docKey, this.editor) })]
        }
      })
    ],
    onSelectionUpdate({ editor }) {
      if (editor.isDestroyed) return
      latest.current.setView({ cursor: { doc: note.id, selection: editor.state.selection.toJSON() } })
    },
    onUpdate({ editor, transaction, appendedTransactions }) {
      if (!owns(docKey, editor)) return
      const doc = editor.getJSON()
      if (!latest.current.patch(note.id, { doc }, 'Текст')) {
        latest.current.draft(recovery, doc)
        latest.current.notify('Текст не записан. Сохранён отдельный черновик.')
        return
      }
      broadcast(docKey, editor, [transaction, ...appendedTransactions])
    },
    editorProps: {
      attributes: { 'aria-label': 'Текст полотна', role: 'textbox', 'aria-multiline': 'true' },
      handlePaste(_view, event) {
        const files = Array.from(event.clipboardData?.files ?? [])
        if (!files.length || !owns(docKey, editor)) return false
        void importFiles(editor, latest.current, docKey, files)
        return true
      },
      handleKeyDown(_view, event) {
        if (!event.isComposing && (event.ctrlKey || event.metaKey) && event.code === 'KeyF') {
          setTerm(''); setMode('find')
          return true
        }
        return false
      }
    }
  }, [docKey])
  const matches = useResults(p, { query: mode === 'ref' ? term : '' })
  useLayoutEffect(() => {
    const unregister = register(docKey, editor, setWriting)
    const cursor = p.view.cursor
    if (cursor?.doc === note.id) {
      try {
        const sel = Selection.fromJSON(editor.state.doc, cursor.selection)
        editor.view.dispatch(editor.state.tr.setSelection(sel))
      } catch { /* Cursor may refer to a longer version before checkout. */ }
    }
    if (scroll.current && p.view.scrollDoc === note.id) scroll.current.scrollTop = p.view.docScroll ?? 0
    return unregister
  }, [docKey, editor])
  useLayoutEffect(() => {
    if (!editor.isDestroyed) syncDocument(editor, editor.schema.nodeFromJSON(note.doc ?? emptyDoc))
  }, [editor, note.doc])
  const current = editor.state.selection
  const attr = current instanceof NodeSelection && current.node.type.name === 'entityRef' ? current.node.attrs : null
  function insert(content: JSONContent) {
    if (owns(docKey, editor)) editor.chain().focus().insertContent(content).run()
    setMode('')
  }
  function search(step: number) {
    if (term && !findText(editor, term, step)) p.notify('Текст не найден')
  }
  function create() {
    if (!writing || !term.trim()) return
    const id = p.create(kind, term.trim())
    if (id) insert(chip(id))
  }
  const tools = [
    ['Жирный', Bold, 'bold', () => editor.chain().focus().toggleBold().run()],
    ['Курсив', Italic, 'italic', () => editor.chain().focus().toggleItalic().run()],
    ['Подчёркнутый', Underline, 'underline', () => editor.chain().focus().toggleUnderline().run()],
    ['Выделить цветом', Highlighter, 'highlight', () => editor.chain().focus().toggleHighlight().run()],
    ['Маркированный список', List, 'bulletList', () => editor.chain().focus().toggleBulletList().run()],
    ['Нумерованный список', ListOrdered, 'orderedList', () => editor.chain().focus().toggleOrderedList().run()],
    ['Цитата', Quote, 'blockquote', () => editor.chain().focus().toggleBlockquote().run()],
    ['Приватный блок', LockKeyhole, 'privateBlock', () => editor.chain().focus().toggleWrap('privateBlock').run()],
    ['Вставить ссылку', Link2, '', () => { setMode('ref'); setTerm('') }],
    ['Вставить изображение', ImagePlus, '', () => file.current?.click()],
    ['Создать из выделения', UserPlus, '', () => {
      setMode('new')
      setTerm(editor.state.doc.textBetween(current.from, current.to, ' ').trim().slice(0, 160))
    }],
    ['Отменить ввод', Undo, '', () => editor.chain().focus().undo().run()],
    ['Повторить ввод', Redo, '', () => editor.chain().focus().redo().run()]
  ] as const
  return <section className="ex ex-note" onKeyDown={e => {
    if (e.key === 'Escape' && mode && !e.nativeEvent.isComposing) {
      setMode(''); e.stopPropagation(); editor.commands.focus()
    }
  }}>
    <div className="ex-bar">
      <select aria-label="Полотно" className="ex-grow" value={note.id} onChange={e => p.setView({ target: e.target.value })}>
        {notes.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
      </select>
      <button title="Новое полотно" onClick={() => createNote(p)}><Plus/></button>
      <button onClick={() => { setTerm(note.name); setMode('title') }} title="Название полотна">Имя</button>
      <button onClick={() => setMode('links')} title="Обратные ссылки"><Link2/></button>
      <button title="Поиск в полотне" onClick={() => { setMode('find'); setTerm('') }}><Search/></button>
    </div>
    {p.drafts[recovery] && writing && <div className="ex-bar">
      <button onClick={() => {
        if (p.patch(note.id, {doc: p.drafts[recovery]}, 'Текст')) p.draft(recovery, null)
      }}>Восстановить черновик</button>
    </div>}
    {writing ? <div className="ex-bar ex-tools">
      <select title="Стиль текста" value={editor.getAttributes('heading').level ?? 0}
        onChange={e => e.target.value === '0' ? editor.chain().focus().setParagraph().run() :
          editor.chain().focus().setHeading({ level: Number(e.target.value) as 1 | 2 | 3 }).run()}>
        <option value="0">Абзац</option>{[1,2,3,4,5,6].map(n => <option key={n} value={n}>H{n}</option>)}
      </select>
      {tools.map(([title, Icon, name, action]) => <button title={title} aria-label={title} key={title}
        aria-pressed={!!name && editor.isActive(name)} onMouseDown={e => e.preventDefault()} onClick={action}><Icon/></button>)}
      <input type="file" accept="image/*" hidden ref={file} multiple onChange={e => {
        const items = Array.from(e.target.files ?? [])
        if (items.length) void importFiles(editor, p, docKey, items)
        e.target.value = ''
      }}/>
    </div> : <div className="ex-bar ex-muted">Только чтение · синхронизируется
      <button onClick={() => take(docKey, editor) ? editor.commands.focus() : p.notify('Завершите ввод в активном окне')}>Взять управление</button>
    </div>}
    {attr && writing && <div className="ex-bar">
      <input placeholder="Своя подпись" value={attr.label} onChange={e => editor.commands.updateAttributes('entityRef', { label: e.target.value })}/>
      <input placeholder="Слот владельца" value={attr.slot} onChange={e => editor.commands.updateAttributes('entityRef', { slot: e.target.value })}/>
    </div>}
    {mode && <div className="ex-fly" key={mode}>
      <form className="ex-bar" onSubmit={e => {
        e.preventDefault()
        if (mode === 'new') create()
        if (mode === 'find') search(1)
        if (mode === 'title' && term.trim() && p.patch(note.id, { name: term.trim() }, 'Название полотна')) setMode('')
        if (mode === 'ref' && matches[0]) insert(chip(matches[0].id))
      }}>
        {mode === 'new' && <select aria-label="Тип объекта" value={kind} onChange={e => setKind(e.target.value as Kind)}><KindOptions/></select>}
        {mode !== 'links' ? <SearchInput focus query={term} change={setTerm} title={mode === 'new' || mode === 'title' ? 'Название' : 'Найти'}/> : 'Обратные ссылки'}
        {mode === 'new' && <button>Создать</button>}
        {mode === 'title' && <button>Применить</button>}
        {mode === 'find' && <><button type="button" onClick={() => search(-1)} title="Назад"><ChevronUp/></button><button title="Далее"><ChevronDown/></button></>}
        <button type="button" title="Закрыть" onClick={() => setMode('')}><X/></button>
      </form>
      {mode === 'ref' && matches.slice(0, 60).map(n => <div className="ex-choice" key={n.id}>
        <button onClick={() => insert(chip(n.id))}><Glyph node={n}/>{n.name}</button>
        <button onClick={() => insert(chip(n.id, true))}>Встроить</button>
        {resourceType(n) === 'image' && <button onClick={() => insert(image(n.id))}>Фото</button>}
      </div>)}
      {mode === 'links' && backlinks(p.world, note.id).map(n => <button key={n.id} onClick={() => p.open('note', n.id)}>{n.name}</button>)}
    </div>}
    <div ref={scroll} className="ex-scroll ex-pages"
      onScroll={e => p.setView({ scrollDoc: note.id, docScroll: e.currentTarget.scrollTop })}
      onDragOverCapture={e => {
        if (e.dataTransfer.types.some(type => type === 'application/x-gms' || type === 'Files')) e.preventDefault()
      }}
      onDropCapture={e => {
        const node = resolveRef(p.world, dropped(e))
        const files = Array.from(e.dataTransfer.files)
        if (!node && !files.length) return
        e.preventDefault()
        e.stopPropagation()
        if (!owns(docKey, editor)) return p.notify('Сначала возьмите управление')
        const pos = editor.view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos
        if (files.length) void importFiles(editor, p, docKey, files, pos)
        else if (node) {
          if (pos != null) editor.view.dispatch(editor.state.tr.setSelection(Selection.near(editor.state.doc.resolve(pos))))
          insert(resourceType(node) === 'image' && !e.altKey ? image(node.id) : chip(node.id, e.shiftKey))
        }
      }}>
      <LinkedWorld.Provider value={{...p}}><EditorContent editor={editor}/></LinkedWorld.Provider>
    </div>
    <div className="ex-status"><span>{current instanceof TextSelection ? 'Курсор ' + current.head : 'Объект'}</span>
      <span>{current.empty ? 'Перетащите объект или файл' : 'Выделено ' + (current.to - current.from)}</span></div>
  </section>
}
