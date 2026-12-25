import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Search,X} from 'lucide-react'
import type {Descriptor,PickRequest} from './contract'
import {Field,IconButton,EmptyState,Rule} from './Primitives'

export function Picker({request,items,dismiss}:{request:PickRequest;items:Descriptor[];dismiss:()=>void}){
 const [query,setQuery]=useState(''),[index,select]=useState(0)
 const box=useRef<HTMLDivElement>(null),field=useRef<HTMLInputElement>(null)
 const categories=new Map<string,Descriptor[]>()
 const keyword=query.trim().toLocaleLowerCase()
 for(const entry of items){
  if(keyword&&!([entry.name,entry.category,entry.id,entry.description].join(' ').toLowerCase().includes(keyword)))continue
  if(!categories.has(entry.category))categories.set(entry.category,[])
  categories.get(entry.category)!.push(entry)
 }
 const entries=Array.from(categories.values()).flat()
 const focus=entries[index]??entries[0]
 const choose=(key:string)=>{dismiss();request.choose(key)}
 useLayoutEffect(()=>{
  const root=box.current!,a=request.rect
  function place(){
   const {width:w,height:h}=root.getBoundingClientRect()
   const maxX=window.innerWidth-w-8,maxY=window.innerHeight-h-8
   root.style.left=Math.max(8,Math.min(maxX,a.left))+'px'
   root.style.top=Math.max(8,Math.min(maxY,a.bottom+5<=maxY?a.bottom+5:a.top>h+5?a.top-h-5:a.bottom+5))+'px'
  }
  const resize=new ResizeObserver(place)
  resize.observe(root);window.addEventListener('resize',place);place()
  const task=requestAnimationFrame(()=>field.current?.focus())
  return ()=>{cancelAnimationFrame(task);resize.disconnect();window.removeEventListener('resize',place)}
 },[request])
 useEffect(()=>{box.current?.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'})},[index,query])
 function key(e:React.KeyboardEvent){
  if(e.key==='Escape'){e.preventDefault();dismiss();return}
  if(e.key==='Enter'&&focus){e.preventDefault();choose(focus.id);return}
  if(!entries.length)return
  let next=index
  if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key)){
    const buttons=Array.from(box.current!.querySelectorAll<HTMLElement>('[role=option]'))
    const rect=buttons[index]?.getBoundingClientRect()
    if(!rect)return
    const horiz=['ArrowLeft','ArrowRight'].includes(e.key),sign=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1
    const candidates=buttons.map((b,i)=>{
     const r=b.getBoundingClientRect()
     const dx=r.left-rect.left,dy=r.top-rect.top
     const along=sign*(horiz?dx:dy),cross=Math.abs(horiz?dy:dx)
     return {i,cost:along>1?along+cross*2:Infinity}
    }).filter(x=>Number.isFinite(x.cost)).sort((a,b)=>a.cost-b.cost)
    next=candidates[0]?.i??(index+sign+buttons.length)%buttons.length
  }else if(e.key==='Tab')next=(index+(e.shiftKey?-1:1)+entries.length)%entries.length
  else return
  e.preventDefault();select(next)
 }
 return createPortal(<div className="pick-back" onMouseDown={e=>{if(e.target===e.currentTarget)dismiss()}} onKeyDown={key}>
  <div className="pick-box" ref={box} role="dialog" aria-label={request.label}>
   <div className="pick-row"><Search/><Field ref={field} placeholder={request.label} aria-label="Поиск редактора" value={query} onChange={e=>{setQuery(e.target.value);select(0)}}/>
    <IconButton title="Закрыть палитру" onClick={dismiss}><X/></IconButton></div>
   <Rule/>
   <div className="pick-grid" role="listbox">
    {[...categories].map(([name,group])=><section key={name}><h4>{name}</h4>
     {group.map(({id,name,icon:Icon,description})=><button key={id} data-choice={id} role="option" tabIndex={-1} aria-selected={focus?.id===id}
      title={description} onMouseMove={()=>select(entries.findIndex(x=>x.id===id))} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(id)}><Icon/>{name}</button>)}
    </section>)}
   </div>
   {focus?<div className="pick-hint"><span>{focus.description}</span><kbd>↵</kbd></div>:<EmptyState>Нет подходящих редакторов</EmptyState>}
  </div>
 </div>,document.body)
}
