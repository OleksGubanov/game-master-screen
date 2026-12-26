import {useLayoutEffect,useRef,type ReactNode} from 'react'
import {useIntrinsicRows} from '../workspace/useIntrinsicRows'
import {SlidersHorizontal,Check} from 'lucide-react'
import {Button,Field,Scroll,Tools,Toggle} from '../workspace/Primitives'
import type {PanelProps} from '../panel'
import {catalog,type Block} from './model'

// A local selection of the template. Values and definitions still belong to the world.
export function BlockSet({p,blocks,render}:{p:PanelProps;blocks:Block[];render:(ids?:string[])=>ReactNode}){
 const {view:v,setView}=p
 const top=blocks.filter(b=>!b.parent)
 const chosen=Array.isArray(v.subset)?v.subset.filter(id=>top.some(b=>b.id===id)):undefined
 const items=chosen??top.map(b=>b.id)
 const root=useRef<HTMLDivElement>(null)
 useIntrinsicRows(root)
 useLayoutEffect(()=>{if(root.current)root.current.scrollTop=v.offset??0},[p.pid,v.config])
 return <div ref={root} className="block-set" onScroll={e=>{if(!v.config)setView({offset:e.currentTarget.scrollTop})}}>
   {v.config?<Scroll className="block-options">
    <Tools>
      <Field placeholder="Название панели" aria-label="Название панели" className="grow" maxLength={36} value={v.caption??''} onChange={e=>setView({caption:e.target.value})}/>
      <Button onClick={()=>setView({subset:undefined})}>Все</Button>
      <Button onClick={()=>setView({subset:[]})}>Снять</Button>
      <Button className="primary" onClick={()=>setView({config:false})}><Check/>Применить</Button>
    </Tools>
    <div className="choice-blocks">
     {top.map(b=><label key={b.id}><Toggle checked={items.includes(b.id)}
       onChange={e=>setView({subset:e.target.checked?[...items,b.id]:items.filter((k:string)=>k!==b.id)})}/>{b.label||b.field||catalog[b.type]}</label>)}
    </div>
   </Scroll>:<>
    <Button className="block-config" title="Состав панели" onClick={()=>setView({config:true})}><SlidersHorizontal/>{v.caption||'Состав панели'}</Button>
    {chosen&&!chosen.length?<div className="ui-empty"><Button onClick={()=>setView({config:true})}><SlidersHorizontal/>Выбрать блоки</Button></div>:render(chosen)}
   </>}
 </div>
}
