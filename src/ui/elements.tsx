import { useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from 'react'
import {
  BookOpen,
  Boxes,
  Castle,
  Compass,
  Eye,
  FileText,
  FolderTree,
  Globe2,
  History,
  Image as Picture,
  Layers3,
  LibraryBig,
  Link2,
  Map as MapIcon,
  MapPin,
  Network,
  NotebookPen,
  PanelTop,
  PersonStanding,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Sword,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { kinds, keys, type Kind, type Entity, nameOf } from '../world/model'
import { search, where } from '../world/queries'
import { type AreaId, type Editor } from '../app/layout'
import {
  drag,
  useDesk,
  world,
  select,
  focusNow,
  add,
  upload,
  stage,
  flush,
  area,
  current,
} from '../app/store'
import type { create } from '../world/commands'
export const editorIcons: Record<Editor, LucideIcon> = {
  canvas: NotebookPen,
  map: MapIcon,
  tree: FolderTree,
  properties: SlidersHorizontal,
  history: History,
  library: LibraryBig,
  web: Network,
  session: Play,
  deck: PanelTop,
}
const icons: Record<Kind, LucideIcon> = {
  material: FileText,
  creature: PersonStanding,
  item: Sword,
  group: Users,
  canvas: BookOpen,
  map: MapIcon,
  zone: MapPin,
  image: Picture,
  adventure: Castle,
  campaign: Globe2,
}
export function Glyph({ kind, size = 16 }: { kind: Kind; size?: number }) {
  const Icon = icons[kind]
  return <Icon className={'kind ' + kind} size={size} />
}
export function Btn({
  title,
  children,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { title: string }) {
  return (
    <button type="button" className={className} aria-label={title} title={title} {...props}>
      {children}
    </button>
  )
}
export function Empty({
  icon: Icon = Boxes,
  title,
  children,
}: {
  icon?: LucideIcon
  title: string
  children?: ReactNode
}) {
  return (
    <div className="empty">
      <Icon size={28} strokeWidth={1.35} />
      <strong>{title}</strong>
      {children}
    </div>
  )
}
export function Dialog({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    const field = d.querySelector<HTMLInputElement>('[data-first]')
    field?.focus()
    field?.select()
    return () => {
      d.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-content">
        <div className="row heading">
          <h2>{title}</h2>
          <Btn title="Закрыть" onClick={close}>
            <X />
          </Btn>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function NameForm({
  placeholder,
  initial = '',
  submit,
  action = 'Создать',
}: {
  placeholder: string
  initial?: string
  submit: (value: string) => void
  action?: string
}) {
  const [value, set] = useState(initial)
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim()) submit(value.trim())
      }}
    >
      <input
        className="grow"
        data-first
        value={value}
        aria-label={placeholder}
        placeholder={placeholder}
        onChange={(e) => set(e.target.value)}
      />
      <button disabled={!value.trim()} className="primary">
        {action}
      </button>
    </form>
  )
}
export function Field({
  value,
  save,
  label,
  multi = false,
  number = false,
  className = '',
  placeholder,
  first = false,
}: {
  value: string | number
  save: (v: string) => void
  label: string
  multi?: boolean
  number?: boolean
  className?: string
  placeholder?: string
  first?: boolean
}) {
  const [local, set] = useState(String(value))
  const focused = useRef(false)
  useEffect(() => {
    if (!focused.current) set(String(value))
  }, [value])
  const props = {
    className,
    'aria-label': label,
    title: label,
    placeholder: placeholder ?? label,
    value: local,
    'data-first': first || undefined,
    onFocus: () => {
      focused.current = true
    },
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const v = e.target.value
      set(v)
      stage(() => {
        if (!number || (v.trim() && Number.isFinite(+v))) save(v)
      })
    },
    onBlur: () => {
      focused.current = false
      flush()
      set(String(value))
    },
  }
  if (multi) return <textarea {...props} rows={3} />
  return (
    <input
      {...props}
      type={number ? 'number' : 'text'}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}
export function fileInput(accept: string, cb: (f: File) => void) {
  const el = document.createElement('input')
  el.type = 'file'
  el.accept = accept
  el.onchange = () => {
    const f = el.files?.[0]
    if (f) cb(f)
  }
  el.click()
}
export function imageInput(owner?: string, done?: (id: string) => void) {
  fileInput('image/png,image/webp,image/jpeg', async (f) => {
    const id = await upload(f, owner)
    if (id) done?.(id)
  })
}
export function NodeButton({
  n,
  choose = select,
  edge,
  small = false,
}: {
  n: Entity
  choose?: (id: string) => void
  edge?: string
  small?: boolean
}) {
  const hint = [
    kinds[n.kind],
    nameOf(n),
    n.roles,
    n.kind === 'creature' ? 'HP ' + n.hp + ' / ' + n.maxHp : '',
    where(world(), n.id),
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <Btn
      className={'chip ' + (small ? 'small' : '')}
      title={hint}
      draggable
      onDragStart={(e) => drag(e, n, edge)}
      onClick={() => choose(n.id)}
      onContextMenu={(e) => {
        e.preventDefault()
        focusNow(n.id)
      }}
    >
      <Link2 size={13} />
      <Glyph kind={n.kind} size={14} />
      <span>{nameOf(n)}</span>
    </Btn>
  )
}
export function Now({ id }: { id: string }) {
  const active = useDesk().ui.now.includes(id)
  return (
    <Btn
      title={active ? 'Убрать из «Сейчас»' : 'В «Сейчас»'}
      className={active ? 'active' : ''}
      onClick={() => focusNow(id)}
    >
      <Compass />
    </Btn>
  )
}
export function OpenIn({ n }: { n: Entity }) {
  if (n.kind !== 'canvas' && n.kind !== 'map' && n.kind !== 'zone') return null
  function open(id: AreaId) {
    if (n.kind === 'canvas') area(id, { editor: 'canvas', canvas: n.id, collapsed: false })
    else
      area(id, {
        editor: 'map',
        map:
          n.kind === 'map'
            ? n.id
            : Object.values(world().nodes).find((v) => v.kind === 'map' && v.zone === n.id)?.id,
        collapsed: false,
      })
  }
  return (
    <div className="row">
      <Eye />
      Открыть{' '}
      <Btn title="Открыть в первой области" onClick={() => open('a')}>
        Слева
      </Btn>
      <Btn title="Открыть во второй области" onClick={() => open('b')}>
        Справа
      </Btn>
    </div>
  )
}
type CreateOptions = Parameters<typeof create>[3]
export function Creator({
  close,
  done,
  initial,
  options,
  allow = keys,
}: {
  close: () => void
  done?: (id: string) => void
  initial?: Kind
  options?: CreateOptions
  allow?: Kind[]
}) {
  const [kind, set] = useState<Kind>(initial ?? allow[0])
  function finish(id: string) {
    done?.(id)
    close()
  }
  return (
    <Dialog title={allow.length === 1 ? 'Создать · ' + kinds[kind] : 'Новый узел'} close={close}>
      {allow.length > 1 && (
        <div className="types">
          {allow.map((k) => (
            <Btn key={k} className={kind === k ? 'active' : ''} title={kinds[k]} onClick={() => set(k)}>
              <Glyph kind={k} />
              {kinds[k]}
            </Btn>
          ))}
        </div>
      )}
      {(kind === 'map' || kind === 'zone') && <p>Создадим зону и её карту. Размер и фон можно изменить.</p>}
      {kind === 'image' ? (
        <Btn title="Выбрать файл" className="primary" onClick={() => imageInput(undefined, finish)}>
          Выбрать изображение
        </Btn>
      ) : (
        <NameForm
          placeholder="Название"
          submit={(value) => {
            const id = add(kind, value, options)
            if (id) finish(id)
          }}
        />
      )}
    </Dialog>
  )
}
export function Browse({
  choose = select,
  filter,
  extra,
}: {
  choose?: (id: string) => void
  filter?: (n: Entity) => boolean
  extra?: ReactNode
}) {
  const { ui, images } = useDesk()
  const [query, setQuery] = useState(''),
    [kind, setKind] = useState(''),
    [archive, setArchive] = useState(false),
    [all, setAll] = useState(false)
  const nodes = search(world(), query, all ? [] : ui.now, all ? [] : ui.recent).filter(
    (n) => (!filter || filter(n)) && (!kind || n.kind === kind) && (archive || !n.archived),
  )
  return (
    <div className="stack catalog">
      <div className="row">
        <label className="search grow">
          <Search />
          <input
            data-first
            placeholder="Имя, роль или тег"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {extra}
      </div>
      <div className="row wrap">
        <select
          aria-label="Тип узла"
          className="grow"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="">Все типы</option>
          {keys.map((k) => (
            <option key={k} value={k}>
              {kinds[k]}
            </option>
          ))}
        </select>
        <Btn
          title="Приоритет контекста или весь мир"
          onClick={() => setAll(!all)}
          className={!all ? 'accent' : ''}
        >
          {all ? <Globe2 /> : <Compass />}
          {all ? 'Весь мир' : 'Сейчас'}
        </Btn>
        <Btn title="Включая архив" className={archive ? 'active' : ''} onClick={() => setArchive(!archive)}>
          <Layers3 />
        </Btn>
      </div>
      <div className="scroll">
        {nodes.length === 0 ? (
          <Empty title={Object.keys(world().nodes).length ? 'Ничего не найдено' : 'Здесь появятся узлы'}>
            <span>{!Object.keys(world().nodes).length && 'Начните с текста, героя или карты.'}</span>
          </Empty>
        ) : (
          nodes.map((n) => {
            const image = images[n.kind === 'image' ? n.id : (n.image ?? '')]
            return (
              <div className={'row listed ' + (ui.selected === n.id ? 'selected' : '')} key={n.id}>
                <button
                  type="button"
                  className="grow row"
                  draggable
                  onDragStart={(e) => drag(e, n)}
                  onClick={() => choose(n.id)}
                  title={nameOf(n)}
                >
                  {image ? (
                    <img className="thumb" src={image} />
                  ) : (
                    <span className="thumb">
                      <Glyph kind={n.kind} size={18} />
                    </span>
                  )}
                  <span className="grow cut">
                    {nameOf(n)}
                    <small>
                      {n.archived ? 'Архив · ' : ''}
                      {kinds[n.kind]}
                      {n.roles && ' · ' + n.roles}
                    </small>
                  </span>
                  {n.kind === 'creature' && (
                    <small>
                      {n.hp}/{n.maxHp}
                    </small>
                  )}
                </button>
                <Now id={n.id} />
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
export function Picker({
  title = 'Выбрать узел',
  filter,
  choose,
  close,
}: {
  title?: string
  filter?: (n: Entity) => boolean
  choose: (id: string) => void
  close: () => void
}) {
  return (
    <Dialog title={title} close={close}>
      <Browse
        filter={filter}
        choose={(id) => {
          choose(id)
          close()
        }}
      />
    </Dialog>
  )
}
export function Library() {
  const [creating, set] = useState(false)
  const n = world().nodes[useDesk().ui.selected ?? '']
  return (
    <div className="stack pad">
      <Browse
        extra={
          <Btn title="Новый узел" className="primary" onClick={() => set(true)}>
            <Plus />
          </Btn>
        }
      />
      {n && <OpenIn n={n} />}
      {creating && <Creator close={() => set(false)} />}
    </div>
  )
}
export function fileImage(n: Entity) {
  return current().images[n.kind === 'image' ? n.id : (n.image ?? '')]
}
