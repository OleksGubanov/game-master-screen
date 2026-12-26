// Data-only reader for archived Consolidation workspaces. Never mount this tree.
type SerializedDockview={
 grid:{root:{type:string};orientation:string;width:number;height:number}
 panels:Record<string,{id:string;contentComponent:string;params?:{editor:string;instance:string};title?:string;tabComponent?:string}>
 popoutGroups?:unknown[];floatingGroups?:unknown[];edgeGroups?:unknown
}
import type {View} from '../panel'
import {id} from '../domain/types'

export type StoredLayout=SerializedDockview & {version?:number;folded?:string[]}
const validId=(s:unknown):s is string=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(s)&&!(s in Object.prototype)&&s!=='prototype'
const unique=(set:Set<string>,k:string)=>{if(!validId(k)||set.has(k))throw Error('Неверная ссылка рамки');set.add(k)}

// Never deserialize arbitrary component names, popouts or a recursive self-reference.
export function restore(raw:unknown,allowed:Set<string>,parents:string[]):StoredLayout|undefined{
  if(!raw||typeof raw!=='object'||!('grid' in raw))return
  const obj=structuredClone(raw) as StoredLayout
  if(obj.popoutGroups?.length||obj.floatingGroups?.length||obj.edgeGroups||obj.grid.root?.type!=='branch'||!obj.panels)throw Error('Неизвестный тип рамки')
  if(!['VERTICAL','HORIZONTAL'].includes(obj.grid.orientation)||![obj.grid.width,obj.grid.height].every(n=>Number.isFinite(n)&&n>0))throw Error('Неверная геометрия среды')
  const visited=new Set<string>(),groups=new Set<string>(),instances=new Set(parents)
  const frames=Object.entries(obj.panels)
  if(frames.length>128||parents.length>16)throw Error('Превышен предел рамок')
  for(const [key,entry] of frames){
    if(!validId(key)||entry.id!==key||entry.contentComponent!=='panel'||!entry.params||!allowed.has(entry.params.editor))throw Error('Редактор недоступен в этой области')
    const instance=entry.params?.instance??key
    unique(instances,instance)
    entry.params={editor:entry.params?.editor,instance}
    delete entry.tabComponent
    entry.title=undefined
  }
  function visit(node:any,level=0){
    if(!node||level>32||!Number.isFinite(node.size)||node.size<0)throw Error('Неверный размер области')
    if(node.type==='branch'&&Array.isArray(node.data))return node.data.forEach((c:any)=>visit(c,level+1))
    if(node.type!=='leaf'||!Array.isArray(node.data?.views)||!node.data.views.length)throw Error('Неверная группа')
    unique(groups,node.data.id)
    if(!node.data.views.includes(node.data.activeView))throw Error('Нет активной вкладки')
    for(const k of node.data.views){
      if(!Object.hasOwn(obj.panels,k))throw Error('Нет вкладки')
      unique(visited,k)
    }
  }
  visit(obj.grid.root)
  if(visited.size!==frames.length)throw Error('Потеряна группа')
  obj.folded=Array.isArray(obj.folded)?[...new Set(obj.folded.filter(k=>groups.has(k)))]:[]
  return obj
}

// Views are flat, including children. Clones must rekey the complete subtree.
export function copyViews(source:string,views:Record<string,View>,codec:(kind:string,v:View)=>View,kind:string){
  const copied:Record<string,View>={}
  const seen=new Set<string>()
  function clone(pid:string,editor:string,depth:number):string{
    if(depth>16||seen.size>500||seen.has(pid))throw Error('Повреждённое дерево экземпляров')
    seen.add(pid)
    const uid=id(),view=structuredClone(codec(editor,views[pid]??{}))
    copied[uid]=view
    for(const layout of Object.values(view.docks??{}) as StoredLayout[]){
      const panels:StoredLayout['panels']={},remap=new Map<string,string>()
      for(const item of Object.values(layout.panels)){
        const name=id(),params=item.params!
        remap.set(item.id,name)
        const instance=clone(params.instance,params.editor,depth+1)
        panels[name]={...item,id:name,params:{editor:params.editor,instance}}
      }
      function map(node:any){
        if(node.type==='branch')node.data.forEach(map)
        else{
          node.data.views=node.data.views.map((k:string)=>remap.get(k))
          node.data.activeView=remap.get(node.data.activeView)
        }
      }
      map(layout.grid.root)
      layout.panels=panels
    }
    return uid
  }
  const instance=clone(source,kind,0)
  return {instance,copied}
}
