import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowDown,ArrowUp,Eye,EyeOff,LockKeyhole,LockKeyholeOpen,Scan,Minus,Plus,Settings2} from 'lucide-react'
import type {PanelProps} from '../panel'
import type {Entity} from '../domain/types'
import type {Pictures} from './paint'
import {clamp,zoomAt,type Camera} from './geometry'

export function useBoard(p:PanelProps,width:number,height:number) {
  const ref=useRef<HTMLDivElement>(null)
  const [box,resize]=useState({width:1,height:1})
  useLayoutEffect(()=>{
    const node=ref.current!
    let frame=0
    // A parent dock can still be moving when an embedded map reports its final size.
    const moving=new Set<HTMLElement>()
    function onResize(event:Event){
      const {host,preview}=(event as CustomEvent<{host:HTMLElement;preview:boolean}>).detail
      if(!preview)moving.delete(host)
      else if(host.contains(node))moving.add(host)
    }
    function measure(){
      frame=0
      const width=node.clientWidth,height=node.clientHeight
      if(width&&height)resize(prev=>prev.width===width&&prev.height===height?prev:{width,height})
    }
    // Measure the actual canvas viewport after toolbars and scrollbars take their space.
    const observer=new ResizeObserver(()=>{
      if(moving.size){if(!frame)frame=requestAnimationFrame(measure)}
      else {cancelAnimationFrame(frame);measure()}
    })
    document.addEventListener('sd:resize',onResize)
    observer.observe(node)
    return ()=>{
      observer.disconnect()
      cancelAnimationFrame(frame)
      document.removeEventListener('sd:resize',onResize)
    }
  },[])
  const zoom=clamp(Math.min((box.width-32)/width,(box.height-32)/height),.01,8)
  const camera:Camera=p.view.camera??{x:(box.width-width*zoom)/2,y:(box.height-height*zoom)/2,zoom}
  const move=(camera:Camera|null)=>p.setView({camera})
  const scale=(k:number)=>move(zoomAt(camera,{x:box.width/2,y:box.height/2},k))
  function wheel(e:React.WheelEvent) {
    const rect=ref.current!.getBoundingClientRect()
    e.stopPropagation()
    move(zoomAt(camera,{x:e.clientX-rect.x,y:e.clientY-rect.y},e.deltaY<0?1.15:1/1.15))
  }
  const controls=<>
    <button title="Уменьшить" onClick={()=>scale(1/1.25)}><Minus/></button>
    <button title="Вписать в окно" onClick={()=>move(null)}><Scan/> {Math.round(camera.zoom*100)}%</button>
    <button title="Увеличить" onClick={()=>scale(1.25)}><Plus/></button>
    <button title="Слои и параметры (N)" aria-pressed={p.view.tools!==false} onClick={()=>p.setView({tools:p.view.tools===false})}><Settings2/></button>
  </>
  return {ref,camera,move,controls,box,wheel}
}
export function usePictures(p:PanelProps,keys:(string|undefined)[]) {
  const records=Array.from(new Set(keys.filter((k):k is string=>!!k))).map(key=>[key,p.media(key)])
  const version=JSON.stringify(records)
  const [entries,set]=useState(new Map<string,HTMLImageElement|null>())
  useEffect(()=>{
    let active=true
    const urls=new Set(records.map(r=>r[1]))
    const update=(url:string,img:HTMLImageElement|null)=>{
      if(active) set(prev=>new Map(prev).set(url,img))
    }
    set(prev=>new Map([...prev].filter(([url])=>urls.has(url))))
    for(const url of urls) if(url && !entries.has(url)) {
      const img=new Image()
      img.onload=()=>update(url,img)
      img.onerror=()=>update(url,null)
      img.src=url
    }
    return ()=>{active=false}
  },[version])
  const pictures:Pictures=new Map()
  for(const [key,url] of records) {
    const img=entries.get(url)
    if(img) pictures.set(key,img)
  }
  return pictures
}
export function requireImages(images:Pictures,keys:(string|undefined)[]) {
  if(keys.some(k=>k&&!images.has(k))) throw Error('Изображение не загружено. Проверьте ресурс')
}
export const resources=(p:PanelProps)=>Object.values(p.world.nodes).filter(e=>!e.archived && e.kind==='asset' && e.file?.mime.startsWith('image/'))
export function Options({list}:{list:Entity[]}) {
  return <>{list.map(e=><option value={e.id} key={e.id}>{e.name}{e.visible?'':' · личное'}</option>)}</>
}
export function Numeric({label,value,min=-50000,max=50000,step=1,change}:{label:string,value:number,min?:number,max?:number,step?:number,change:(x:number)=>void}) {
  return <label>{label}<input key={value} type="number" min={min} max={max} step={step} defaultValue={+value.toFixed(3)}
    onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.blur(); if(e.key==='Escape'){e.currentTarget.value=String(value);e.currentTarget.blur()}}}
    onBlur={e=>{
      const next=e.currentTarget.valueAsNumber
      e.currentTarget.value=String(+value.toFixed(3))
      if(Number.isFinite(next) && next>=min && next<=max && next!==+value.toFixed(3)) change(next)
    }}/></label>
}
export function LayerButtons({visible,locked,index,count,change,move}:{
  visible:boolean,locked:boolean,index:number,count:number,
  change:(v:{visible?:boolean,locked?:boolean})=>void,move:(dir:number)=>void
}) {
  return <>
    <button title={visible?'Скрыть слой':'Показать слой'} onClick={()=>change({visible:!visible})}>{visible?<Eye/>:<EyeOff/>}</button>
    <button title={locked?'Разблокировать':'Заблокировать'} onClick={()=>change({locked:!locked})}>{locked?<LockKeyhole/>:<LockKeyholeOpen/>}</button>
    <button title="Выше" disabled={locked || index===count-1} onClick={()=>move(1)}><ArrowUp/></button>
    <button title="Ниже" disabled={locked || index===0} onClick={()=>move(-1)}><ArrowDown/></button>
  </>
}
export function shift<T>(items:T[],index:number,direction:number):T[] {
  const copy=[...items]
  copy.splice(index+direction,0,...copy.splice(index,1))
  return copy
}
