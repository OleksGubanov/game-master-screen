import React,{useState, useContext} from 'react'
import {ChevronDown, Ellipsis, Plus, GripVertical, Combine, Check, Copy, SlidersHorizontal, Trash2, Pencil, Settings2, ArrowUp, ArrowDown, ChevronRight} from 'lucide-react'
import {id, clamp, register, pair, Lab, gesture, Split, menu, anchor} from './shell.jsx'
import {widgets, block, Bound, commands, sources} from './widgets.jsx'

const containers={group:'Группа',row:'Строка',grid:'Сетка',tabs:'Вкладки',split:'Две панели'}
const label=t=>widgets[t]?.label||containers[t]
function container(type){
 const node=block(type)
 if(type==='split')Object.assign(node,pair('x',block('group'),block('group')),{height:285})
 return node
}
function findNode(n,key){
 if(n.id===key)return n
 if(n.axis)return findNode(n.a,key)||findNode(n.b,key)
 for(const child of n.children){const hit=findNode(child,key);if(hit)return hit}
}
function duplicate(n){
 return {...n,id:id(),children:n.children.map(duplicate),...(n.axis?{a:duplicate(n.a),b:duplicate(n.b)}:{})}
}
function EditorSettings({node,apply}){
 const [s,set]=useState(node)
 function field(key,options){
  return <select value={s[key]} onChange={e=>set({...s,[key]:key==='source'?+e.target.value:e.target.value})}>{Object.entries(options).map(([value,text])=><option key={value} value={value}>{text}</option>)}</select>
 }
 return <div className="settings stack"><strong>{label(s.type)}</strong>
 <label>Название<input value={s.title||''} onChange={e=>set({...s,title:e.target.value})}/></label>
 {['action','card','hp'].includes(s.type)&&<label>Источник{field('source',sources().map(d=>d.name))}</label>}
 {s.type==='action'&&<label>Команда{field('action',Object.fromEntries(Object.entries(commands).map(([k,v])=>[k,v.label])))}</label>}
 {['height','width'].map(k=><label key={k}>{k==='height'?'Высота, px':'Ширина, %'}<input type="number" value={s[k]} onChange={e=>set({...s,[k]:+e.target.value})}/></label>)}
 <button className="primary" onClick={()=>apply({...s,width:clamp(s.width,15,100),height:clamp(s.height,36,1400)})}>Применить</button></div>
}
function Board({state:s,update}){
 const edit=s.edit??!s.layout.children.length,toggle=edit=>update({edit})
 const {open,close}=useContext(Lab)
 function modify(node,fn){
  const next=structuredClone(s.layout)
  fn(findNode(next,node.id),next)
  update({layout:next,edit})
 }
 const change=v=>modify(v,n=>Object.assign(n,v))
 function add(e,n){
  open({...anchor(e),content:<div className="groups add">{[Object.keys(widgets),Object.keys(containers)].map((types,i)=><div key={i}><h4>{i?'Контейнеры':'Компоненты'}</h4>{types.map(t=><button key={t} onClick={()=>{
   modify(n,v=>v.children.push(container(t)));close()
  }}><Plus/>{label(t)}</button>)}</div>)}</div>})
 }
 function move(e,n,parent){
  let target
  function clear(){target?.classList.remove('drop');target=null}
  const board=e.currentTarget.closest('.board')
  gesture(e,p=>{
   clear()
   const el=document.elementFromPoint(p.clientX,p.clientY)?.closest('[data-in]')
   if(el&&board.contains(el)&&!findNode(n,el.dataset.in)&&el.dataset.before!==n.id){target=el;el.classList.add('drop')}
  },()=>{
   if(!target)return
   const {before,in:key}=target.dataset
   modify(parent,(v,root)=>{
    v.children=v.children.filter(t=>t.id!==n.id)
    const list=findNode(root,key).children
    list.splice(before?list.findIndex(t=>t.id===before):list.length,0,n)
   })
   clear()
  },clear)
 }
 function render(n,parent,index){
  const top=!parent,kind=n.type,def=widgets[kind],group=!def&&!n.axis,rows=n.children
  const at=Math.min(n.state.at||0,rows.length-1)
  const name=n.title||label(kind)
  function reorder(delta){modify(parent,p=>{p.children.splice(index,1);p.children.splice(index+delta,0,n)})}
  function settings(e){open({...anchor(e),content:<EditorSettings node={n} apply={v=>{change(v);close()}}/>})}
  function actions(e){
   open({...anchor(e),content:menu([
    [Settings2,'Настроить',settings],[ArrowUp,'Раньше',index>0&&(()=>reorder(-1))],[ArrowDown,'Позже',index<parent.children.length-1&&(()=>reorder(1))],
    [Copy,'Копировать',()=>modify(parent,p=>p.children.splice(index+1,0,duplicate(n)))],
    [Combine,'Обернуть в группу',()=>modify(parent,p=>p.children[index]={...block('group'),children:[n]})],
    [Trash2,'Удалить',()=>modify(parent,p=>p.children.splice(index,1))]
   ],close)})
  }
  function resize(e){
   const el=e.currentTarget.previousElementSibling
   let height=n.height
   gesture(e,p=>{height=clamp(n.height+p.clientY-e.clientY,36,1400);el.style.height=height+'px'},()=>change({...n,height}),()=>el.style.height=n.height+'px')
  }
  return <div key={n.id} className={'node '+(top?'top':'')} style={top?{}:{width:n.width+'%'}} data-in={parent?.id} data-before={top?undefined:n.id}>
   {edit&&!top?<div className="row handle"><button className="grab" title="Переместить" onPointerDown={e=>move(e,n,parent)}><GripVertical/>{name}</button>
   <button title="Настроить" onClick={settings}><Settings2/></button><button title="Операции" onClick={actions}><Ellipsis/></button></div>:
   !top&&kind==='group'?<button className="groupTitle" onClick={()=>change({...n,closed:!n.closed})}>{n.closed?<ChevronRight/>:<ChevronDown/>}{name}</button>:!top&&n.title?<h4>{name}</h4>:null}
   {def?<div style={{height:n.height}}><Bound item={n} change={change} context={s.context} save={context=>update({context})}/></div>:
    n.axis?<div style={{height:n.height}}><Split n={n} change={change} render={side=><div className="inner">{render(side)}</div>}/></div>:
    (edit||!n.closed)&&<div className={'items layout-'+kind} data-in={n.id}>
     {kind==='tabs'&&!edit&&<div className="row wrap">{rows.map((t,i)=><button key={t.id} className={at===i?'on':''} onClick={()=>change({...n,state:{at:i}})}>{t.title||label(t.type)}</button>)}</div>}
     {rows.map((t,i)=>kind==='tabs'&&!edit&&i!==at?null:render(t,n,i))}
     {edit&&<button className="insert" data-in={n.id} onClick={e=>add(e,n)}><Plus/>{n===s.layout?'Добавить':'Внутрь'}</button>}
    </div>}
   {edit&&!group&&<div className="resize" onPointerDown={resize} title="Изменить высоту"/>}
  </div>
 }
 return <div className={'board '+(edit?'editing':'')}><div className="row mode"><em/><button className={edit?'on':''} onClick={()=>toggle(!edit)}>{edit?<Check/>:<Pencil/>}{edit?'Готово':'Изменить'}</button></div>{render(s.layout)}</div>
}
const boardInit=()=>({layout:block('group'),context:sources()})
register('board','Композиция','Инструменты',SlidersHorizontal,Board,boardInit)
