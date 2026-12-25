import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Archive, ArrowDownToLine, FileUp, FolderPlus, Grid2X2, List, Replace, SlidersHorizontal, X } from 'lucide-react'
import { drag, dropped, type PanelProps } from '../panel'
import { id, kinds, type Entity } from '../domain/types'
import { backlinks, documentText, resolveRef, resourceType, type Filters } from './data'
import { FolderOptions, Glyph, Inspect, KindOptions, navigate, SearchInput, useResults } from './shared'

function cover(n: Entity) {
  if (resourceType(n) === 'image') return n.id
  if (n.image) return n.image
  if (n.canvas?.type === 'map') return n.canvas.background
  if (n.canvas?.type === 'card') return n.canvas.layers.find(l => l.asset && l.visible)?.asset
}

function Details({ node, p }: { node: Entity; p: PanelProps }) {
  const [pending, setPending] = useState<File>()
  const [tag, setTag] = useState('')
  const [body, setBody] = useState('')
  const [edit, setEdit] = useState(false)
  const [folder, setFolder] = useState('')
  const replace = useRef<HTMLInputElement>(null)
  const asset = cover(node)
  const type = resourceType(node)
  const used = useMemo(() => backlinks(p.world, node.id), [p.world.nodes, node.id])
  const url = node.file ? p.media(node.id) : ''
  useEffect(() => {
    if (!url || !node.file?.mime.startsWith('text/') || node.file.size > 1_000_000) return
    let live = true
    fetch(url).then(r => r.text()).then(text => { if (live) setBody(text) }).catch(() => {})
    return () => { live = false }
  }, [url])
  return <div className="ex-preview">
    <div className="ex-bar">
      <strong className="ex-crop" title={node.name} draggable onDragStart={e => drag(e, node.id)}>{node.name}</strong>
      <button title="Закрыть предпросмотр" onClick={() => p.setView({ target: '' })}><X/></button>
    </div>
    {pending ? <div className="ex-bar">
      Заменить файл во всех материалах на «{pending.name}»? Использований · {used.length}
      <button onClick={() => { p.replace(node.id, pending).catch(e => p.notify(String(e))); setPending(undefined) }}>Заменить везде</button>
      <button onClick={() => setPending(undefined)}>Отмена</button>
    </div> : edit ? <div className="ex-fly">
      <div className="ex-bar">
        <input key={node.category} className="ex-grow" aria-label="Категория" placeholder="Категория" defaultValue={node.category??''} maxLength={120}
          onBlur={e=>{const category=e.target.value.trim()
            if(category!==(node.category??''))p.patch(node.id,{category},'Категория материала')
          }}/>
      </div>
      <form className="ex-bar" onSubmit={e => {
        e.preventDefault()
        if (tag.trim() && p.patch(node.id, { tags: [...new Set([...node.tags, tag.trim()])] }, 'Тег')) setTag('')
      }}>
        <input className="ex-grow" value={tag} onChange={e => setTag(e.target.value)} placeholder="Новый тег"/>
        <button>Добавить</button>
        {node.tags.map(t => <button key={t} type="button" onClick={() => p.patch(node.id, { tags: node.tags.filter(x => x !== t) }, 'Убрать тег')}>{t}<X/></button>)}
      </form>
      <div className="ex-bar">
        <select title="Папка" className="ex-grow" value={folder} onChange={e => setFolder(e.target.value)}>
          <option value="">Корень мира</option><FolderOptions p={p}/>
        </select>
        <button onClick={() => p.dispatch({ type: 'file', link: { id: id(), target: node.id, parent: folder } })}>Добавить ссылку</button>
        <button onClick={() => {
          if (p.patch(node.id, { archived: !node.archived }, node.archived ? 'Восстановить' : 'В архив')) p.setView({ target: '' })
        }}>{node.archived ? 'Восстановить' : 'В архив'}</button>
      </div>
      {used.length > 0 && <div className="ex-bar">Используют {used.map(n => <button key={n.id} onClick={() => navigate(p,n)}>{n.name}</button>)}</div>}
    </div> : <>
      {asset ? <img src={p.media(asset)} draggable alt={node.name} onDragStart={e => drag(e, node.id)}/> :
        type === 'audio' ? <button onClick={()=>p.open('audio',node.id)}>Проба в наушниках · Микшер</button> :
        <div className="ex-blurb">{body || node.description || documentText(node.doc) || node.file?.name || node.role || kinds[node.kind]}</div>}
      {node.file&&<small>{Object.values(p.world.nodes).filter(x=>x.file?.key===node.file!.key).length} ссылок на файл · хранится одна копия</small>}
      <div className="ex-status"><span>{node.file ? node.file.mime + ' · ' + Math.ceil(node.file.size / 1024) + ' КБ' : kinds[node.kind]}</span>
        <span>{node.tags.join(' · ')}</span></div>
    </>}
    <div className="ex-bar">
      {node.file ? <>
        <button title="Сохранить файл как…" onClick={() => window.host.exportFile(p.projectId, node.file!.key, node.file!.name).catch(e => p.notify(String(e)))}><ArrowDownToLine/></button>
        <button title="Заменить файл" onClick={() => replace.current?.click()}><Replace/></button>
        <input type="file" hidden ref={replace} onChange={e => { setPending(e.target.files?.[0]); e.target.value = '' }}/>
      </> : <button onClick={() => navigate(p, node)}>Открыть</button>}
      <button aria-pressed={edit} onClick={() => setEdit(!edit)}>Теги и папки</button>
      <Inspect p={p} node={node}/>
    </div>
  </div>
}

export function LibraryEditor(p: PanelProps) {
  const { world, view, setView } = p
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const filters: Filters = view.filters ?? {}
  const target = resolveRef(world, view.target || '')
  const matches = useResults(p, filters)
  const shelves: { id:string, name:string, filters:Filters, compact:boolean, sort:string }[] = view.shelves??[]
  const recent:string[]=view.recent??[]
  const duplicates=new Map<string,number>()
  for(const x of Object.values(world.nodes))if(x.file)duplicates.set(x.file.key,1+(duplicates.get(x.file.key)??0))
  const results=view.sort==='recent'?recent.map(id=>matches.find(x=>x.id===id)).filter((x):x is Entity=>!!x):
    view.sort==='dupes'?matches.filter(x=>x.file&&(duplicates.get(x.file.key)??0)>1):
    view.sort==='name'?[...matches].sort((a,b)=>a.name.localeCompare(b.name,'ru')):matches
  const tags = [...new Set(Object.values(world.nodes).flatMap(n => n.tags))].sort()
  const columns = view.compact ? 1 : Math.max(1, Math.floor(width / 119))
  const height = view.compact ? 37 : 128
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([box]) => setWidth(box.contentRect.width))
    observer.observe(list.current!)
    return () => observer.disconnect()
  }, [])
  const virtual = useVirtualizer({
    count: Math.ceil(results.length / columns), getScrollElement: () => list.current,
    initialOffset: view.libScroll ?? 0, estimateSize: () => height, overscan: 3
  })
  useLayoutEffect(() => virtual.measure(), [virtual, height, columns])
  function filter(patch: Filters, clear = false) {
    setView({ filters: clear ? {} : { ...filters, ...patch }, libScroll: 0 })
    if (list.current) list.current.scrollTop = 0
  }
  function choose(key: string) {
    setView({ target: key, recent:[key,...recent.filter(x=>x!==key)].slice(0,50) })
    p.select(key)
  }
  async function add(files: File[]) {
    if (!files.length) return
    setBusy(true)
    try {
      const ids = await p.files(files)
      if (filters.folder && ids.length) p.dispatch({ type: 'batch', commands: ids.map(target => ({
        type: 'file', link: { id: id(), target, parent: filters.folder! }
      })) }, 'Добавить в папку')
      if (ids.length) choose(ids[0])
    } catch (e) { p.notify(String(e)) }
    finally { setBusy(false) }
  }
  return <section className="ex ex-library" tabIndex={0}
    onPaste={e => {
      const files = Array.from(e.clipboardData.files)
      if (files.length) { e.preventDefault(); void add(files) }
    }}
    onDragOver={e => e.preventDefault()}
    onDrop={e => {
      e.preventDefault()
      const node = resolveRef(world, dropped(e))
      if (node) choose(node.id)
      else void add(Array.from(e.dataTransfer.files))
    }}>
    <div className="ex-lib-tools">
    <div className="ex-bar">
      <SearchInput query={filters.query ?? ''} change={query => filter({ query })} title="Поиск по миру"/>
      <button aria-pressed={!!view.facets} title="Фильтры" onClick={() => setView({ facets: !view.facets })}><SlidersHorizontal/></button>
      <button title={view.compact ? 'Сетка' : 'Список'} onClick={() => setView({ compact: !view.compact })}>{view.compact ? <Grid2X2/> : <List/>}</button>
      <button title="Импортировать файлы" disabled={busy} onClick={() => input.current?.click()}><FileUp/>{busy ? 'Импорт…' : 'Импорт'}</button>
      <input type="file" hidden multiple ref={input} onChange={e => { void add(Array.from(e.target.files ?? [])); e.target.value = '' }}/>
    </div>
    <div className="ex-bar">
      <select className="ex-grow" aria-label="Тип в Библиотеке" value={filters.kind ?? ''} onChange={e => filter({ kind: e.target.value })}>
        <option value="">Все объекты</option><KindOptions/>
      </select>
      <select className="ex-grow" aria-label="Формат" value={filters.format ?? ''} onChange={e => filter({ format: e.target.value })}>
        <option value="">Все форматы</option><option value="image">Изображения</option>
        <option value="audio">Аудио</option><option value="document">Документы</option>
      </select>
      <button title="Архив" aria-pressed={!!filters.archive} onClick={() => filter({ archive: !filters.archive })}><Archive/></button>
      <button title="Сбросить фильтры" onClick={() => {filter({}, true);setView({shelf:'',sort:''})}}><X/></button>
    </div>
    </div>
    {shelves.length>0&&<div className="ex-bar ex-shelves">
      {shelves.map(tab=><button key={tab.id} aria-pressed={tab.id===view.shelf}
        onClick={()=>{setView({filters:tab.filters,compact:tab.compact,sort:tab.sort,shelf:tab.id,libScroll:0})
          if(list.current)list.current.scrollTop=0}}>{tab.name}</button>)}
    </div>}
    {(view.facets || filters.folder || filters.tags?.length) ? <div className="ex-fly">
      {view.facets&&<form className="ex-bar" onSubmit={e=>{
        e.preventDefault()
        const name=view.shelfName?.trim()
        if(!name)return
        const next={id:id(),name,filters,compact:!!view.compact,sort:view.sort??''}
        setView({shelves:[...shelves,next],shelf:next.id,shelfName:''})
      }}>
        <select aria-label="Фильтр по категории" value={filters.category??''} onChange={e=>filter({category:e.target.value})}>
          <option value="">Все категории</option>
          {[...new Set(Object.values(world.nodes).map(n=>n.category).filter(Boolean))].map(k=><option key={k}>{k}</option>)}
        </select>
        <select aria-label="Порядок в библиотеке" value={view.sort??''} onChange={e=>setView({sort:e.target.value,libScroll:0})}>
          <option value="">Все совпадения</option><option value="name">По имени</option>
          <option value="recent">Недавно открытые</option><option value="dupes">Одинаковые файлы</option>
        </select>
        <input maxLength={80} className="ex-grow" placeholder="Имя коллекции" value={view.shelfName??''} onChange={e=>setView({shelfName:e.target.value})}/>
        <button disabled={!view.shelfName?.trim()}>Сохранить вкладку</button>
        {view.shelf&&<button type="button" onClick={()=>setView({shelves:shelves.filter(t=>t.id!==view.shelf),shelf:''})}>Убрать вкладку</button>}
      </form>}
      <div className="ex-bar">
        <select className="ex-grow" title="Фильтр по папке"  value={filters.folder || ''} onChange={e => filter({ folder: e.target.value })}>
          <option value="">Все папки</option><FolderOptions p={p}/>
        </select>
        <button title="Новая папка" onClick={() => setCreating(!creating)}><FolderPlus/></button>
        {view.facets && !!tags.length && <button onClick={() => filter({ anyTag: !filters.anyTag })}>{filters.anyTag ? 'Любой тег' : 'Все теги'}</button>}
      </div>
      {creating && <form className="ex-bar" onSubmit={e => {
        e.preventDefault()
        const name = String(new FormData(e.currentTarget).get('folder') || '').trim()
        const folder = { id: id(), name, parent: filters.folder || '' }
        if (name && p.dispatch({ type: 'folder', folder })) { filter({ folder: folder.id }); setCreating(false) }
      }}><input autoFocus name="folder" required placeholder="Название папки"/><button>Создать</button></form>}
      <div className="ex-bar">{(view.facets ? tags : filters.tags ?? []).map(tag => {
        const selected = filters.tags ?? []
        const on = selected.includes(tag)
        return <button key={tag} aria-pressed={on} onClick={() => filter({ tags: on ? selected.filter(t => t !== tag) : [...selected, tag] })}>{tag}</button>
      })}</div>
    </div> : null}
    <div className="ex-lib-body">
    <div className="ex-scroll" ref={list} onScroll={e => setView({ libScroll: e.currentTarget.scrollTop })}>
      <div style={{ position: 'relative', height: virtual.getTotalSize() }}>
        {virtual.getVirtualItems().map(row => <div key={row.index} className="ex-grid"
          style={{ top: row.start, height, gridTemplateColumns: 'repeat(' + columns + ', minmax(0,1fr))' }}>
          {results.slice(row.index * columns, (row.index + 1) * columns).map(n => {
            const image = cover(n)
            return <button key={n.id} draggable onDragStart={e => drag(e, n.id)} title={n.name}
              className={view.compact ? 'ex-small' : 'ex-tile'} aria-pressed={n.id === target?.id}
              onClick={() => choose(n.id)} onDoubleClick={() => n.file ? choose(n.id) : navigate(p, n)}>
              {image ? <img draggable={false} src={p.media(image)} loading="lazy" alt=""/> : <Glyph node={n} size={view.compact ? 18 : 29}/>}
              <span>{n.name}</span>
              {!view.compact && <small>{n.role || kinds[n.kind]}</small>}
            </button>
          })}
        </div>)}
      </div>
      {!results.length && <div className="ex-empty">Нет совпадений</div>}
    </div>
    {target && <Details node={target} key={target.id + '/' + (target.file?.key ?? '')} p={p}/>}
    </div>
    <div className="ex-status"><span>{filters.archive ? 'Архив · ' : ''}{results.length} объектов</span><span>Перенос файлов · Ctrl+V</span></div>
  </section>
}
