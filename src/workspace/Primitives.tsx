import {type ReactNode,type ComponentProps,type CSSProperties, useEffect, useRef,useState} from 'react'
import type {SizePolicy} from './contract'
export const Button=({children,...props}:ComponentProps<'button'>)=><button type="button" {...props}>{children}</button>
export const IconButton=({title,...rest}:ComponentProps<'button'>&{title:string})=><Button title={title} aria-label={title} {...rest} className={'ui-icon '+(rest.className??'')}/>
export const Field=(props:ComponentProps<'input'>)=><input {...props}/>
export const Amount=(props:ComponentProps<'input'>)=><Field {...props} type="number"/>
export const Toggle=(props:ComponentProps<'input'>)=><Field {...props} type="checkbox"/>
export const Choice=(props:ComponentProps<'select'>)=><select {...props}/>
export const Rule=()=><div role="separator" className="ui-rule"/>
export const Gauge=(props:ComponentProps<'progress'>)=><progress {...props}/>
export const Value=(props:ComponentProps<'output'>)=><output {...props}/>
export const List=(props:ComponentProps<'div'>)=><div role="list" className="ui-list" {...props}/>
export const Group=(props:ComponentProps<'section'>)=><section className="ui-group" {...props}/>
export const Tile=(props:ComponentProps<'article'>)=><article className="ui-tile" {...props}/>
export const Tools=({children}:{children:ReactNode})=><div className="ui-tools">{children}</div>
export const EmptyState=({children}:{children:ReactNode})=><div className="ui-empty">{children}</div>
export const Scroll=(props:ComponentProps<'div'>)=><div {...props} className={'ui-scroll '+(props.className??'')}/>
export function sizeVars(p:SizePolicy):CSSProperties{
 return {'--want-w':p.prefer[0]+'px','--want-h':p.prefer[1]+'px','--floor-w':p.min[0]+'px','--floor-h':p.min[1]+'px',
   '--ceiling-w':p.max?p.max[0]+'px':'100%','--ceiling-h':p.max?p.max[1]+'px':'100%'} as CSSProperties
}
// Only state changes at meaningful breakpoints trigger a React render.
export function useDensity(){
 const ref=useRef<HTMLDivElement>(null)
 const [mode,set]=useState('full')
 useEffect(()=>{
   const observer=new ResizeObserver(([entry])=>{
    // Compact mode changes padding, so measuring contentRect can oscillate on the boundary.
    const {inlineSize:w,blockSize:h}=entry.borderBoxSize[0]
    set(h<185?'short':w<270?'narrow':w<480?'compact':'full')
   })
   if(ref.current)observer.observe(ref.current,{box:'border-box'})
   return ()=>observer.disconnect()
 },[])
 return {ref,mode}
}
