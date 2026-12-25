import { useLayoutEffect, useRef, useState } from 'react'
import { useTree } from '@headless-tree/react'
import { hotkeysCoreFeature, syncDataLoaderFeature } from '@headless-tree/core'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowUpRight, ChevronDown, ChevronRight, ChevronsDownUp, Ellipsis, Folder, FolderOpen, FolderPlus, Plus, X } from 'lucide-react'
import { drag, dropped, type PanelProps } from '../panel'
import { id, type Entity, type Folder as Group, type Kind, type Link } from '../domain/types'
import { entity } from '../domain/project'
import { foldersUnder, resolveRef } from './data'
import { FolderOptions, Glyph, Inspect, KindOptions, navigate, SearchInput, useResults } from './shared'

const ROOT = '@world'
type Row = { id: string; name: string; group?: Group; node?: Entity; link?: Link }

export function TreeEditor(p: PanelProps) {
  const { world, view, setView } = p
  const [menu, setMenu] = useState('')
  const [name, setName] = useState('')
  const [kind, setKind] = useState<Kind>('person')
  const [dest, setDest] = useState('')
  const [over, setOver] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const results = useResults(p, { query: view.treeQuery, kind: view.treeKind })
  const nodes = new Set(results.map(n => n.id))
  const rows = new Map<string, Row>()
  const children = new Map<string, string[]>()
  function add(parent: string, row: Row) {
    rows.set(row.id, row)
    if (!children.has(parent)) children.set(parent, [])
    children.get(parent)!.push(row.id)
  }
  const searching = !!view.treeQuery?.trim() || !!view.treeKind
  for (const g of world.folders) {
    if (searching && (view.treeKind || !g.name.toLowerCase().includes(view.treeQuery.trim().toLowerCase()))) continue
    add(searching ? ROOT : g.parent || ROOT, { id: g.id, name: g.name, group: g })
  }
  const linked = new Set<string>()
  if (!searching) for (const l of world.links) {
    if (!nodes.has(l.target)) continue
    linked.add(l.target)
    const node = world.nodes[l.target]
    add(l.parent || ROOT, { id: l.id, name: node.name, link: l, node })
  }
  for (const node of results) if (!linked.has(node.id)) add(ROOT, { id: node.id, name: node.name, node })
  const fallback = { id: ROOT, name: 'Мир' }
  const tree = useTree<Row>({
    rootItemId: ROOT, initialState: { expandedItems: view.openFolders ?? world.folders.slice(0, 4).map(f => f.id) },
    features: [syncDataLoaderFeature, hotkeysCoreFeature],
    dataLoader: { getItem: key => rows.get(key) ?? fallback, getChildren: key => children.get(key) ?? [] },
    isItemFolder: item => !!item.getItemData().group, getItemName: item => item.getItemData().name,
    scrollToItem: item => { if (item?.getItemMeta()) virtual.scrollToIndex(item.getItemMeta().index) },
    onPrimaryAction: item => {
      const row = item.getItemData()
      setMenu('')
      if (row.node) p.select(row.node.id)
      setView({ treeFolder: row.group?.id ?? row.link?.parent ?? '', treeRow: row.id })
    }
  })
  const structure = JSON.stringify([...children])
  useLayoutEffect(() => { tree.rebuildTree() }, [tree, structure])
  const expanded = tree.getState().expandedItems
  useLayoutEffect(() => { if (expanded !== view.openFolders) setView({ openFolders: expanded }) }, [expanded])
  const items = tree.getItems()
  const virtual = useVirtualizer({
    getScrollElement: () => list.current, count: items.length, estimateSize: () => 29,
    overscan: 7, initialOffset: view.treeScroll ?? 0
  })
  const parent = world.folders.find(f => f.id === view.treeFolder)
  const active = rows.get(menu)
  function reveal(key: string) {
    if (key && !expanded.includes(key)) tree.applySubStateUpdate('expandedItems', [...expanded, key])
    setView({ treeFolder: key, treeKind: '', treeQuery: '' })
  }
  function file(target: string, parent: string, linkId?: string) {
    if (p.dispatch({ type: 'file', link: { id: linkId || id(), parent, target } }, linkId ? 'Переместить ссылку' : 'Добавить ссылку')) {
      reveal(parent)
      setMenu('')
    }
  }
  function drop(e: React.DragEvent, dest: string) {
    e.preventDefault()
    e.stopPropagation()
    setOver('')
    const folder = world.folders.find(g => g.id === e.dataTransfer.getData('application/x-gms-folder'))
    if (folder) {
      if (foldersUnder(world.folders, folder.id).has(dest)) return p.notify('Нельзя вложить папку в себя')
      if (folder.parent !== dest && p.dispatch({ type: 'folder', folder: { ...folder, parent: dest } }, 'Перенести папку')) reveal(dest)
      return
    }
    const node = resolveRef(world, dropped(e))
    const link = world.links.find(l => l.id === e.dataTransfer.getData('application/x-gms-link') && l.target === node?.id)
    if (node) file(node.id, dest, e.ctrlKey ? undefined : link?.id)
  }
  function show(row: Row) {
    setName(row.name)
    setDest(row.link?.parent ?? row.group?.parent ?? '')
    setMenu(row.id)
    if (row.node) p.select(row.node.id)
  }
  function save() {
    if (!name.trim()) return
    const value = name.trim()
    if (active?.node) p.patch(active.node.id, { name: value }, 'Переименовать объект')
    else if (active?.group) p.dispatch({ type: 'folder', folder: { ...active.group, name: value } }, 'Переименовать папку')
    else if (menu === '@group') {
      const folder = { id: id(), name: value, parent: parent?.id ?? '' }
      if (p.dispatch({ type: 'folder', folder }, 'Новая папка')) {
        reveal(folder.parent)
        setView({ treeFolder: folder.id, treeRow: folder.id })
      }
    } else if (menu === '@new') {
      const node = entity(kind, value)
      const create = { type: 'create' as const, node }
      if (p.dispatch(parent ? { type: 'batch', commands: [create,
        { type: 'file', link: { id: id(), target: node.id, parent: parent.id } }
      ] } : create, 'Создать объект')) {
        reveal(parent?.id ?? ''); p.select(node.id)
      }
    }
    setMenu('')
  }
  return <section className="ex ex-tree" onKeyDown={e => { if (e.key === 'Escape') setMenu('') }}
    onDragEnd={() => setOver('')}>
    <div className="ex-bar">
      <SearchInput query={view.treeQuery} change={treeQuery => setView({ treeQuery })} title="Искать в мире"/>
      <select title="Тип объекта" value={view.treeKind || ''} onChange={e => setView({ treeKind: e.target.value })}>
        <option value="">Все типы</option><KindOptions/>
      </select>
    </div>
    <div className="ex-bar">
      <button className={'ex-grow' + (over === ROOT ? ' ex-selected' : '')} title="Перейти в корень или перенести сюда"
        onClick={() => { setView({ treeFolder: '', treeRow: '' }); setMenu('') }}
        onDragOver={e => { e.preventDefault(); setOver(ROOT) }} onDrop={e => drop(e, '')}>Мир {parent ? ' / ' + parent.name : ''}</button>
      <button title="Создать объект" onClick={() => { setName(''); setMenu('@new') }}><Plus/></button>
      <button title="Новая папка" onClick={() => { setName(''); setMenu('@group') }}><FolderPlus/></button>
      <button title={expanded.length ? 'Свернуть всё' : 'Раскрыть всё'} onClick={() =>
        tree.applySubStateUpdate('expandedItems', expanded.length ? [] : world.folders.map(g => g.id))}><ChevronsDownUp/></button>
    </div>
    {menu && <div className="ex-fly" key={menu}>
      <form className="ex-bar" onSubmit={e => { e.preventDefault(); save() }}>
        {menu === '@new' && <select value={kind} onChange={e => setKind(e.target.value as Kind)}><KindOptions/></select>}
        <input className="ex-grow" autoFocus required value={name} maxLength={500} placeholder={menu === '@group' ? 'Имя папки' : 'Название'}
          onChange={e => setName(e.target.value)}/>
        <button>{active ? 'Переименовать' : 'Создать'}</button><button type="button" title="Закрыть" onClick={() => setMenu('')}><X/></button>
      </form>
      {active && <div className="ex-bar">
        {active.node && <><Inspect p={p} node={active.node}/><button onClick={() => navigate(p, active.node!)}>Открыть</button></>}
        <select className="ex-grow" title="Назначение" value={dest} onChange={e => setDest(e.target.value)}>
          <option value="">В корень</option><FolderOptions p={p}/>
        </select>
        {active.node && <button onClick={() => file(active.node!.id, dest)}>Ещё ссылка</button>}
        {active.link && <button onClick={() => file(active.node!.id, dest, active.link!.id)}>Перенести</button>}
        {active.link && <button onClick={() => { p.dispatch({ type: 'unfile', id: active.link!.id }); setMenu('') }}>Убрать ссылку</button>}
        {active.group && <>
          <button onClick={() => {
            if (p.dispatch({ type: 'folder', folder: { ...active.group!, parent: dest } })) { setMenu(''); reveal(dest) }
          }}>Перенести</button>
          <button title="Содержимое останется в родительской папке" onClick={() => {
            p.dispatch({ type: 'unfolder', id: active.id }); setMenu('')
          }}>Убрать папку</button>
        </>}
      </div>}
    </div>}
    <div className="ex-scroll" ref={list} onScroll={e => setView({ treeScroll: e.currentTarget.scrollTop })}
      onDragOver={e => { e.preventDefault(); setOver(ROOT) }} onDrop={e => drop(e, '')} onDragLeave={() => setOver('')}>
      <div {...tree.getContainerProps('Дерево мира')} style={{ position: 'relative', height: virtual.getTotalSize() }}>
        {virtual.getVirtualItems().map(v => {
          const item = items[v.index]
          const row = rows.get(item.getId())
          if (!row) return null
          const active = row.node ? p.selected === row.node.id : parent?.id === row.id
          const expanded = item.isExpanded()
          const target = row.group?.id ?? row.link?.parent ?? ''
          return <div key={row.id} {...item.getProps()} className={'ex-row' + (over === row.id ? ' ex-selected' : '')}
            title={row.name} aria-selected={active} draggable
            style={{ top: v.start, paddingLeft: 5 + Math.min(10, item.getItemMeta().level) * 14 }}
            onDoubleClick={() => row.node && navigate(p, row.node)}
            onKeyDown={e => { if (e.key === 'Enter') row.node ? navigate(p, row.node) : item.isExpanded() ? item.collapse() : item.expand() }}
            onContextMenu={e => { e.preventDefault(); show(row) }}
            onDragStart={e => {
              if (row.node) drag(e, row.node.id)
              if (row.group) e.dataTransfer.setData('application/x-gms-folder', row.id)
              if (row.link) e.dataTransfer.setData('application/x-gms-link', row.id)
            }}
            onDragOver={e => { e.stopPropagation(); e.preventDefault(); setOver(target || ROOT) }}
            onDrop={e => drop(e, target)}>
            {row.group ? expanded ? <><ChevronDown/><FolderOpen/></> : <><ChevronRight/><Folder/></> :
              <>{row.link && <ArrowUpRight size={12}/>}<Glyph node={row.node!}/></>}
            <span>{row.name}</span>
            <button title="Действия" onClick={e => { e.stopPropagation(); show(row) }}><Ellipsis/></button>
          </div>
        })}
      </div>
      {!items.length && <div className="ex-muted">Нет объектов</div>}
    </div>
    <div className="ex-status"><span>{results.length} объектов</span><span>Ctrl + перенос · копия ссылки</span></div>
  </section>
}
