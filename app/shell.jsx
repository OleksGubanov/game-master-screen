import React,{useState, useRef, useEffect, useLayoutEffect, createContext, useContext} from 'react'
import {PanelsTopLeft, SquareDashed, ChevronDown, ChevronUp, Ellipsis, Columns2, Rows2, Maximize, Minimize, Plus, Undo2, Redo2, Monitor, Search, Combine, X, Check, Copy, LayoutGrid, ArrowUp, ArrowDown, Layers} from 'lucide-react'

const id=()=>crypto.randomUUID(), clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const editors={}, register=(type,name,category,Icon,View,init=()=>({}),status=null)=>editors[type]={type,name,category,Icon,View,init,status}
function Blank({choose,split}){
 return <div className="blank stack"><SquareDashed size={35}/><strong>Пустая область</strong>
 <button className="primary" onClick={choose}><PanelsTopLeft/>Выбрать редактор</button>
 <div className="row"><button title="Разделить справа" onClick={()=>split('x')}><Columns2/><span>Справа</span></button><button title="Разделить снизу" onClick={()=>split('y')}><Rows2/><span>Снизу</span></button></div></div>
}
register('blank','Пустая область','Инструменты',SquareDashed,Blank)
const instance=(type='blank')=>({type,id:id(),state:editors[type].init()})
const frame=(type='blank')=>({id:id(),tabs:[instance(type)],at:0})
const pair=(axis,a,b,r=.5)=>({axis,a,b,r,id:id()})
const leaves=n=>n.axis?[...leaves(n.a),...leaves(n.b)]:[n]
function replace(n,key,value){
 if(n.id===key)return value
 if(!n.axis)return n
 const a=replace(n.a,key,value),b=replace(n.b,key,value)
 return a&&b?{...n,a,b}:a||b
}
function sibling(n,key){
 if(!n.axis)return
 if(n.a.id===key)return n.b
 if(n.b.id===key)return n.a
 return sibling(n.a,key)||sibling(n.b,key)
}
const get=(n,key)=>leaves(n).find(f=>f.id===key)
const active=f=>f.tabs[f.at]
const Lab=createContext()
function useBox(){
 const ref=useRef(),[box,set]=useState({w:0,h:0})
 useLayoutEffect(()=>{
  const observer=new ResizeObserver(([{contentRect:r}])=>set({w:r.width,h:r.height}))
  observer.observe(ref.current)
  return ()=>observer.disconnect()
 },[])
 return [ref,box]
}
function gesture(e,move,finish,cancel=()=>{}){
 if(e.button!==0)return
 e.preventDefault()
 const stop=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('keydown',key);window.removeEventListener('blur',abort);window.removeEventListener('pointercancel',abort)}
 const abort=()=>{stop();cancel()},up=p=>{stop();finish(p)},key=p=>{if(p.key==='Escape')abort()}
 window.addEventListener('pointermove',move)
 window.addEventListener('pointerup',up)
 window.addEventListener('keydown',key)
 window.addEventListener('blur',abort)
 window.addEventListener('pointercancel',abort)
}
const folded=n=>n.axis?folded(n.a)&&folded(n.b):n.fold
function minimum(n,axis){
 if(!n.axis)return axis==='x'?(n.fold?30:100):n.fold?30:63
 const a=minimum(n.a,axis),b=minimum(n.b,axis)
 return axis===n.axis?a+b+4:Math.max(a,b)
}
function Split({n,render,change}){
 const [ref,{w,h}]=useBox(), x=n.axis==='x',len=(x?w:h)-4
 const lo=minimum(n.a,n.axis),hi=len-minimum(n.b,n.axis)
 const fixed=folded(n.a)||folded(n.b)
 const [temp,set]=useState(null)
 const ratio=temp??n.r
 const px=hi<lo?Math.max(0,len*lo/(lo+len-hi)):folded(n.a)?lo:folded(n.b)?hi:clamp(ratio*len,lo,hi)
 const save=r=>{set(null);change({...n,r:clamp(r,.02,.98)})}
 function drag(e){
  if(fixed||hi<=lo)return
  const r=ref.current.getBoundingClientRect()
  const calc=p=>clamp(x?p.clientX-r.left:p.clientY-r.top,lo,hi)/len
  gesture(e,p=>set(calc(p)),p=>save(calc(p)),()=>set(null))
 }
 return <div className={'split '+n.axis} ref={ref} style={{[x?'gridTemplateColumns':'gridTemplateRows']:px+'px 4px minmax(0,1fr)'}}>
 {render(n.a,v=>change({...n,a:v}))}
 <div role="separator" aria-orientation={x?'vertical':'horizontal'} tabIndex={fixed?-1:0} title="Потянуть границу · двойной щелчок поровну" className={'bar '+(fixed?'fixed':'')} onPointerDown={drag} onDoubleClick={()=>!fixed&&save(.5)} onKeyDown={e=>{if(!fixed&&e.key.startsWith('Arrow'))save(n.r+(['ArrowLeft','ArrowUp'].includes(e.key)?-.04:.04))}}/>
 {render(n.b,v=>change({...n,b:v}))}</div>
}
function Popup({popup,close}){
 const ref=useRef()
 useLayoutEffect(()=>{
  const el=ref.current
  const position=()=>{el.style.left=clamp(popup.x,5,innerWidth-el.offsetWidth-5)+'px';el.style.top=clamp(popup.y,5,innerHeight-el.offsetHeight-5)+'px'}
  const o=new ResizeObserver(position);o.observe(el);position()
  el.querySelector('input,button:enabled')?.focus()
  const outside=e=>{if(!el.contains(e.target))close()}
  window.addEventListener('pointerdown',outside,true);window.addEventListener('resize',position)
  return ()=>{o.disconnect();window.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',position)}
 },[popup])
 function key(e){
  const list=[...ref.current.querySelectorAll('button:enabled')],i=list.indexOf(e.target)
  if(e.key==='Escape'){close();return}
  if(e.key==='Enter'&&i<0&&popup.palette){list[0]?.click();return}
  if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Tab'].includes(e.key))return
  if(e.target.matches('input,select')&&!popup.palette)return
  if(i<0&&['ArrowLeft','ArrowRight'].includes(e.key))return
  e.preventDefault()
  const step=e.shiftKey||['ArrowUp','ArrowLeft'].includes(e.key)?-1:1
  list[(i<0?step>0?0:list.length-1:(i+step+list.length)%list.length)]?.focus()
 }
 return <div ref={ref} className="popup" onKeyDown={key}>{popup.content}</div>
}
function Palette({pick,current}){
 const [q,set]=useState('')
 const groups=Object.groupBy(Object.values(editors).filter(e=>(e.name+' '+e.category+' '+e.type).toLowerCase().includes(q.trim().toLowerCase())),e=>e.category)
 return <div className="palette"><label className="row"><Search/><input placeholder="Найти редактор" value={q} onChange={e=>set(e.target.value)}/></label>
 <div className="groups">{Object.entries(groups).map(([name,items])=><div key={name}><h4>{name}</h4>{items.map(({type,name,Icon})=><button className={current===type?'on':''} key={type} onClick={()=>pick(type)}><Icon/>{name}{current===type&&<Check/>}</button>)}</div>)}
 {!Object.keys(groups).length&&<p>Нет совпадений</p>}</div></div>
}
function menu(items,close){
 return <div className="menu">{items.map(([Icon,name,fn,hint],i)=>Icon?<button key={i} disabled={!fn} onClick={e=>{close();fn?.(e)}}><Icon/>{name}<small>{hint}</small></button>:<hr key={i}/>)}</div>
}
const anchor=e=>{const r=e.currentTarget.getBoundingClientRect();return {x:r.left,y:r.bottom+3}}
function Frame({n}){
 const {root,commit,patch,focus,setFocus,max,setMax,open,close,setGhost}=useContext(Lab)
 const it=active(n),{name,Icon,View,status}=editors[it.type]
 const update=v=>patch(n.id,it.id,v)
 const put=v=>commit(replace(root,n.id,v),v?.id)
 function choose(e,add=false){
  open({...anchor(e),palette:true,content:<Palette current={!add&&it.type} pick={t=>{
   close()
   if(!add&&t===it.type)return
   const tabs=n.tabs.slice(),at=add?tabs.length:n.at
   tabs[at]=instance(t);put({...n,tabs,at,fold:false})
  }}/>})
 }
 function split(axis,r=.5){
  const other=frame()
  commit(replace(root,n.id,pair(axis,{...n,fold:false},other,r)),other.id)
 }
 const toggle=()=>setMax(max?null:n.id)
 const fold=()=>put({...n,fold:!n.fold})
 const near=sibling(root,n.id)
 function join(){
  const tabs=[...n.tabs,...leaves(near).flatMap(t=>t.tabs)]
  commit(replace(replace(root,near.id,null),n.id,{...n,tabs,fold:false}),n.id)
 }
 function actions(e){
  e.preventDefault()
  open({...(e.type==='contextmenu'?{x:e.clientX,y:e.clientY}:anchor(e)),content:menu([
   [PanelsTopLeft,'Сменить редактор',choose,'F2'],[Plus,'Новая вкладка',p=>choose(p,true),'Ctrl T'],
   [Copy,'Дублировать',()=>put({...n,tabs:[...n.tabs,{...structuredClone(it),id:id()}],at:n.tabs.length})],[],
   [Columns2,'Разделить справа',()=>split('x')],[Rows2,'Разделить снизу',()=>split('y')],
   [Combine,'Объединить во вкладки',near&&join],[],
   [n.fold?ChevronDown:ChevronUp,n.fold?'Раскрыть':'Свернуть',fold],
   [max?Minimize:Maximize,max?'Восстановить':'Максимизировать',toggle,'Ctrl Space'],
   [X,n.tabs.length>1?'Закрыть вкладку':'Закрыть область',()=>put(n.tabs.length>1?{...n,tabs:n.tabs.filter(t=>t!==it),at:Math.max(0,n.at-1)}:near?null:frame())]
  ],close)})
 }
 function drag(e,corner=false){
  const rect=e.currentTarget.closest('section').getBoundingClientRect()
  let apply
  const reset=()=>setGhost(null)
  gesture(e,p=>{
   apply=null;reset()
   const {clientX:x,clientY:y}=p
   if(Math.hypot(x-e.clientX,y-e.clientY)<7)return
   if(corner){
    const dx=rect.right-x,dy=y-rect.top,side=dx>dy
    const r=clamp(side?1-dx/rect.width:dy/rect.height,.18,.82)
    setGhost({left:rect.x+(side?r*rect.width:0),top:rect.y+(side?0:r*rect.height),width:rect.width*(side?1-r:1),height:rect.height*(side?1:1-r),label:side?'Справа':'Снизу'})
    apply=()=>split(side?'x':'y',r);return
   }
   const el=document.elementFromPoint(x,y)?.closest('section')
   if(!el||el.id===n.id)return
   const target=get(root,el.id),b=el.getBoundingClientRect()
   const u=(x-b.x)/b.width,v=(y-b.y)/b.height
   const dist=[u,1-u,v,1-v],edge=Math.min(...dist),k=edge<.24?dist.indexOf(edge):4
   setGhost({left:b.x+(k===1?b.width/2:0),top:b.y+(k===3?b.height/2:0),width:b.width*(k<2?.5:1),height:b.height*(k===2||k===3?.5:1),label:['Слева','Справа','Сверху','Снизу','Обменять'][k]})
   apply=()=>{
    if(k===4){
     const tmp={...target,id:id()}
     commit(replace(replace(replace(root,target.id,tmp),n.id,target),tmp.id,n),n.id)
    }else commit(replace(replace(root,n.id,null),target.id,pair(k<2?'x':'y',...k%2?[target,n]:[n,target])),n.id)
   }
  },()=>{reset();apply?.()},reset)
 }
 return <section id={n.id} className={(focus===n.id?'selected ':'')+(n.fold&&!max?'fold':'')} onPointerDownCapture={()=>setFocus(n.id)} onFocusCapture={()=>setFocus(n.id)}>
 <header onContextMenu={actions}>
 <button className="picker" title={'Сменить редактор · '+name+' (F2)'} onClick={choose}><Icon/><ChevronDown size={12}/></button>
 <div className="grip" title="Перетащить · двойной щелчок для максимизации" onDoubleClick={toggle} onPointerDown={e=>drag(e)}>{name}</div>
 {n.fold&&!max&&status?.(it.state)}
 {n.tabs.length>1&&<button title="Вкладки" onClick={e=>open({...anchor(e),content:menu(n.tabs.map((t,i)=>[editors[t.type].Icon,editors[t.type].name+' · '+(i+1),()=>put({...n,at:i}),n.at===i?'✓':'']),close)})}>{n.at+1}/{n.tabs.length}</button>}
 <button className="collapse" title={max?'Восстановить':n.fold?'Раскрыть':'Свернуть'} onClick={max?toggle:fold}>{max?<Minimize/>:n.fold?<ChevronDown/>:<ChevronUp/>}</button>
 <button title="Меню области" onClick={actions}><Ellipsis/></button>
 <div className="corner" title="Потянуть влево или вниз для разделения" onPointerDown={e=>drag(e,true)}/>
 </header>
 {(!n.fold||max)&&<div className="body"><View key={it.id} state={it.state} update={update} choose={choose} split={split}/></div>}</section>
}
function App({demo}){
 const [root,setRoot]=useState(()=>{try{const saved=JSON.parse(localStorage.lab).root;return leaves(saved).every(f=>editors[active(f).type]&&f.tabs.every(t=>editors[t.type]))?saved:frame()}catch{return frame()}})
 const [focus,setFocus]=useState(leaves(root)[0].id),[max,setMax]=useState(null),[popup,open]=useState(null),[ghost,setGhost]=useState(null)
 const past=useRef([]),future=useRef([]),close=()=>open(null)
 const [error,fail]=useState(false)
 useLayoutEffect(()=>{try{localStorage.lab=JSON.stringify({root});fail(false)}catch{fail(true)}},[root])
 function show(next,key){
  setRoot(next);setFocus(get(next,key)?key:leaves(next)[0].id);setMax(null);close()
 }
 function commit(next,key=focus){
  past.current=[...past.current.slice(-29),root];future.current=[];show(next,key)
 }
 function patch(key,tab,v){
  setRoot(old=>{
   const f=get(old,key)
   return !f?old:replace(old,key,{...f,tabs:f.tabs.map(t=>t.id===tab?{...t,state:{...t.state,...v}}:t)})
  })
 }
 function history(back){
  const [from,to]=back?[past,future]:[future,past]
  if(!from.current.length)return
  to.current.push(root)
  const states=new Map(leaves(root).flatMap(f=>f.tabs.map(t=>[t.id,t])))
  function sync(n){return n.axis?{...n,a:sync(n.a),b:sync(n.b)}:{...n,tabs:n.tabs.map(t=>states.get(t.id)||t)}}
  show(sync(from.current.pop()))
 }
 useEffect(()=>{
  function key(e){
   if(popup){if(e.key==='Escape')close();return}
   if(e.key==='Escape'){setMax(null);return}
   if(e.target.matches('input,textarea,select'))return
   const el=document.getElementById(focus)
   if(e.key==='F2')el?.querySelector('.picker').click()
   else if(e.ctrlKey&&e.code==='Space')setMax(max?null:focus)
   else if(e.ctrlKey&&e.code==='KeyT'){el?.querySelector('[title="Меню области"]').click();setTimeout(()=>document.querySelector('.menu button:nth-child(2)')?.click())}
   else if(e.ctrlKey&&e.code==='KeyZ')history(!e.shiftKey)
   else return
   e.preventDefault()
  }
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 })
 function render(n,change){return n.axis?<Split key={n.id} n={n} render={render} change={change}/>:<Frame key={n.id} n={n}/>}
 return <Lab.Provider value={{root,commit,patch,focus,setFocus,max,setMax,open,close,setGhost}}>
 <nav><b><Layers/>GMS</b><span>Interface Lab</span><em/>
 <button disabled={!past.current.length} title="Отменить компоновку · Ctrl Z" onClick={()=>history(true)}><Undo2/></button>
 <button disabled={!future.current.length} title="Вернуть компоновку · Ctrl Shift Z" onClick={()=>history(false)}><Redo2/></button>
 <button onClick={()=>commit(frame())}><Plus/>С чистого листа</button>
 <button onClick={()=>commit(demo())}><LayoutGrid/>Пример</button>
 <button onClick={()=>window.lab?.player()} disabled={!window.lab}><Monitor/>Игроки</button></nav>
 <main>{render(max?get(root,max):root,v=>commit(v))}</main>
 <footer><span className={error?'bad':''}>●　{error?'Ошибка сохранения':'Локально'}</span><em/>{max?'Esc　Восстановить':'F2　Редактор　　 ПКМ по заголовку　Меню　　 Ctrl Пробел　Максимум'}</footer>
 {popup&&<Popup popup={popup} close={close}/>}
 {ghost&&<div className="ghost" style={{...ghost,label:undefined}}>{ghost.label}</div>}
 </Lab.Provider>
}

export { id, clamp, register, frame, pair, active, Lab, useBox, gesture, Split, menu, anchor, App }
