import {WindowHost} from '../workspace/Host'
import {registry,topLevel} from '../workspace/registry'
import {Picker} from '../workspace/Picker'
import {studio as s} from '../studio'
import '../workspace/workspace.css'
export {spaces} from '../workspace/presets'
export const editors=Object.fromEntries(topLevel.map(e=>[e.id,[e.name,e.icon,e.component] as const]))
export const names=topLevel.map(e=>e.id)
export function Workbench({space}:{space:string}){
 return <WindowHost registry={registry} space={space}/>
}
export function NewEditor(){
 const rect=document.querySelector('[title="Добавить редактор"]')?.getBoundingClientRect()??new DOMRect(240,50)
 return <Picker request={{rect,label:'Открыть новый экземпляр',choose:key=>s.openPanel?.(key,undefined,true)}} items={topLevel} dismiss={()=>s.modal('')}/>
}
