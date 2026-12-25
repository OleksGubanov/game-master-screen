import {useState} from 'react'
import {CalendarDays,GitBranch,History,Flag,Play,Undo2,Redo2,Check} from 'lucide-react'
import {checkout,lineage,meeting,modes,redo,snapshot,undo,commit,entity} from '../domain/project'
import type {PanelProps} from '../panel'
import {studio as s} from '../studio'
const at=(n:number)=>new Date(n).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})
export function Timeline(p:PanelProps){
 const data=s.project,b=data.branches.find(x=>x.id===data.active)!,path=lineage(data,b.tip)
 const [name,setName]=useState('')
 const list=p.view.shots?path.filter(x=>data.shots.some(k=>k.head===x.id)):path
 return <div className="scroll">
 <div className="bar wrap"><GitBranch/><select className="grow" aria-label="Линия мира" value={b.id} onChange={e=>{
  const branch=data.branches.find(x=>x.id===e.target.value)!
  s.change(d=>checkout(d,branch.tip,branch.id),true)
 }}>{data.branches.map(br=><option key={br.id} value={br.id}>{br.name}</option>)}</select>
 <button title="Отмена в мире" disabled={!data.head} onClick={()=>s.change(undo,true)}><Undo2/></button>
 <button title="Повтор в мире" disabled={b.tip===data.head} onClick={()=>s.change(redo,true)}><Redo2/></button>
 <button className={p.view.shots?'on':''} onClick={()=>p.setView({shots:!p.view.shots})}>Только слепки</button>
 </div>
 <div className="pad">
 <div className="line"><input className="grow" placeholder="Название слепка" value={name} onChange={e=>setName(e.target.value)}/>
 <button disabled={!data.head||data.shots.some(x=>x.head===data.head)} onClick={()=>{s.change(d=>snapshot(d,name.trim()||'Ручной слепок'));setName('')}}><Flag/>Зафиксировать</button></div>
 {data.head!==b.tip&&<div className="notice">Просмотр прошлого. Следующая правка создаст отдельную линию.
 <button onClick={()=>s.change(d=>checkout(d,b.tip),true)}>К последнему</button></div>}
 <h4>{list.length} записей · {data.branches.length} линий</h4>
 {[...list].reverse().map(op=>{
  const snap=data.shots.find(k=>k.head===op.id)
  return <div className={'event '+(op.id===data.head?'current':'')} key={op.id}>
   <div className="grow"><small>{at(op.at)} · {modes[op.mode]} {op.session?' · №'+op.session:''}</small>
   <strong>{op.label}</strong>{snap&&<div className="teal"><Flag/>{snap.name}</div>}</div>
   {op.id===data.head?<Check/>:<button onClick={()=>s.change(d=>checkout(d,op.id),true)}>Перейти</button>}
  </div>
 })}
 <button onClick={()=>s.change(d=>checkout(d,''),true)}><History/>К началу</button></div></div>
}
export function Session(p:PanelProps){
 const sessions=s.project.sessions,active=sessions.find(x=>x.status==='open'),key='session-'+(active?.n||0),text=p.drafts[key]||'',time=p.drafts[key+'-time']||''
 const entries=Object.values(p.world.nodes).filter(e=>e.kind==='event'&&!e.archived)
 return <div className="scroll">
 <div className="bar wrap">
 {active?<><strong>Встреча №{active.n}</strong>
 <button className="on" onClick={()=>s.change(d=>meeting(d,'closed'))}>Завершить</button>
 <button title="Отменить встречу без отката" onClick={()=>s.change(d=>meeting(d,'cancelled'))}>Отменить встречу</button></>:
 <button className="on" onClick={()=>s.change(d=>meeting(d,'open'))}><Play/>Начать сессию</button>}
 <button onClick={()=>p.open('history')}><History/>История</button></div>
 <div className="pad"><textarea className="memo" aria-label="Заметка сессии" placeholder="Черновик встречи…" rows={4} value={text} onChange={e=>p.draft(key,e.target.value)}/>
 <div className="line"><input className="grow" placeholder="Дата в мире" value={time} onChange={e=>p.draft(key+'-time',e.target.value)}/>
 <button disabled={!text.trim()} onClick={()=>{
  const node=entity('event',text.trim().split('\n')[0].slice(0,100),{role:time,description:text})
  if(s.change(d=>commit(d,{type:'create',node},'Хроника · '+node.name)))p.draft(key,'')
 }}><CalendarDays/>В Хронику</button></div>
 <h4>Хроника мира</h4>
 {entries.map(n=><button className="ref" key={n.id} onClick={()=>{p.select(n.id);p.open('inspector',n.id)}}>{n.role} · {n.name}</button>)}
 <h4>Встречи</h4>
 {[...sessions].reverse().map(x=><details key={x.n}><summary>№{x.n} · {at(x.at)} · {x.status==='closed'?'завершена':x.status==='open'?'активна':'отменена'}</summary>
 <p>{p.drafts['session-'+x.n]||'Нет черновика'}</p></details>)}
 </div></div>
}
