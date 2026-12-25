import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpLeft, Link2, Plus, Unlink } from 'lucide-react'
import { type Entity, type Note, type Relation, kinds, nameOf, uid } from '../world/model'
import { edit, link, unlink, relation } from '../world/commands'
import { world, run, select, stage, flush, accept, dropped, drag, useDesk } from '../app/store'
import { Btn, Field, NodeButton, Picker } from './elements'

// Only plain text and atomic mentions cross the DOM boundary. No HTML is stored.
function read(host: HTMLDivElement) {
  const parts: Note = []
  function push(text: string) {
    if (!text) return
    const last = parts.at(-1)
    if (typeof last === 'string') parts[parts.length - 1] = last + text
    else parts.push(text)
  }
  function visit(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) push(node.nodeValue ?? '')
    else if (node instanceof HTMLElement) {
      if (node.dataset.edge && node.dataset.chip)
        parts.push({ edge: node.dataset.edge, id: node.dataset.chip })
      else if (node.tagName === 'BR') push('\n')
      else {
        if (node.tagName === 'DIV' && node.previousSibling) push('\n')
        node.childNodes.forEach(visit)
      }
    }
  }
  if (host.innerHTML !== '<br>') host.childNodes.forEach(visit)
  return parts
}
function chip(edge: string, id: string, target: Entity) {
  const el = document.createElement('span')
  el.contentEditable = 'false'
  el.dataset.chip = id
  el.dataset.edge = edge
  el.className = 'inline-chip'
  el.draggable = true
  label(el, target)
  return el
}
function label(el: HTMLElement, n: Entity) {
  const content = '⚭ ' + nameOf(n)
  if (el.textContent !== content) el.textContent = content
  el.title = [kinds[n.kind], n.roles, n.kind === 'creature' ? 'HP ' + n.hp + '/' + n.maxHp : n.tags]
    .filter(Boolean)
    .join(' · ')
}
export function Notebook({ n, focus = false }: { n: Entity; focus?: boolean }) {
  const {
    project: {
      book: { world: w },
    },
  } = useDesk()
  const host = useRef<HTMLDivElement>(null),
    cursor = useRef<Range | null>(null),
    dirty = useRef(false)
  const [pick, setPick] = useState(false)
  const links = Object.values(w.edges).filter((e): e is Relation => e.a === n.id && e.kind === 'relation')
  useLayoutEffect(() => {
    const el = host.current!
    if (!dirty.current && JSON.stringify(read(el)) !== JSON.stringify(n.note)) {
      el.replaceChildren(
        ...n.note.map((part) =>
          typeof part === 'string'
            ? document.createTextNode(part)
            : chip(part.edge, part.id, w.nodes[w.edges[part.edge].b]),
        ),
      )
      cursor.current = null
    }
    for (const elChip of el.querySelectorAll<HTMLElement>('[data-edge]')) {
      const edge = w.edges[elChip.dataset.edge!]
      if (edge) label(elChip, w.nodes[edge.b])
    }
  }, [n, w])
  useLayoutEffect(() => {
    if (focus) {
      const el = host.current!
      el.focus()
      const range = document.createRange()
      range.selectNodeContents(el)
      range.collapse(false)
      document.getSelection()?.removeAllRanges()
      document.getSelection()?.addRange(range)
    }
    return () => {
      if (dirty.current) flush()
    }
  }, [])
  function remember() {
    const s = document.getSelection()
    if (s?.rangeCount && host.current?.contains(s.anchorNode)) cursor.current = s.getRangeAt(0).cloneRange()
  }
  function input() {
    const value = read(host.current!)
    remember()
    dirty.current = true
    stage(() => {
      dirty.current = false
      if (world().nodes[n.id]) run(edit(n.id, { note: value }))
    })
  }
  function insert(b: string, edgeId?: string, at?: Range | null) {
    flush()
    const el = host.current!,
      target = world().nodes[b]
    if (!target || n.id === b) return
    const e = edgeId ? world().edges[edgeId] : undefined
    const edge =
      (e?.a === n.id && e.b === b && e.kind === 'relation' ? e : relation(world(), n.id, b))?.id ?? uid()
    const saved = at ?? cursor.current
    el.focus()
    const r = saved && el.contains(saved.commonAncestorContainer) ? saved : document.createRange()
    if (r !== saved) {
      r.selectNodeContents(el)
      r.collapse(false)
    }
    r.deleteContents()
    const next = chip(edge, uid(), target)
    r.insertNode(next)
    r.setStartAfter(next)
    r.collapse(true)
    const s = document.getSelection()
    s?.removeAllRanges()
    s?.addRange(r)
    remember()
    run(link(n.id, b, edge, undefined, read(el)))
  }
  function hit(e: React.SyntheticEvent) {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-edge]')
    const edge = w.edges[el?.dataset.edge ?? '']
    return edge?.kind === 'relation' ? edge : undefined
  }
  return (
    <div className="notebook">
      <div
        className="note"
        role="textbox"
        aria-label="Заметка мастера"
        aria-multiline
        contentEditable
        suppressContentEditableWarning
        ref={host}
        data-hint={n.kind === 'material' ? 'Напишите, что происходит…' : 'Заметка мастера…'}
        onInput={input}
        onBlur={() => {
          remember()
          flush()
        }}
        onMouseUp={remember}
        onKeyUp={remember}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            document.execCommand('insertText', false, '\n')
          }
        }}
        onPaste={(e) => {
          e.preventDefault()
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
        }}
        onClick={(e) => {
          const edge = hit(e)
          if (edge) select(edge.b)
        }}
        onDragStart={(e) => {
          const edge = hit(e)
          if (edge) drag(e, w.nodes[edge.b], edge.id)
          else e.preventDefault()
        }}
        onDragOver={accept}
        onDrop={(e) => {
          const target = dropped(e)
          if (target)
            insert(
              target.id,
              e.dataTransfer.getData('application/x-gms-edge'),
              document.caretRangeFromPoint(e.clientX, e.clientY),
            )
        }}
      />
      <div
        className="palette"
        onDragOver={accept}
        onDrop={(e) => {
          const target = dropped(e)
          if (target) run(link(n.id, target.id, relation(world(), n.id, target.id)?.id ?? uid()))
        }}
      >
        <div className="row">
          <Link2 />
          <span className="grow dim">{links.length ? 'Связи' : 'Перетащи сюда связь'}</span>
          <Btn
            title="Вставить ссылку из Библиотеки"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setPick(true)}
          >
            <Plus />
          </Btn>
        </div>
        {links.map((edge) => (
          <div key={edge.id} className="row relation">
            <NodeButton n={w.nodes[edge.b]} edge={edge.id} />
            <Field
              label="Роль связи"
              className="grow"
              value={edge.role}
              save={(role) => run(link(edge.a, edge.b, edge.id, { role }))}
            />
            <Btn
              title="Вставить в текст"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insert(edge.b, edge.id)}
            >
              <ArrowUpLeft />
            </Btn>
            <Btn title="Убрать связь и оставить имена обычным текстом" onClick={() => run(unlink(edge.id))}>
              <Unlink />
            </Btn>
          </div>
        ))}
      </div>
      {pick && (
        <Picker
          title="Добавить в текст и связи"
          close={() => setPick(false)}
          filter={(v) => v.id !== n.id}
          choose={(id) => insert(id)}
        />
      )}
    </div>
  )
}
