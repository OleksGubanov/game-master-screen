import React,{useState, useRef, useEffect, useContext} from 'react'
import {ChevronDown, Ellipsis, Search, Copy, Timer, Images, ListTree, LayoutGrid, Play, Pause, RotateCcw, ZoomIn, ZoomOut, Scan, Box, Eye, EyeOff, Heart, Dices, Sun, Mountain, Flag, Shield, Swords, MousePointer2, ChevronRight, FolderOpen} from 'lucide-react'
import {id, clamp, register, Lab, useBox, gesture, menu, anchor} from './shell.jsx'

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
 const [,refresh]=useState(0)
 useEffect(()=>{if(!s.until)return;const t=setTimeout(()=>refresh(Date.now()),Math.max(0,s.until-Date.now()+5));return ()=>clearTimeout(t)},[s.until])
 const running=!!(s.until&&remaining(s))
 return <div ref={ref} className={'watch '+mode}>
 <Time s={s}/>
 <div className="row">
 <button className="primary" title={running?'Пауза':'Старт'} onClick={()=>update(running?{until:0,left:remaining(s)}:{until:Date.now()+1000*(s.left||s.seconds)})}>{running?<Pause/>:<Play/>}{!tiny&&mode!=='tower'&&(running?'Пауза':'Старт')}</button>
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
 const [ref,{w}]=useBox(),{open,close}=useContext(Lab)
 const tools=[MousePointer2,Flag,Shield,Swords,Sun].map((Icon,i)=>[Icon,['Выбор','Метка','Защита','Бой','Свет'][i],()=>update({at:i})])
 const limit=w>=164?5:Math.max(0,Math.floor((w-34)/34))
 return <div ref={ref} className="row toolbar">{tools.slice(0,limit).map(([Icon,name,fn],i)=><button key={i} title={name} className={state.at===i?'on':''} onClick={fn}><Icon/></button>)}
 {limit<5&&<button title="Ещё инструменты" className={state.at>=limit?'on':''} onClick={e=>open({...anchor(e),content:menu(tools.slice(limit),close)})}><Ellipsis/></button>}</div>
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

export { widgets, block, Bound, commands, sources, widget }
