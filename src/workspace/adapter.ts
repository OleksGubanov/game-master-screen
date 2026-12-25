import type {DockviewApi,IDockviewPanel} from 'dockview-react'
import {id} from '../domain/types'
import type {View} from '../panel'
import {studio as s} from '../studio'
import {available,type Add,type Registry,type Scope,type Seed,type PickRequest,type Anchor,type Place} from './contract'
import {restore,copyViews,type StoredLayout} from './layout'

interface Options {
 registry:Registry
 scope:Scope
 space:string
 slot:string
 parents:string[]
 seed?:Seed
}
const mounts=new Set<DockAdapter>()
const saveAll=()=>{for(const m of mounts)m.save()}
export const anchor=(el:Element):Anchor=>el.getBoundingClientRect()

export class DockAdapter{
 api!:DockviewApi
 readonly generation=s.generation
 readonly options:Options
 readonly items
 readonly allowed
 folded=new Set<string>()
 private dispose?:()=>void
 private active=false
 private pending=0
 refresh=()=>{}
 picker:(request:PickRequest)=>void=()=>{}
 constructor(opts:Options){
  this.options=opts
  this.items=available(opts.registry,opts.scope,2+opts.parents.length)
  this.allowed=new Set(this.items.map(d=>d.id))
 }
 get owner(){return this.options.parents.at(-1)}
 get value(){
  const {space,slot}=this.options,w=s.project.workspace
  return this.owner?w.views[this.owner]?.docks?.[slot]:w.layouts[space]
 }
 private write(data:StoredLayout){
  const {space,slot}=this.options,w=s.project.workspace
  if(this.owner)s.view(this.owner,{docks:{...w.views[this.owner]?.docks,[slot]:data}})
  else s.workspace({layouts:{...w.layouts,[space]:data}})
 }
 private current(){
  return this.active&&this.generation===s.generation&&s.project.workspace.space===this.options.space
 }
 save=()=>{
  if(!this.current()||!this.api.width||!this.api.height)return
  const data:StoredLayout={...this.api.toJSON(),version:3,folded:[...this.folded]}
  if(JSON.stringify(data)!==JSON.stringify(this.value))this.write(data)
 }
 private schedule=()=>{
  if(!this.current()||this.pending)return
  this.pending=requestAnimationFrame(()=>{
    this.pending=0
    if(this.current()){this.save();this.refresh()}
  })
 }
 start(api:DockviewApi){
  this.stop()
  this.api=api
  const {registry,parents,seed}=this.options
  let loaded=false
  try{
   const data=restore(this.value,this.allowed,parents)
   if(data){
    for(const panel of Object.values(data.panels)){
      const entry=registry.get(panel.params!.editor)!
      panel.title=entry.name
      const key=panel.params!.instance
      this.initialize(key,entry.id,s.project.workspace.views[key]??{})
    }
    api.fromJSON(data)
    this.folded=new Set(data.folded)
    loaded=true
   }
  }catch(error){
   api.clear()
   s.notify('Недоступная раскладка. Восстановлены начальные панели. '+String(error))
  }
  if(!loaded){
    if(seed)seed(api,this.add)
    else this.add('blank')
  }
  for(const group of api.groups){
   if(this.folded.has(group.id)&&group.api.isVisible)group.api.setVisible(false)
  }
  this.active=true
  mounts.add(this)
  if(!this.owner){
    s.openPanel=this.open
    s.saveLayout=saveAll
    s.resetLayout=this.reset
  }
  const changed=api.onDidLayoutChange(this.schedule)
  const maximized=api.onDidMaximizedGroupChange(this.schedule)
  const removed=api.onDidRemoveGroup(g=>{this.folded.delete(g.id);this.schedule()})
  this.dispose=()=>{changed.dispose();maximized.dispose();removed.dispose()}
  this.schedule()
  this.refresh()
 }
 stop(){
  if(!this.active)return
  this.active=false
  this.dispose?.();cancelAnimationFrame(this.pending);this.pending=0
  mounts.delete(this)
  if(s.openPanel===this.open){s.openPanel=undefined;s.saveLayout=undefined;s.resetLayout=undefined}
 }
 reset=()=>{
  this.folded.clear()
  this.api.clear()
  if(this.options.seed)this.options.seed(this.api,this.add)
  else this.add('blank')
  this.save();this.refresh()
 }
 private initialize(pid:string,type:string,state:View){
  const spec=this.options.registry.get(type)!
  const view=spec.state.restore({...spec.state.initial(),...state})
  if(Object.keys(view).length)s.view(pid,view)
 }
 add:Add=(type,ref,dir='within',w,h,inactive=false,initial={})=>{
   return this.place(type,id(),ref,dir,w,h,inactive,initial)
 }
 private place(type:string,instance:string,ref?:string,dir:Parameters<Add>[2]='within',w?:number,h?:number,inactive=false,initial?:View){
   if(!this.allowed.has(type))throw Error('Недопустимый тип панели')
   if(this.api.panels.length>=128){s.notify('В одной области допустимо до 128 вкладок');return ''}
   const {name,size}=this.options.registry.get(type)!
   if(!ref&&this.folded.size&&this.folded.size===this.api.groups.length)this.unfold([...this.folded].at(-1)!)
   if(initial)this.initialize(instance,type,initial)
   if(this.api.hasMaximizedGroup()&&dir!=='within')this.api.exitMaximizedGroup()
   const proportional=size.mode==='proportional'||size.mode==='stretch'
   const frame=id()
   const result=this.api.addPanel({id:frame,component:'panel',params:{editor:type,instance},title:name,inactive,
     minimumWidth:size.min[0],minimumHeight:size.min[1],
     initialWidth:w??(!proportional&&['left','right'].includes(dir)?size.prefer[0]:undefined),
     initialHeight:h??(!proportional&&['above','below'].includes(dir)?size.prefer[1]:undefined),
     ...(ref?{position:{referencePanel:ref,direction:dir}}:{})})
   this.schedule()
   return result.id
 }
 replace=(frame:string,type:string,initial:View={})=>{
  const panel=this.api.getPanel(frame)
  if(!panel||!this.allowed.has(type))return
  const entry=this.options.registry.get(type)!,instance=id()
  this.initialize(instance,type,initial)
  panel.api.updateParameters({editor:type,instance})
  panel.api.setTitle(entry.name)
  panel.api.setConstraints({minimumWidth:entry.size.min[0],minimumHeight:entry.size.min[1]})
  panel.api.setActive()
  this.schedule()
 }
 duplicate=(frame:string,dir:'right'|'below'|'within')=>{
   const params=this.api.getPanel(frame)?.params
   if(!params)return
   try{
    saveAll()
    const w=s.project.workspace
    const {instance,copied}=copyViews(params.instance,w.views,(kind,v)=>this.options.registry.get(kind)!.state.save(v),params.editor)
    s.workspace({views:{...w.views,...copied}})
    this.place(params.editor,instance,frame,dir)
   }catch(e){s.error(e)}
 }
 open=(type:string,target?:string,fresh=false)=>{
   if(!this.allowed.has(type))return
   const found=!fresh&&this.api.panels.find(p=>{
    const view=s.project.workspace.views[p.params?.instance]
    return p.params?.editor===type&&(!target||!view?.pinned||view.target===target)
   })
   if(found){
    this.reveal(found)
    if(target)s.view(found.params!.instance,{target})
    found.api.setActive()
    return
   }
   const active=this.api.activePanel
   if(active&&this.folded.has(active.group.id))this.reveal(active)
   if(active?.params?.editor==='blank'&&!fresh)return this.replace(active.id,type,target?{target}:{})
   const source=active&&this.options.registry.get(active.params?.editor)
   const dest=this.options.registry.get(type)!
   const work=!fresh&&source?.commands.includes('keep-open')?this.api.panels.find(p=>this.options.registry.get(p.params?.editor)?.commands.includes('document')):active
   const side=!fresh&&(dest.commands.includes('side')||!!active&&!work)
   this.add(type,work?.id??active?.id,side?'right':'within',side?320:undefined,undefined,false,target?{target}:{})
 }
 pick=(frame:string|undefined,mode:Place,rect:Anchor)=>{
  this.picker({rect,label:mode==='replace'?'Выберите содержимое':'Добавить редактор',choose:key=>{
    if(!this.current())return
    if(frame&&mode==='replace')this.replace(frame,key)
    else this.add(key,frame,mode==='replace'?'within':mode)
  }})
 }
 private reveal(panel:IDockviewPanel){
   if(this.api.hasMaximizedGroup()&&!panel.api.isMaximized())this.api.exitMaximizedGroup()
   if(this.folded.has(panel.group.id))this.unfold(panel.group.id)
 }
 fold=(frame:string)=>{
   const panel=this.api.getPanel(frame)
   if(!panel)return
   if(this.api.hasMaximizedGroup())this.api.exitMaximizedGroup()
   const g=panel.group
   if(this.folded.has(g.id))return
   this.folded.add(g.id)
   g.api.setVisible(false)
   const other=this.api.groups.find(x=>!this.folded.has(x.id))
   other?.activePanel?.api.setActive()
   this.refresh();this.schedule()
 }
 unfold=(group:string)=>{
   if(this.api.hasMaximizedGroup())this.api.exitMaximizedGroup()
   const g=this.api.getGroup(group)
   this.folded.delete(group)
   if(g){g.api.setVisible(true);g.activePanel?.api.setActive()}
   this.refresh();this.schedule()
 }
 zoom=(frame:string)=>{
   const panel=this.api.getPanel(frame)
   if(!panel)return
   if(this.api.hasMaximizedGroup())this.api.exitMaximizedGroup()
   else {panel.api.setActive();this.api.maximizeGroup(panel)}
   this.refresh()
 }
 close=(frame:string)=>{
   const panel=this.api.getPanel(frame)
   if(!panel)return
   if(this.api.hasMaximizedGroup())this.api.exitMaximizedGroup()
   panel.api.close()
   if(!this.api.panels.length)this.add('blank')
   this.schedule()
 }
}
