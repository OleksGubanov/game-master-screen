import { useMenu, usePanels, type Item } from './editor'
import { audition, preparePreview, useAudition } from './audition'
import { registerEditor } from '../shortcuts'
import { downloadFile } from '../engine/importFiles'
import { Link, Pause } from 'lucide-react'
import {
  useRef,
  useState,
  useLayoutEffect,
  type CSSProperties,
  type DragEvent,
  type MouseEvent,
} from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  FileStack,
  Folder,
  FolderInput,
  FolderPlus,
  FolderUp,
  Grid2X2,
  History,
  Images,
  Info,
  LayoutGrid,
  List,
  LockKeyhole,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Rows3,
  Search,
  SlidersHorizontal,
  Tags,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { asset, type Asset } from '../data/model'
import {
  byId,
  fold,
  format,
  included,
  missing,
  newShelf,
  sections,
  trail,
  type Folder as Directory,
  type Shelf,
} from '../data/catalog'
import { fromDrop, type InputFile } from '../data/importMedia'
import { organize } from '../engine/commands'
import { importFiles } from '../engine/importFiles'
import { usage } from '../engine/resources'
import { get, say, update, useDesk } from '../engine/session'
import { Btn } from './parts'
import { Card, Routing } from './library'
import { Definitions, FolderForm, Sheet, ShelfForm } from './assetForms'
import { Thumb } from './thumbnails'

const system = [
  { ...newShelf('Все ресурсы', 'all'), icon: Grid2X2 },
  { ...newShelf('По тегам', 'tags'), icon: Tags, group: 'tags' as const },
  { ...newShelf('По типам файлов', 'types'), icon: FileStack, group: 'types' as const },
  { ...newShelf('По папкам', 'folders'), icon: Folder },
]
const names = new Intl.Collator('ru', { numeric: true })
const media: Asset['kind'][] = ['image', 'audio', 'video']
type PickProps = { accept: Asset['kind'][]; pick: (a: Asset) => void; label: string; binary?: boolean }
export function ChooseAsset(props: PickProps) {
  const [show, set] = useState(false)
  return (
    <>
      <Btn icon={Images} className="subtle" onClick={() => set(true)}>
        {props.label}
      </Btn>
      {show && (
        <Sheet wide title={props.label} close={() => set(false)}>
          <Files
            {...props}
            pick={(a) => {
              props.pick(a)
              set(false)
            }}
          />
        </Sheet>
      )}
    </>
  )
}

type Panel = 'url' | 'delete' | 'preview' | 'info' | 'folder' | 'restore' | 'shelf'
type Navigation = { q: string; folder: string; album?: string }
const initial: Navigation = { q: '', folder: '' }
export function Files(props: Partial<PickProps>) {
  const { world } = useDesk()
  return <Browser key={world.id} {...props} />
}
function Browser({ accept = media, pick, binary }: Partial<PickProps>) {
  const ctx = useDesk(),
    { b, world, desk } = ctx,
    c = world.catalog
  const panels = usePanels(world.id, ['Свойства', 'Теги', 'Связи', 'Перенос'])
  const menu = useMenu(),
    playing = useAudition()
  const request = useRef<AbortController | null>(null)
  useLayoutEffect(() => () => request.current?.abort(), [])
  const [url, link] = useState('')
  useLayoutEffect(() => {
    if (!pick)
      return registerEditor(panels.root.current!, (code) =>
        code === 'KeyN' ? panels.toggle : undefined,
      )
  })
  const [tab, go] = useState('all'),
    [custom, setCustom] = useState<Shelf>(),
    [defaults, settings] = useState<Shelf[]>(system)
  const [nav, navigate] = useState<Record<string, Navigation>>({}),
    [selection, select] = useState<string[]>([])
  const [panel, show] = useState<Panel>(),
    [directory, edit] = useState<Directory>(),
    [pending, busy] = useState(false)
  const scroll = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null),
    anchor = useRef(''),
    saved = useRef(new Map<string, number>())
  const shelves = desk.shelves ?? [],
    user = byId(shelves, tab),
    view = user || byId(defaults, tab) || defaults[0]
  const { q, folder, album } = nav[tab] ?? initial
  const at = tab === 'folders' && byId(c.folders, folder) ? folder : ''
  const key = JSON.stringify([tab, at, album])
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0
  }, [q])
  useLayoutEffect(() => {
    const el = scroll.current!
    el.scrollTop = saved.current.get(key) ?? 0
    return () => {
      saved.current.set(key, el.scrollTop)
    }
  }, [key])
  function move(patch: Partial<Navigation>) {
    navigate({ ...nav, [tab]: { ...(nav[tab] ?? initial), ...patch } })
    select([])
  }
  const close = () => {
    request.current?.abort()
    request.current = null
    show(undefined)
  }
  function activate(id: string) {
    if (tab === id) move({ album: undefined, folder: '' })
    go(id)
    select([])
    close()
  }
  function configure(s: Shelf) {
    setCustom(s)
    show('shelf')
  }
  function save(s: Shelf, before?: string) {
    return organize(b, { id: 'shelf.save', shelf: s, before })
  }
  function style(patch: Partial<Shelf>) {
    if (user) void save({ ...user, ...patch })
    else settings(defaults.map((s) => (s.id === tab ? { ...s, ...patch } : s)))
  }
  const allowed = world.assets.filter(
    (a) =>
      accept.includes(a.kind) &&
      (!pick || !a.private) &&
      (!binary || !!a.src) &&
      (!q || fold(a.name + ' ' + a.folder).includes(fold(q))) &&
      included(c, a, view.rules),
  )
  const compare = (a: Asset, d: Asset) => names.compare(a.name, d.name)
  if (view.sort === 'recent') allowed.reverse()
  else
    allowed.sort(
      (a, d) => (view.sort === 'format' ? format(a).localeCompare(format(d)) : 0) || compare(a, d),
    )
  const groups = sections(c, allowed, view)
  const current = groups.flatMap((g) => g.albums).find((x) => x.id === album)
  const tree = tab === 'folders'
  const folders = tree ? c.folders.filter((x) => x.parent === at) : []
  const list = current
    ? current.items
    : tree
      ? allowed.filter((a) => a.folderId === at)
      : view.group === 'flat'
        ? allowed
        : []
  const visibleIds = new Set((panel ? world.assets : list).map((a) => a.id))
  const ids = selection.filter((id) => visibleIds.has(id))
  const selected = new Set(ids)
  const first = asset(world, ids[0])
  const single = ids.length === 1
  function mark(a: Asset, e: MouseEvent) {
    if (e.shiftKey && anchor.current) {
      const start = list.findIndex((x) => x.id === anchor.current),
        end = list.indexOf(a)
      if (start !== -1) {
        select(list.slice(Math.min(start, end), Math.max(start, end) + 1).map((x) => x.id))
        return
      }
    }
    anchor.current = a.id
    select(
      e.ctrlKey || e.metaKey
        ? selected.has(a.id)
          ? ids.filter((id) => id !== a.id)
          : [...ids, a.id]
        : [a.id],
    )
  }
  function inspect(a: Asset, p: Panel) {
    select([a.id])
    if (!pick) update({ focus: a.id, inspectFile: undefined })
    if (p === 'preview' && a.kind === 'audio') {
      audition(a)
      return
    }
    if ((p === 'info' || p === 'preview') && !pick) {
      panels.show('Свойства')
      return
    }
    show(p)
  }
  function newFolder(f?: Directory) {
    edit(f)
    show('folder')
  }
  async function read(items: InputFile[], destination = at) {
    if (!items.length || pending) return
    busy(true)
    try {
      const added = await importFiles(b, items, accept, destination)
      if (added?.length && get().b.world.id === world.id) {
        go('all')
        navigate({ ...nav, all: initial })
        select((pick ? added.slice(0, 1) : added).map((x) => x.id))
      }
    } finally {
      busy(false)
    }
  }
  function drop(e: DragEvent, parent: string) {
    e.preventDefault()
    e.stopPropagation()
    if (e.dataTransfer.files.length || Array.from(e.dataTransfer.types).includes('Files')) {
      void fromDrop(e.dataTransfer)
        .then((items) => read(items, parent))
        .catch(() => say('Не удалось прочитать папку'))
      return
    }
    if (pick) return
    const value = e.dataTransfer.getData('application/x-gms-asset')
    if (value) {
      const targets = ids.includes(value) ? ids : [value]
      void organize(b, { id: 'asset.move', ids: targets, parent }).then((r) => {
        if (r.status === 'ok') select([])
      })
    }
  }
  function replaceFile(a: Asset) {
    const el = document.createElement('input')
    el.type = 'file'
    el.accept = a.kind + '/*'
    el.onchange = () => {
      const file = el.files?.[0]
      if (file) void importFiles(b, [{ file }], [a.kind], a.folderId, undefined, a)
    }
    el.click()
  }
  function actions(a: Asset, multi = false): Item[] {
    return [
      ...(multi
        ? []
        : [
            {
              label: a.kind === 'audio' ? 'Прослушать' : 'Предпросмотр',
              key: 'Space',
              run: () => inspect(a, 'preview'),
            },
            { label: 'Свойства', key: 'Enter', run: () => inspect(a, 'info') },
            {
              label: 'Переименовать',
              run: () => {
                inspect(a, 'info')
                requestAnimationFrame(() =>
                  panels.root.current
                    ?.querySelector<HTMLInputElement>('.sideBody .field input')
                    ?.select(),
                )
              },
            },
            { label: 'Использование', run: () => panels.show('Связи') },
            {
              label: 'Заменить содержимое',
              disabled: !!usage(ctx, a).length || !a.src || !!a.private,
              run: () => replaceFile(a),
            },
          ]),
      { label: 'Назначить теги', run: () => panels.show('Теги') },
      { label: 'Переместить', run: () => panels.show('Перенос') },
      { label: 'Удалить', key: 'Del', run: () => show('delete') },
    ]
  }
  const deleted = view.rules.flat().some((r) => missing(c, r))
  const groupView = view.group !== 'flat' && !current
  const blocked =
    panel === 'delete'
      ? ids.flatMap((id) => {
          const a = asset(world, id)!
          return usage(ctx, a).map((label) => a.name + ' · ' + label)
        })
      : []
  return (
    <div ref={panels.root} className="editorRow">
      {menu.menu}
      {!pick &&
        panels.title(
          <>
            <Btn
              onClick={(e) =>
                menu.show(e, [
                  { label: 'Импорт файлов', run: () => input.current?.click() },
                  { label: 'Из ссылки HTTPS', run: () => show('url') },
                  { label: 'Новая папка', run: () => newFolder() },
                ])
              }
            >
              Ресурсы
            </Btn>
            <Btn disabled={!first} onClick={(e) => menu.show(e, actions(first!, !single))}>
              Выделение
            </Btn>
            <Btn
              onClick={(e) =>
                menu.show(e, [
                  { label: 'Сетка', run: () => style({ mode: 'grid' }) },
                  { label: 'Ряды', run: () => style({ mode: 'rows' }) },
                  { label: 'Список', run: () => style({ mode: 'list' }) },
                ])
              }
            >
              Вид
            </Btn>
          </>,
        )}
      <div
        className="am"
        tabIndex={0}
        style={{ '--tile': view.size + 'px' } as CSSProperties}
        onPaste={(e) => {
          if ((e.target as HTMLElement).closest('input,textarea,[contenteditable]')) return
          const images = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'))
          if (images.length) {
            e.preventDefault()
            void read(images.map((file) => ({ file })))
          } else if (e.clipboardData.files.length) say('Из буфера принимаются только изображения')
        }}
        onDragOver={(e) => {
          if (
            e.dataTransfer.types.includes('Files') ||
            e.dataTransfer.types.includes('application/x-gms-asset')
          ) {
            e.preventDefault()
            e.stopPropagation()
          }
        }}
        onDrop={(e) => {
          if (e.dataTransfer.types.includes('Files')) drop(e, at)
        }}
        onKeyDown={(e) => {
          if ((e.target as HTMLElement).closest('input,textarea,select') || e.nativeEvent.isComposing)
            return
          if (e.ctrlKey && e.code === 'KeyA' && !pick) {
            e.preventDefault()
            select(list.map((a) => a.id))
          }
          if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
          if (e.key === 'Escape') {
            if (ids.length) select([])
            else if (current) move({ album: undefined })
          }
          if (e.key === 'Delete' && first && !pick) show('delete')
        }}
      >
        <div className="amTabs">
          {system.map((s) => (
            <Btn
              key={s.id}
              icon={s.icon}
              title={s.name}
              aria-pressed={tab === s.id}
              onClick={() => activate(s.id)}
            />
          ))}
          <i />
          {shelves
            .filter((s) => !s.closed)
            .map((s) => (
              <div
                className="amTab"
                key={s.id}
                data-active={tab === s.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('application/x-gms-shelf', s.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  const source = byId(shelves, e.dataTransfer.getData('application/x-gms-shelf'))
                  if (source && source.id !== s.id) {
                    const i = shelves.indexOf(s)
                    void save(source, shelves.indexOf(source) < i ? (shelves[i + 1]?.id ?? '') : s.id)
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault()
                  if (pick) configure(s)
                  else
                    menu.show(e, [
                      { label: 'Настроить', run: () => configure(s) },
                      { label: 'Переименовать', run: () => configure(s) },
                      {
                        label: 'Закрыть',
                        run: () => {
                          void save({ ...s, closed: true })
                          if (tab === s.id) activate('all')
                        },
                      },
                    ])
                }}
              >
                <Btn title={s.name} onClick={() => activate(s.id)} onDoubleClick={() => configure(s)}>
                  {s.name}
                </Btn>
                <Btn
                  icon={X}
                  title={'Закрыть · ' + s.name}
                  onClick={() => {
                    void save({ ...s, closed: true })
                    if (tab === s.id) activate('all')
                  }}
                />
              </div>
            ))}
          <Btn title="Новая вкладка" icon={Plus} onClick={() => configure(newShelf(''))} />
          {!!shelves.some((s) => s.closed) && (
            <Btn title="Вернуть вкладку" icon={History} onClick={() => show('restore')} />
          )}
        </div>
        <div className="amTools">
          <label className="amSearch">
            <Search size={17} />
            <input
              type="search"
              placeholder="Имя или папка ресурса"
              value={q}
              onChange={(e) => move({ q: e.target.value })}
            />
          </label>
          <Btn
            icon={Upload}
            title="Импорт файлов и ZIP · Ctrl+V для изображения из буфера"
            className="accent"
            disabled={pending}
            onClick={() => input.current?.click()}
          >
            {pending ? 'Импорт…' : 'Импорт'}
          </Btn>
          <input
            hidden
            type="file"
            multiple
            ref={input}
            accept="image/png,image/jpeg,image/gif,image/webp,audio/*,video/*,.zip"
            onChange={(e) => {
              void read(Array.from(e.target.files || [], (file) => ({ file })))
              e.target.value = ''
            }}
          />
          <Btn
            icon={FolderUp}
            title="Импортировать папку"
            disabled={pending}
            onClick={() => {
              const el = document.createElement('input')
              el.type = 'file'
              el.multiple = true
              el.webkitdirectory = true
              el.onchange = () => void read(Array.from(el.files || [], (file) => ({ file })))
              el.click()
            }}
          />
          <Btn title="Импорт по ссылке" icon={Link} onClick={() => show('url')} />
          {!pick && !first && (
            <Btn icon={Tags} title="Категории и теги" onClick={() => panels.show('Теги')} />
          )}
          {user && (
            <Btn title="Настроить вкладку" icon={SlidersHorizontal} onClick={() => configure(view)} />
          )}
          <div className="grow" />
          <select
            aria-label="Сортировка"
            value={view.sort}
            onChange={(e) => style({ sort: e.target.value as Shelf['sort'] })}
          >
            <option value="name">По имени</option>
            <option value="recent">Сначала новые</option>
            <option value="format">По формату</option>
          </select>
          <input
            aria-label="Размер миниатюр"
            type="range"
            min="108"
            max="320"
            value={view.size}
            onChange={(e) => style({ size: +e.target.value })}
          />
          <Btn
            icon={LayoutGrid}
            title="Сетка"
            aria-pressed={view.mode === 'grid'}
            onClick={() => style({ mode: 'grid' })}
          />
          <Btn
            icon={Rows3}
            title="Горизонтальные ряды"
            aria-pressed={view.mode === 'rows'}
            onClick={() => style({ mode: 'rows' })}
          />
          <Btn
            icon={List}
            title="Список"
            aria-pressed={view.mode === 'list'}
            onClick={() => style({ mode: 'list' })}
          />
        </div>
        <div className="amPath">
          {current ? (
            <>
              <Btn icon={ArrowLeft} onClick={() => move({ album: undefined })}>
                {view.name}
              </Btn>
              <ChevronRight size={15} />
              <b>{current.name}</b>
            </>
          ) : tree ? (
            <>
              {[{ id: '', name: 'Проект' }, ...trail(c, at)].map((f) => (
                <Btn
                  icon={ChevronRight}
                  key={f.id}
                  onDrop={(e) => drop(e, f.id)}
                  onClick={() => move({ folder: f.id })}
                >
                  {f.name}
                </Btn>
              ))}
              {!pick && (
                <>
                  <Btn title="Новая папка" icon={FolderPlus} onClick={() => newFolder()} />
                  {at && (
                    <Btn
                      title="Свойства папки"
                      icon={Pencil}
                      onClick={() => newFolder(byId(c.folders, at))}
                    />
                  )}
                </>
              )}
            </>
          ) : (
            <b>{view.name}</b>
          )}
          <small>{groupView ? allowed.length : list.length}</small>
          {deleted && <span className="danger">Условие удалено · настройте вкладку</span>}
          <span className="grow" />
          {!first && !pick && (
            <small className="amHint">
              Ctrl / Shift · выделить　 Пробел · просмотр　 Ctrl+V · вставить
            </small>
          )}
          {first && (
            <>
              <Btn icon={X} title="Снять выделение · Esc" onClick={() => select([])}>
                {ids.length}
              </Btn>
              {single && (
                <Btn
                  icon={Play}
                  title="Предпросмотр · Пробел"
                  onClick={() => inspect(first, 'preview')}
                />
              )}
              {pick ? (
                <Btn className="accent" icon={Check} onClick={() => pick(first)}>
                  Выбрать
                </Btn>
              ) : (
                <>
                  {single && (
                    <Btn
                      title="Свойства ресурса · Enter"
                      icon={Info}
                      onClick={() => inspect(first, 'info')}
                    >
                      Свойства
                    </Btn>
                  )}
                  <Btn icon={Tags} title="Назначить теги" onClick={() => panels.show('Теги')}>
                    Теги
                  </Btn>
                  <Btn icon={FolderInput} title="Переместить" onClick={() => panels.show('Перенос')} />
                  <Btn
                    icon={Trash2}
                    title="Удалить выделенные · Del"
                    className="danger"
                    onClick={() => show('delete')}
                  />
                </>
              )}
            </>
          )}
        </div>
        <div
          ref={scroll}
          className={
            'amScroll ' +
            view.mode +
            (groupView && groups.every((g) => g.albums.length <= 3) ? ' sparse' : '')
          }
        >
          {groupView ? (
            groups.map((g, i) => (
              <section key={i}>
                <h4>{g.name}</h4>
                <div className="amGrid">
                  {g.albums.map((x) => (
                    <button key={x.id} className="amAlbum" onClick={() => move({ album: x.id })}>
                      <span className={'amCover n' + Math.min(x.items.length, 3)}>
                        {x.items.slice(0, 3).map((a) => (
                          <Thumb key={a.id} a={a} project={world.id} />
                        ))}
                        {!x.items.length && <Tags />}
                      </span>
                      <span className="amCaption">
                        {x.color && <i style={{ background: x.color }} />}
                        <b>{x.name}</b>
                        <small>{x.items.length}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ))
          ) : (
            <>
              <div className="amGrid">
                {folders.map((f) => (
                  <div
                    className="amFolder"
                    key={f.id}
                    onDrop={(e) => drop(e, f.id)}
                    onContextMenu={(e) => {
                      if (!pick) {
                        e.preventDefault()
                        newFolder(f)
                      }
                    }}
                  >
                    <Btn className="grow start" icon={Folder} onClick={() => move({ folder: f.id })}>
                      {f.name}
                    </Btn>
                    {!pick && (
                      <Btn
                        icon={MoreHorizontal}
                        title={'Изменить · ' + f.name}
                        onClick={() => newFolder(f)}
                      />
                    )}
                  </div>
                ))}
                {list.map((a) => (
                  <button
                    type="button"
                    key={a.id}
                    className={'amTile' + (playing === a.id ? ' playing' : '')}
                    title={a.name}
                    aria-pressed={selected.has(a.id)}
                    draggable={!pick}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-gms-asset', a.id)
                      if (!selected.has(a.id)) select([a.id])
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      if (pick) return inspect(a, 'preview')
                      const multi = selected.has(a.id) && ids.length > 1
                      if (!multi) select([a.id])
                      menu.show(e, actions(a, multi))
                    }}
                    onClick={(e) => {
                      if (pick) select([a.id])
                      else mark(a, e)
                    }}
                    onDoubleClick={() => (pick ? pick(a) : inspect(a, 'info'))}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
                        return
                      if (e.code === 'Space') {
                        e.preventDefault()
                        if (!e.repeat) inspect(a, 'preview')
                      }
                      if (e.key === 'Enter' && !e.repeat) {
                        e.preventDefault()
                        if (pick) pick(a)
                        else inspect(a, 'info')
                      }
                    }}
                  >
                    <Thumb a={a} project={world.id} />
                    {a.kind === 'audio' && a.src && (
                      <span
                        className="listen"
                        title="Прослушать · Пробел"
                        onDoubleClick={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation()
                          audition(a)
                        }}
                      >
                        {playing === a.id ? <Pause size={16} /> : <Play size={16} />}
                      </span>
                    )}
                    <span className="amCaption">
                      {a.private && <LockKeyhole size={15} />}
                      <b>{a.name}</b>
                      <small>{format(a)}</small>
                    </span>
                    {!!a.tags?.length && (
                      <span className="amChips">
                        {a.tags.slice(0, 3).map((t) => {
                          const tag = byId(c.tags, t)!
                          return (
                            <small
                              key={t}
                              style={{ color: tag.color ?? byId(c.categories, tag.category)?.color }}
                            >
                              {tag.name}
                            </small>
                          )
                        })}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
          {!(groupView ? groups.length : list.length + folders.length) && (
            <div className="amEmpty">
              <Images size={37} />
              <b>{q || user ? 'Нет совпадений' : 'Здесь пока пусто'}</b>
              <span>
                {q || user
                  ? 'Проверьте поиск и условия вкладки'
                  : 'Перетащите файлы или ZIP сюда либо вставьте изображение из буфера'}
              </span>
            </div>
          )}
        </div>
        {panel === 'restore' && (
          <Sheet title="Закрытые вкладки" close={close}>
            {shelves
              .filter((x) => x.closed)
              .map((x) => (
                <Btn
                  key={x.id}
                  onClick={() => {
                    void save({ ...x, closed: false })
                    activate(x.id)
                  }}
                >
                  {x.name}
                </Btn>
              ))}
          </Sheet>
        )}
        {panel === 'shelf' && custom && <ShelfForm shelf={custom} close={close} activate={activate} />}
        {panel === 'folder' && <FolderForm folder={directory} at={at} close={close} />}
        {panel === 'delete' && (
          <Sheet title={'Удаление · ' + ids.length} close={close}>
            {blocked.length ? (
              <>
                <b>Сначала освободите ресурсы</b>
                {blocked.map((line, i) => (
                  <span key={i}>{line}</span>
                ))}
              </>
            ) : (
              <>
                <p>Удалить выбранные файлы из проекта? Действие можно отменить.</p>
                <Btn
                  className="danger"
                  onClick={async () => {
                    if ((await organize(b, { id: 'asset.delete', ids })).status === 'ok') {
                      select([])
                      close()
                    }
                  }}
                >
                  Удалить из проекта
                </Btn>
              </>
            )}
          </Sheet>
        )}
        {first && panel === 'preview' && (
          <Sheet wide title={first.name} close={close}>
            {!first.src ? (
              <small>Встроенный эффект доступен на пульте сцены</small>
            ) : first.kind === 'image' ? (
              <img src={first.src} className="amZoom" />
            ) : first.kind === 'video' ? (
              <video src={first.src} controls autoPlay muted />
            ) : (
              <Btn onClick={() => audition(first)}>Прослушать</Btn>
            )}
            {pick && (
              <Btn className="accent" onClick={() => pick(first)}>
                Выбрать
              </Btn>
            )}
          </Sheet>
        )}
        {panel === 'url' && (
          <Sheet title="Импорт по ссылке" close={close}>
            <input
              type="url"
              value={url}
              placeholder="https://"
              onChange={(e) => link(e.target.value)}
            />
            <small>Прямая ссылка HTTPS с разрешением CORS. В проект попадёт локальная копия.</small>
            <Btn
              disabled={!url || pending}
              onClick={async () => {
                if (request.current) return
                const controller = new AbortController()
                request.current = controller
                try {
                  const file = await downloadFile(
                    url,
                    AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]),
                  )
                  if (controller.signal.aborted || get().b.world.id !== b.world.id) return
                  request.current = null
                  close()
                  link('')
                  await read([{ file }])
                } catch (e) {
                  if (request.current === controller) request.current = null
                  if (!controller.signal.aborted)
                    say(
                      e instanceof TypeError
                        ? 'Проверьте ссылку, сеть и разрешение CORS'
                        : (e as Error).message,
                    )
                }
              }}
            >
              Загрузить
            </Btn>
          </Sheet>
        )}
      </div>
      {!pick &&
        panels.sidebar(
          panels.tab === 'Теги' ? (
            <Definitions inline ids={ids} close={panels.toggle} />
          ) : !first ? (
            <small>Выберите ресурс. Ctrl и Shift расширяют выделение.</small>
          ) : panels.tab === 'Перенос' ? (
            <FolderForm key={JSON.stringify([at, ids])} ids={ids} at={at} close={panels.toggle} />
          ) : panels.tab === 'Связи' ? (
            <div className="stack">
              {ids.map((id) => {
                const a = asset(world, id)!
                return (
                  <div key={id}>
                    <b>{a.name}</b> · {usage(ctx, a).join(', ') || 'Свободный ресурс'}
                  </div>
                )
              })}
            </div>
          ) : single ? (
            <div className="stack">
              <small>
                {format(first)} · {first.folder || 'Корень проекта'}
              </small>
              {first.kind === 'audio' && (
                <>
                  <Btn icon={Play} onClick={() => audition(first)}>
                    Прослушать
                  </Btn>
                  {first.src && <Btn onClick={() => preparePreview(first)}>Выбрать выход без звука</Btn>}
                </>
              )}
              <Card key={first.id} file={first.id} done={panels.toggle} />
              {first.folderId && <Routing folder={first.folderId} />}
              {first.tags?.map((id) => (
                <Btn
                  key={id}
                  onClick={() => {
                    activate('tags')
                    navigate({ ...nav, tags: { ...initial, album: id } })
                  }}
                >
                  {byId(c.tags, id)?.name}
                </Btn>
              ))}
            </div>
          ) : (
            <div className="stack">
              <b>Выбрано · {ids.length}</b>
              <Btn onClick={() => panels.show('Теги')}>Теги</Btn>
              <Btn onClick={() => panels.show('Перенос')}>Переместить</Btn>
            </div>
          ),
        )}
    </div>
  )
}
