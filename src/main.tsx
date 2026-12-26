import {operations,invoke} from './actions'
import '@fontsource-variable/golos-text'
import 'spatialdock/themes/base.css'
import 'spatialdock/themes/light.css'
import 'spatialdock/themes/dark.css'
import {DockSettings} from './workspace/Settings'
import {geometry,dragging} from './workspace/adapter'
import './style.css'
import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Boxes,CheckCircle2,ChevronDown,Command,FilePlus2,FolderOpen,Globe,Import,Layers3,MonitorOff,Plus,Save,Search,Settings2,Undo2,Redo2,X,FolderArchive,ArchiveRestore,ShieldCheck,PanelTopOpen} from 'lucide-react'
import {studio as s,useStudio} from './studio'
import {kinds,type Kind} from './domain/types'
import {changeMode,modes,type Mode} from './domain/project'
import {makeMap,makeZone} from './canvas/model'
import {Workbench,editors,names,spaces,NewEditor} from './ui/workbench'
import {labels} from './ui/broadcast'
import {navigate} from './explore/shared'
import {entity} from './domain/project'

function Logo(){return <span className="mark"><Layers3/>GMS</span>}
function Files(){
 const [name,setName]=useState('')
 return <div className="file-screen">
  {!s.info&&<div className="intro"><Logo/><h1>Миры и приключения</h1><p>Локальная студия мастера · SpatialDock</p></div>}
  <form className="line" onSubmit={e=>{e.preventDefault();if(name.trim())s.createProject(name)}}>
   <input className="grow" value={name} onChange={e=>setName(e.target.value)} placeholder="Название мира" maxLength={170}/>
   <button className="primary" disabled={!name.trim()}><Plus/>Создать мир</button>
  </form>
  <div className="line wrap"><button onClick={()=>s.navigate(()=>window.host.importProject())}><Import/>Импорт проекта</button>
  <button onClick={()=>s.createProject('Вересковый мёд · учебный мир',true)}><Globe/>Демо · Вересковый мёд</button></div>
  {s.info&&<div className="line wrap">
   <button onClick={()=>s.archive(false)}><FolderArchive/>Экспорт ZIP</button>
   <button onClick={()=>s.archive(true)}><ShieldCheck/>Резервная копия</button>
   <button title="Последняя копия создаст отдельный мир" onClick={()=>s.navigate(()=>window.host.restore(s.info!.id))}><ArchiveRestore/>Восстановить как новый</button>
  </div>}
  {!!s.projects.length&&<h4>Мои миры</h4>}
  {s.projects.map(x=><button className={'project '+(x.id===s.info?.id?'on':'')} key={x.id} onClick={()=>x.id===s.info?.id?s.modal(''):s.navigate(()=>window.host.load(x.id))}>
   <FolderOpen/><strong className="grow">{x.name}</strong><small>{new Date(x.modified).toLocaleString('ru-RU')}</small>
  </button>)}
 </div>
}
function Create(){
 const [kind,type]=useState<Kind>('person'),[name,set]=useState(''),[zone,pick]=useState('')
 const zones=Object.values(s.project.world.nodes).filter(n=>!n.archived&&n.kind==='zone')
 return <form onSubmit={e=>{
  e.preventDefault()
  let k=''
  if(!name.trim())return
  if(kind==='map'){
   const region=entity('zone',name.trim(),{canvas:makeZone()}),map=entity('map',name.trim(),{canvas:makeMap(zone||region.id)})
   if(s.dispatch({type:'batch',commands:[...(!zone?[{type:'create' as const,node:region}]:[]),{type:'create',node:map}]},'Новая карта'))k=map.id
  }else k=s.create(kind,name)
  if(k){s.modal('');navigate(s.panel('commands'),s.project.world.nodes[k])}
 }}>
 <div className="catalog">{(Object.keys(kinds) as Kind[]).filter(k=>k!=='asset').map(k=><button type="button" key={k} className={kind===k?'on':''} onClick={()=>type(k)}>{kinds[k]}</button>)}</div>
 {kind==='map'&&<label className="field">Зона<select value={zone} onChange={e=>pick(e.target.value)}><option value="">Создать вместе с картой</option>{zones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}</select></label>}
 <div className="line"><input autoFocus className="grow" value={name} onChange={e=>set(e.target.value)} placeholder="Имя объекта"/>
 <button type="submit" className="primary" disabled={!name.trim()}><Plus/>Создать</button></div></form>
}
function Commands(){
 const [term,set]=useState('')
 const match=(text:string)=>text.toLocaleLowerCase().includes(term.toLocaleLowerCase().trim())
 return <div><label className="line"><Search/><input autoFocus placeholder="Команда, редактор или объект…" className="grow" value={term} onChange={e=>set(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')document.querySelector<HTMLButtonElement>('.cmdlist button')?.click()}}/></label>
 <div className="cmdlist">
 {operations.filter(([t])=>match(t)).map(([t,b,act])=><button key={t} onClick={()=>{s.modal('');act()}}>{t}<kbd>{b}</kbd></button>)}
 {names.filter(k=>match(editors[k][0])).map(k=><button key={k} onClick={()=>{s.modal('');s.open(k)}}>{editors[k][0]}<small>Редактор</small></button>)}
 {term&&Object.values(s.project.world.nodes).filter(n=>match(n.name)).map(n=><button key={n.id} onClick={()=>{s.modal('');navigate(s.panel('commands'),n)}}>{n.name}<small>{kinds[n.kind]}</small></button>)}
 </div></div>
}
function Workspaces(){
 const [name,setName]=useState('')
 const custom=Object.keys(s.project.workspace.layouts).filter(k=>k.startsWith('space-'))
 return <form className="line wrap" onSubmit={e=>{
  e.preventDefault()
  const space='space-'+name.trim()
  if(!name.trim()||custom.includes(space))return s.notify('Введите уникальное имя')
  s.saveLayout?.()
  s.workspace({space,layouts:{...s.project.workspace.layouts,[space]:{}}})
  s.modal('')
 }}>
 <input className="grow" placeholder="Название пространства" value={name} maxLength={40} onChange={e=>setName(e.target.value)}/>
 <button disabled={!name.trim()}><Plus/>Своя раскладка</button>
 </form>
}
function Overlay(){
 const k=s.overlay
 if(!k)return null
 if(k==='editors')return <NewEditor/>
 const title={files:'Проекты',create:'Новый объект',commands:'Команды',editors:'Открыть новый экземпляр',settings:'Рабочая среда'}[k]
 return <div className="veil" onMouseDown={e=>{if(e.target===e.currentTarget)s.modal('')}}><div className="dialog" role="dialog" aria-label={title}>
 <div className="dialog-title"><strong>{title}</strong><button title="Закрыть" onClick={()=>s.modal('')}><X/></button></div>
 {k==='files'?<Files/>:k==='create'?<Create/>:k==='commands'?<Commands/>:<>
 <label className="field">Размер текста<select value={s.project.workspace.scale} onChange={e=>s.workspace({scale:+e.target.value})}>
 {[.9,1,1.1,1.2,1.4].map(x=><option key={x} value={x}>{Math.round(x*100)}%</option>)}</select></label>
 <DockSettings/><Workspaces/><button onClick={()=>{s.resetLayout?.();s.modal('')}}>Стандартная раскладка текущего пространства</button>
 <p className="dim">Заголовок открывает палитру. Перетаскивайте док за точки, делите за уголок. Shift меняет алгоритм сжатия. Ctrl+Alt+Z и Ctrl+Alt+Y отменяют и повторяют изменения раскладки под курсором. Ctrl+K открывает команды, F10 гасит экран игроков.</p>
 <p className="dim">GMS SpatialDock 0.4.0 · GPL-3.0-only · Уведомления в THIRD-PARTY.txt</p></>}
 </div></div>
}
function Desktop(){
 const p=s.project,w=p.workspace
 useEffect(()=>{
  function shortcut(e:KeyboardEvent){
   if(e.isComposing)return
   if(e.key==='F10'){e.preventDefault();invoke('hide');return}
   if(dragging()){
    if(e.key==='Escape'||e.key==='Shift')return
    if(e.ctrlKey||e.metaKey){e.preventDefault();e.stopPropagation()}
    return
   }
   if(e.key==='Escape'&&s.overlay){s.modal('');return}
   if(!(e.ctrlKey||e.metaKey)||s.busy)return
   if(e.altKey&&['KeyZ','KeyY'].includes(e.code)){
    e.preventDefault();e.stopPropagation()
    if(!s.overlay&&!e.repeat)geometry(e.code==='KeyY'||e.shiftKey?'redo':'undo')
    return
   }
   if(e.code==='KeyK'){e.preventDefault();s.modal('commands');return}
   if(e.code==='KeyS'){e.preventDefault();invoke('save');return}
   const typing=(e.target as Element)?.closest?.('input,textarea,[contenteditable=true]')
   if(typing&&['KeyZ','KeyY'].includes(e.code))return
   const key='Ctrl+'+(e.shiftKey&&e.code==='KeyZ'?'Y':e.code.replace('Key',''))
   const op=operations.find(x=>x[1]===key)
   if(op){e.preventDefault();op[2]()}
  }
  window.addEventListener('keydown',shortcut,true);return ()=>window.removeEventListener('keydown',shortcut,true)
 },[])
 return <div className="studio" style={{'--unit':13*w.scale+'px'} as React.CSSProperties}>
 <header className="top"><Logo/>
 <button className="worldname" title={s.info?.name} onClick={()=>s.modal('files')}><span>{s.info?.name}</span><ChevronDown/></button>
 <button title="Создать объект · Ctrl+N" onClick={()=>s.modal('create')}><FilePlus2/></button>
 <button title="Сохранить · Ctrl+S" onClick={()=>invoke('save')}><Save/></button>
 <button title="Отменить действие мира" disabled={!p.head} onClick={()=>invoke('undo')}><Undo2/></button>
 <button title="Повторить действие мира" disabled={p.head===p.branches.find(x=>x.id===p.active)?.tip} onClick={()=>invoke('redo')}><Redo2/></button>
 <nav>{Object.entries({...spaces,...Object.fromEntries(Object.keys(w.layouts).filter(k=>k.startsWith('space-')).map(k=>[k,k.slice(6)]))}).map(([key,name])=><button key={key} className={w.space===key?'active':''} onClick={()=>{
  if(w.space!==key){s.saveLayout?.();s.workspace({space:key})}
 }}>{name}</button>)}</nav>
 <button title="Новое пространство" onClick={()=>s.modal('settings')}><Plus/></button>
 <button title="Добавить редактор" onClick={()=>s.modal('editors')}><PanelTopOpen/></button>
 <button title="Команды · Ctrl+K" onClick={()=>s.modal('commands')}><Command/></button>
 <button title="Настройки" onClick={()=>s.modal('settings')}><Settings2/></button>
 <button className="blackout" title="Погасить экран игроков · F10" onClick={s.hide}><MonitorOff/> F10</button>
 </header>
 <main><Workbench key={s.generation+'-'+w.space} space={w.space}/></main>
 <footer>
 <select aria-label="Режим" value={p.mode} onChange={e=>s.change(d=>changeMode(d,e.target.value as Mode))}>
 {Object.entries(modes).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
 <button title="Хронология" onClick={()=>s.open('history')}>{p.branches.find(x=>x.id===p.active)?.name} · {p.ops.length}</button>
 <span className="grow"><Boxes/>{p.world.nodes[w.selected]?.name||'Нет выделения'}</span>
 <button onClick={()=>s.open('session')}>{p.sessions.some(x=>x.status==='open')?'Сессия №'+p.sessions.length:'Сессионник'}</button>
 <button className={s.output.state==='confirmed'?'on':''} onClick={()=>s.open('show')}>{labels[s.output.state]}</button>
 <button data-save className={s.problem?'hurt':''} title={s.problem||'Сохранить'} onClick={()=>invoke('save')}><CheckCircle2/>{s.status}</button>
 </footer>
 <Overlay/></div>
}
function App(){
 useStudio()
 return <>
 <div className="root" inert={!!s.busy}>{s.info?<Desktop key={s.generation}/>:<div className="welcome"><Files/></div>}</div>
 {s.toast&&<aside role="status" className="toast" onClick={()=>{s.toast='';s.emit()}}>{s.toast}</aside>}
 {s.busy&&<div className="veil busy"><span>{s.busy}…</span></div>}
 </>
}
window.addEventListener('unhandledrejection',e=>s.error(e.reason))
window.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()})
window.addEventListener('drop',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()})
createRoot(document.getElementById('root')!).render(<App/>)
s.startup()
