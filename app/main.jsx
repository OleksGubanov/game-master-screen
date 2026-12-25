import React,{useState,useRef,useEffect,useLayoutEffect,createContext,useContext} from 'react'
import {createRoot} from 'react-dom/client'
import {PanelsTopLeft,SquareDashed,ChevronDown,ChevronUp,Ellipsis,Columns2,Rows2,Maximize,Minimize,Plus,GripVertical,Undo2,Redo2,Monitor,Search,ArrowLeftRight,Combine,X,Check,PanelTop,Copy,Timer,Images,ListTree,LayoutGrid,SlidersHorizontal,Play,Pause,RotateCcw,ZoomIn,ZoomOut,Scan,Folder,Box,Eye,EyeOff,Heart,Dices,Trash2,Pencil,Settings2,ArrowUp,ArrowDown,Sun,Mountain,Flag,Shield,Swords,MousePointer2,ChevronRight,Layers,Clock,Save,FolderOpen} from 'lucide-react'
import '@fontsource-variable/golos-text'
import './style.css'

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
 if(!n.axis)return axis==='x'?(n.fold?154:100):n.fold?30:63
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
function App(){
 const [root,setRoot]=useState(()=>{try{return JSON.parse(localStorage.lab).root}catch{return frame()}})
 const [focus,setFocus]=useState(leaves(root)[0].id),[max,setMax]=useState(null),[popup,open]=useState(null),[ghost,setGhost]=useState(null)
 const past=useRef([]),future=useRef([]),close=()=>open(null)
 const [error,fail]=useState(false)
 useEffect(()=>{try{localStorage.lab=JSON.stringify({root});fail(false)}catch{fail(true)}},[root])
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
// Presentation is selected from local dimensions, independent of the host.
const density=({w,h})=>h<96?'strip':w<225?'tower':w>h*3?'wide':'normal'
const clock=()=>({seconds:300,left:300,until:0})
const remaining=s=>s.until?Math.max(0,Math.ceil((s.until-Date.now())/1000)):s.left
function Time({s}){
 const [,tick]=useState(0)
 useEffect(()=>{if(!s.until)return
  const t=setInterval(()=>{tick(Date.now());if(!remaining(s))clearInterval(t)},250)
  return ()=>clearInterval(t)
 },[s.until])
 const v=remaining(s)
 return <time className={v?s.until?'accent':'':'bad'}>{String(Math.floor(v/60)).padStart(2,'0')}:{String(v%60).padStart(2,'0')}</time>
}
function Countdown({state:s,update}){
 const [ref,box]=useBox(),mode=density(box),tiny=box.w<160||box.h<65
 const set=v=>update({seconds:v,left:v,until:0})
 return <div ref={ref} className={'watch '+mode}>
 <Time s={s}/>
 <div className="row">
 <button className="primary" title={s.until?'Пауза':'Старт'} onClick={()=>update(s.until?{until:0,left:remaining(s)}:{until:Date.now()+1000*(s.left||s.seconds)})}>{s.until?<Pause/>:<Play/>}{!tiny&&mode!=='tower'&&(s.until?'Пауза':'Старт')}</button>
 {!tiny&&<button title="Сбросить" onClick={()=>set(s.seconds)}><RotateCcw/></button>}</div>
 {box.h>=180&&box.w>=125&&<div className="row presets">{[1,5,15].map(v=><button key={v} className={s.seconds===60*v?'on':''} onClick={()=>set(60*v)}>{v} м</button>)}</div>}
 {box.h>=275&&box.w>180&&<label className="row muted">Секунды<input type="number" min="1" max="5999" value={s.seconds} onChange={e=>set(clamp(+e.target.value,1,5999))}/></label>}
 </div>
}
register('timer','Таймер','Управление игрой',Timer,Countdown,clock,s=><Time s={s}/>)
function Viewer({state:s,update}){
 const input=useRef(),[ref,{w,h}]=useBox()
 function zoom(z){update({z:clamp(z,.25,8),...(z===1?{x:0,y:0}:{})})}
 function file(e){
  const f=e.target.files[0];if(!f)return
  if(f.size>1500000)return alert('Для сохраняемого примера выберите изображение до 1,5 МБ')
  const reader=new FileReader()
  reader.onload=()=>update({src:reader.result,z:1,x:0,y:0})
  reader.readAsDataURL(f)
 }
 return <div ref={ref} className="viewer" onWheel={e=>zoom(s.z*(e.deltaY>0?.9:1.1))}>
 <img draggable="false" src={s.src} style={{transform:'translate('+s.x+'px,'+s.y+'px) scale('+s.z+')'}} onPointerDown={e=>{
  const move=p=>update({x:s.x+p.clientX-e.clientX,y:s.y+p.clientY-e.clientY})
  gesture(e,move,move,()=>update({x:s.x,y:s.y}))
 }}/>
 <input hidden type="file" accept="image/png,image/jpeg,image/webp" ref={input} onChange={file}/>
 <div className="row tools"><button title="Открыть изображение" onClick={()=>input.current.click()}><FolderOpen/></button>
 {w>185&&<><button title="Уменьшить" onClick={()=>zoom(s.z/1.25)}><ZoomOut/></button>{Math.round(s.z*100)}%<button title="Увеличить" onClick={()=>zoom(s.z*1.25)}><ZoomIn/></button></>}
 <button title="Вписать" onClick={()=>zoom(1)}><Scan/></button></div></div>
}
register('image','Изображение','Ресурсы',Images,Viewer,()=>({src:'ridge.svg',x:0,y:0,z:1}))
const objects=['Северный перевал','Сигнальная башня','Каменный мост','Озеро','Дозор','Мира','Рен','Торн','Ориентиры','Маяк','Лагерь','Стежка']
const treeInit=()=>({objects:[...objects],selected:1,hidden:[],closed:[],q:''})
const toggleIn=(arr,i)=>arr.includes(i)?arr.filter(x=>x!==i):[...arr,i]
function ObjectList({state:s,update}){
 const {open,close}=useContext(Lab)
 return <div className="list">{s.objects.map((name,i)=>{
  const folder=i%4===0,group=i-i%4,hidden=s.hidden.includes(i)
  if(s.q?!(folder?s.objects.slice(i,i+4):[name]).some(x=>x.toLowerCase().includes(s.q.toLowerCase())):!folder&&s.closed.includes(group))return null
  const Icon=folder?s.closed.includes(i)?ChevronRight:ChevronDown:[Box,Flag,Mountain,Sun][i%4]
  const select=()=>update({selected:i,...(folder?{closed:toggleIn(s.closed,i)}:{})})
  const show=()=>update({hidden:toggleIn(s.hidden,i)})
  return <div key={i} className={'row item '+(folder?'group ':'')+(s.selected===i?'on':'')} onContextMenu={e=>{
   e.preventDefault()
   open({x:e.clientX,y:e.clientY,content:menu([[MousePointer2,'Выбрать',select],[Eye,hidden?'Показать':'Скрыть',show],[Copy,'Копировать имя',()=>navigator.clipboard.writeText(name)]],close)})
  }}><button className={hidden?'muted':''} onClick={select}><Icon/><span>{name}</span></button>
  <button title={hidden?'Показать':'Скрыть'} onClick={show}>{hidden?<EyeOff/>:<Eye/>}</button></div>
 })}</div>
}
function Tree(props){
 return <div className="tree"><label className="row"><Search/><input type="search" placeholder="Поиск объектов" value={props.state.q} onChange={e=>props.update({q:e.target.value})}/></label><ObjectList {...props}/></div>
}
register('tree','Дерево объектов','Мир и данные',ListTree,Tree,treeInit)
const widgets={}
const widget=(key,label,View,init=()=>({}),height=90)=>widgets[key]={label,View,init,height}
function Health({data,write}){
 return <div className="health"><div className="row"><Heart/> {data.name}<em/><button title="Урон" onClick={()=>write(-1)}>−</button>{data.hp} / 24<button title="Лечение" onClick={()=>write(1)}>+</button></div><meter max="24" value={data.hp}/></div>
}
function Dice({state,update}){
 return <div className="row dice"><select value={state.d} onChange={e=>update({d:+e.target.value})}>{[4,6,8,10,12,20].map(d=><option value={d} key={d}>d{d}</option>)}</select><button className="primary" onClick={()=>update({roll:1+Math.floor(Math.random()*state.d)})}><Dices/>Бросок</button><strong>{state.roll||'—'}</strong></div>
}
function Toolbar({state,update}){
 return <div className="row toolbar">{[MousePointer2,Flag,Shield,Swords,Sun].map((Icon,i)=><button key={i} title={['Выбор','Метка','Защита','Бой','Свет'][i]} className={state.at===i?'on':''} onClick={()=>update({at:i})}><Icon/></button>)}</div>
}
widget('timer','Таймер',Countdown,clock,185)
widget('hp','Здоровье',Health,undefined,65)
widget('dice','Кубики',Dice,()=>({d:20}),55)
widget('bar','Хотбар',Toolbar,()=>({at:0}),45)
widget('card','Карточка',({data})=><div className="row card"><img src="ridge.svg"/><div><strong>{data.name}</strong><div className="muted">Здоровье · {data.hp}</div></div></div>,undefined,70)
widget('action','Действие',({execute,action})=><button className="primary" onClick={execute}>{commands[action].label}</button>,undefined,48)
widget('list','Список',ObjectList,treeInit,190)
widget('input','Текст',({state,update})=><input placeholder="Заметка" value={state.text||''} onChange={e=>update({text:e.target.value})}/>,undefined,50)
widget('controls','Элементы',({state,update})=><div className="row wrap"><button>Кнопка</button><button className="on">Выбрано</button><button disabled>Отключено</button><label><input type="checkbox" checked={!!state.on} onChange={()=>update({on:!state.on})}/> {state.on?'Вкл':'Выкл'}</label><span className="accent">● Готово</span></div>,undefined,90)
const commands={heal:{label:'Лечение +1',run:write=>write(1)},hit:{label:'Урон −1',run:write=>write(-1)},restore:{label:'Восстановить',run:write=>write(24)}}
const sources=()=>[{name:'Мира',hp:18},{name:'Рен',hp:12},{name:'Торн',hp:21}]
function block(type){
 const def=widgets[type]
 return {id:id(),type,source:0,action:'heal',state:def?.init()||{},height:def?.height||160,width:100,children:[]}
}
function Bound({item,change,context,save}){
 const {View}=widgets[item.type],data=context[item.source]
 const write=delta=>save(context.map((d,i)=>i===item.source?{...d,hp:clamp(d.hp+delta,0,24)}:d))
 return <div className={'widget widget-'+item.type}><View data={data} state={item.state} update={v=>change({...item,state:{...item.state,...v}})} write={write} action={item.action} execute={()=>commands[item.action].run(write)}/></div>
}
function Gallery({state:s,update}){
 return <div className="gallery">{s.items.map(t=><div key={t.id}><h4>{widgets[t.type].label}</h4><div style={{height:t.height}}><Bound context={s.context} save={context=>update({context})} item={t} change={v=>update({items:s.items.map(x=>x===t?v:x)})}/></div></div>)}</div>
}
register('gallery','Галерея','Инструменты',LayoutGrid,Gallery,()=>({items:Object.keys(widgets).map(block),context:sources()}))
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
 const [edit,toggle]=useState(!s.layout.children.length)
 const {open,close}=useContext(Lab)
 function modify(node,fn){
  const next=structuredClone(s.layout)
  fn(findNode(next,node.id),next)
  update({layout:next})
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
function demo(){
 const board=frame('board')
 active(board).state.layout.children=['card','hp','action','dice','bar'].map(block)
 return pair('x',frame('tree'),pair('x',pair('y',frame('image'),frame('timer'),.74),board,.7),.21)
}
createRoot(document.getElementById('root')).render(<App/>)
