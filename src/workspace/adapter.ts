import {DockCore, single, validate, type Area, type Layout, type Side} from 'spatialdock/core'
import {DockRenderer, type Content} from 'spatialdock/renderer'
import {id} from '../domain/types'
import {studio as s} from '../studio'
import {available,type Registry,type Scope,type Seed} from './contract'

interface Options {
 registry:Registry
 scope:Scope
 space:string
 slot:string
 parents:string[]
 seed?:Seed
}
export interface Slot {node:HTMLElement;instanceId:string;areaId:string;pid:string;editor:string}
const pid=(areaId:string,type:string)=>areaId+'_'+type
const mounts=new Set<DockAdapter>()
const saveAll=()=>{for(const m of mounts)m.save()}
const prefix='gms.spatialdock.04.'
export const defaults={theme:'dark' as 'dark'|'light',algorithm:'proportional' as 'proportional'|'sequential',
 gutter:5,radius:5,collapse:true,hint:true,external:false}
function readPreferences(){
 try{
  const raw=JSON.parse(localStorage.getItem(prefix+'appearance')||'{}')
  if(Object.keys(defaults).every(k=>typeof raw[k]===typeof defaults[k as keyof typeof defaults])&&
     ['dark','light'].includes(raw.theme)&&['proportional','sequential'].includes(raw.algorithm))return raw as typeof defaults
 }catch{}
 return defaults
}
export let preferences=readPreferences()
const appearance=()=>({sizes:{gutter:preferences.gutter,radius:preferences.radius,notchDepth:28,strip:33},
 cornerStyle:preferences.external?'external' as const:'integrated' as const})
export function configure(patch:Partial<typeof defaults>){
 preferences={...preferences,...patch}
 for(const {renderer:r} of mounts){
  r.setTheme(preferences.theme)
  r.setAlgorithm(preferences.algorithm)
  r.setAppearance(appearance())
  r.setShowCollapse(preferences.collapse)
  r.setShowResizeHint(preferences.hint)
 }
 try{localStorage.setItem(prefix+'appearance',JSON.stringify(preferences))}catch(e){s.error(e)}
}

export const dragging=()=>[...mounts].some(m=>m.renderer.isDragging)
export function geometry(action:'undo'|'redo'){
 const active=[...mounts].find(m=>m.active&&m.renderer.root.isConnected)
 if(active&&!dragging())active.renderer.run({type:action})
 else if(!active)s.notify('Наведите указатель на нужное пространство')
}

// Seed with public Core commands. Former inactive tabs become selector pins.
function initial({seed}:Options,el:HTMLElement){
 let core:DockCore|undefined
 const width=Math.max(220,el.clientWidth||800),height=Math.max(110,el.clientHeight||480)
 seed?.({width,height},(type,ref,dir='within',w,h)=>{
  if(!core||!ref){
   const first=single(width,height,id())
   first.areas[0].content=type
   core=new DockCore(first)
   return first.areas[0].id
  }
  if(dir!=='within'){
   const side:Side=dir==='below'?'bottom':dir==='above'?'top':dir
   const r=core.layout.areas.find(a=>a.id===ref)!.rect
   const at=w?(side==='left'?r.left+w:r.right-w):h?(side==='top'?r.top+h:r.bottom-h):undefined
   const cmd={type:'split' as const,id:ref,side,newId:id(),content:type}
   if(core.execute({...cmd,at}).ok||core.execute(cmd).ok)return cmd.newId
  }
  const current=core.layout.areas.find(a=>a.id===ref)!.content
  for(const content of [current,type])if(content)core.execute({type:'pin',id:ref,content,pinned:true})
  return ref
 })
 return core?.layout??single(width,height,id())
}

function restore(raw:string,allowed:Set<string>){
 const layout:Layout=JSON.parse(raw)
 validate(layout)
 const seen=new Set<string>()
 function visit(tree:Layout){
  for(const a of tree.areas){
   if(seen.size>=512||seen.has(a.id)||!/^[-a-zA-Z0-9_]{1,64}$/.test(a.id)||
     (a.content!==null&&!allowed.has(a.content))||a.pins.some(t=>!allowed.has(t)))throw Error('Неизвестная панель')
   seen.add(a.id)
   if(a.child)visit(a.child)
  }
 }
 visit(layout)
 return layout
}

function ownsPlane(layout:Layout,id:string):boolean{
 return layout.areas.some(a=>!!a.child&&(a.id===id||ownsPlane(a.child,id)))
}

export class DockAdapter {
 readonly generation=s.generation
 readonly slots=new Map<HTMLElement,Slot>()
 readonly items
 readonly key:string
 readonly allowed
 renderer!:DockRenderer
 active:string|null=null
 private off?:()=>void
 private pending=0
 private saved=''
 private lastArea?:string
 private copy?:Area
 constructor(readonly options:Options,readonly refresh:()=>void){
  this.items=available(options.registry,options.scope,2+options.parents.length)
  this.allowed=new Set(this.items.map(d=>d.id))
  this.key=prefix+JSON.stringify([s.info!.id,options.space,options.parents.at(-1),options.slot])
 }
 private current(){return this.generation===s.generation&&s.project.workspace.space===this.options.space}
 save=()=>{
  if(!this.current())return
  const data=this.renderer.core.serialize()
  if(data===this.saved)return
  try{localStorage.setItem(this.key,data);this.saved=data}catch(e){s.error(e)}
 }
 private schedule=()=>{
  if(!this.pending)this.pending=requestAnimationFrame(()=>{this.pending=0;this.save()})
 }
 start(el:HTMLElement){
  let core:DockCore|undefined
  try{
   const raw=localStorage.getItem(this.key)
   if(raw){core=new DockCore(restore(raw,this.allowed));this.saved=raw}
  }catch{
   s.notify('Раскладка недоступна. Восстановлен исходный вид пространства.')
  }
  core??=new DockCore(initial(this.options,el))
  const contents:Content[]=this.items.map(({id:editor,name,category,state})=>({
   id:editor,name,category,
   icon:doc=>{
    const icon=doc.getElementById('gms-symbol-'+editor)!.cloneNode(true) as Element
    icon.removeAttribute('id')
    return icon
   },
   create:({doc,areaId,instanceId})=>{
    const node=doc.createElement('div')
    node.className='sd-slot'
    const key=pid(areaId,editor)
    const from=this.copy?.content===editor?s.project.workspace.views[pid(this.copy.id,editor)]:undefined
    const view=s.project.workspace.views[key]??from
    if(view||editor==='clock')s.view(key,state.restore({...state.initial(),...structuredClone(view)}))
    this.slots.set(node,{node,areaId,instanceId,pid:key,editor})
    this.refresh()
    return node
   },
   dispose:node=>{this.slots.delete(node);if(mounts.has(this))this.refresh()}
  }))
  const onActive=(event:Event)=>{
    const root=event.target as Element
    // Native children bubble here. Embedded workspaces stop at their own host.
    event.stopPropagation()
    this.active=(event as CustomEvent).detail.id
    if(this.active&&root.parentElement===el)this.lastArea=this.active
  }
  el.addEventListener('sd:active',onActive)
  this.renderer=new DockRenderer(el,core,{
    contents,theme:preferences.theme,algorithm:preferences.algorithm,appearance:appearance(),
    showCollapse:preferences.collapse,showResizeHint:preferences.hint,resizeModifier:'Shift',
    palette:{search:true,layout:'columns',width:this.options.scope==='desk'?780:460},
    openWindow:false,
    canCommand:(action,areaId)=>{
      if(['detach','copy','newWindow','attach'].includes(action))return false
      // 26.4 disables the native parent selector but leaves its old pins actionable.
      if(areaId&&(action==='replaceContentReference'||action==='pin'))return !ownsPlane(core.layout,areaId)
      return true
    },
    onMode:mode=>{
      if(mode&&ownsPlane(core.layout,mode.id))s.notify('Чтобы изменить вложенную раскладку, выйдите из увеличения контейнера.')
    },
    onSplit:source=>{
      this.copy=source
      queueMicrotask(()=>{this.copy=undefined})
      return source.content
    },
    onError:reason=>console.warn('SpatialDock',reason)
  })
  const unsubscribe=core.subscribe(this.schedule)
  this.off=()=>{unsubscribe();el.removeEventListener('sd:active',onActive)}
  mounts.add(this)
  if(!this.options.parents.length){
   s.openPanel=this.open;s.saveLayout=saveAll;s.resetLayout=this.reset
  }
  this.save()
 }
 stop(){
  this.save()
  mounts.delete(this)
  this.off?.()
  cancelAnimationFrame(this.pending)
  this.pending=0
  if(s.openPanel===this.open){s.openPanel=undefined;s.saveLayout=undefined;s.resetLayout=undefined}
  this.renderer.destroy()
 }
 reset=()=>{
  const result=this.renderer.core.load(JSON.stringify(initial(this.options,this.renderer.root)))
  if(!result.ok)s.notify(result.reason)
  else this.save()
 }
 nest=(areaId:string)=>{
  const root=this.renderer.core.layout
  const child=single(640,380,id())
  child.areas[0].content='blank'
  function insert(a:Area):boolean{
   if(a.id===areaId){a.child=child;return true}
   return !!a.child?.areas.some(insert)
  }
  const owner=root.areas.find(insert)
  if(owner)this.renderer.run({type:'nest',id:owner.id,layout:owner.child!})
 }
 open=(type:string,target?:string,fresh=false)=>{
  if(!this.allowed.has(type)||!this.current())return
  const r=this.renderer
  if(r.core.mode)r.run({type:'exit'})
  const areas=r.core.layout.areas
  const fits=(a:Area)=>{
   const v=s.project.workspace.views[pid(a.id,type)]
   return !a.child&&(!target||!v?.pinned||v.target===target)
  }
  const found=!fresh&&(areas.find(a=>fits(a)&&a.content===type)??areas.find(a=>fits(a)&&a.pins.includes(type)))
  let frame:string
  if(found){
   if(found.collapsed)r.run({type:'restore',id:found.id})
   if(found.content!==type&&!r.run({type:'replaceContentReference',id:found.id,content:type}).ok)return
   frame=found.id
  }else{
   const blank=areas.find(a=>!a.child&&!a.collapsed&&(!a.content||a.content==='blank'))
   if(blank){
    frame=blank.id
    if(!r.run({type:'replaceContentReference',id:frame,content:type}).ok)return
   }else{
    const weight=({rect:t}:Area)=>(t.right-t.left)*(t.bottom-t.top)
    const sorted=areas.filter(a=>!a.collapsed).sort((a,b)=>weight(b)-weight(a))
    const current=sorted.find(a=>a.id===this.lastArea)
    if(current&&fresh)sorted.unshift(...sorted.splice(sorted.indexOf(current),1))
    frame=id()
    for(const a of sorted){
     const {left,right,top,bottom}=a.rect
     const sides:Side[]=right-left>bottom-top||type==='show'?['right','bottom']:['bottom','right']
     for(const side of sides){
      const cmd={type:'split' as const,id:a.id,side,newId:frame,content:type}
      // Explicit app requests specify the editor. onSplit applies only to UI gestures.
      if(r.core.preview(cmd).ok&&r.core.execute(cmd).ok){
       if(target)s.view(pid(frame,type),{target})
       return
      }
     }
    }
    return s.notify('Нет места для нового дока. Разверните область или выберите редактор в палитре.')
   }
  }
  if(target)s.view(pid(frame,type),{target})
 }
}
