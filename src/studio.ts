import {useSyncExternalStore} from 'react'
import {commit,entity,newProject,validateProject,savedLists,withSavedLists, type Project} from './domain/project'
import {type Command,type Entity,type Kind,type World} from './domain/types'
import {publishable,shared} from './canvas/model'
import type {DisplayInfo,Loaded,Output,ProjectInfo} from './host'
import type {Editor,PanelProps,View} from './panel'
import {demo} from './demo'

export type Overlay='files'|'create'|'commands'|'editors'|'settings'|''
type Frame={png:string;source:string;caption:string}
const defaultOutput:Output={state:'offline',seq:0}
export const reason=(e:any)=>String(e?.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'').slice(0,300)
const host=window.host

class Studio {
 project=newProject()
 info?:ProjectInfo
 projects:ProjectInfo[]=[]
 overlay:Overlay=''
 busy=''
 toast=''
 problem=''
 status='Сохранено'
 displays:DisplayInfo[]=[]
 output:Output=defaultOutput
 prepared?:Frame
 reserve:Frame[]=[]
 history:Frame[]=[]
 private pending?:{seq:number;frame:Frame}
 private remember(){
  if(this.output.state==='confirmed'&&this.pending?.seq===this.output.seq){
   const frame=this.pending.frame
   this.history=[frame,...this.history.filter(x=>x.png!==frame.png)].slice(0,6)
   this.pending=undefined
  }
 }
 monitor=''
 fullscreen=true
 epoch=0
 generation=0
 openPanel?:(e:Editor,target?:string,duplicate?:boolean)=>void
 saveLayout?:()=>void
 resetLayout?:()=>void
 private listeners=new Set<()=>void>()
 private version=0
 private dirty=false
 private flushing?:Promise<void>
 private timer=0
 private toastTimer=0
 subscribe=(f:()=>void)=>{this.listeners.add(f);return ()=>{this.listeners.delete(f)}}
 snapshot=()=>this.version
 emit=()=>{this.version++;for(const f of this.listeners)f()}
 notify=(t:string)=>{this.toast=t;clearTimeout(this.toastTimer);this.emit();this.toastTimer=window.setTimeout(()=>{this.toast='';this.emit()},4700)}
 modal=(o:Overlay)=>{this.overlay=o;this.emit()}
 error=(e:unknown)=>this.notify(reason(e))
 async startup(){
  host.onOutput(state=>{this.output=state;this.remember();this.emit()})
  host.onClose(async()=>{
   if(this.busy)return this.notify('Дождитесь окончания операции и закройте окно ещё раз')
   ;(document.activeElement as HTMLElement)?.blur?.()
   this.hide()
   this.saveLayout?.()
   this.busy='Завершение работы';this.emit()
   try{await this.flush();host.allowClose()}catch{this.busy='';this.emit()}
  })
  await this.task('Открытие хранилища',async()=>{
   this.projects=await host.list()
   const last=this.projects.find(p=>p.id===localStorage.getItem('last'))
   if(last)this.attach(await host.load(last.id))
  })
 }
 async task(title:string,body:()=>Promise<any>){
  if(this.busy)return
  this.busy=title;this.emit()
  try{await body()}catch(e){this.error(e)}finally{this.busy='';this.emit()}
 }
 private attach(loaded:Loaded){
  const data=validateProject(loaded.data)
  this.retire()
  // Keep the imported archive intact. Derived lists persist on the next normal save.
  data.workspace.views=withSavedLists(data.workspace.views)
  this.info=loaded.info;this.project=data;this.generation++;this.epoch++
  this.projects=[loaded.info,...this.projects.filter(x=>x.id!==loaded.info.id)]
  this.dirty=false;this.overlay='';this.problem='';this.status='Сохранено'
  localStorage.setItem('last',loaded.info.id);this.emit()
 }
 navigate=(job:()=>Promise<Loaded|null>)=>this.task('Открытие мира',async()=>{
  this.saveLayout?.();await this.flush()
  const data=await job()
  if(data){await this.flush();this.attach(data)}
 })
 createProject=(name:string,training=false)=>this.navigate(async()=>{
  const data=await host.create(name.trim(),newProject())
  if(training){
   const project=await demo((n,b)=>host.put(data.info.id,n,b))
   data.info.revision=await host.save(data.info.id,data.info.revision,project)
   data.data=project
  }
  return data
 })
 archive=(backup:boolean)=>this.task(backup?'Резервное копирование':'Экспорт',async()=>{
  this.saveLayout?.();await this.flush()
  if(backup)this.notify('Копия создана · '+await host.backup(this.info!.id))
  else if(await host.exportProject(this.info!.id))this.notify('Проект экспортирован')
 })
 private update(p:Project){
  if(p===this.project||!this.info)return
  this.project=p;this.dirty=true
  this.status=this.problem?'Ошибка записи':'Изменения'
  if(!this.timer)this.timer=window.setTimeout(()=>{this.timer=0;this.flush().catch(()=>{})},440)
  this.emit()
 }
 private async drain(){
  while(this.dirty&&this.info){
   this.dirty=false
   const {id,revision}=this.info
   this.status='Сохранение…';this.emit()
   try{
    const next=await host.save(id,revision,JSON.parse(JSON.stringify(this.project)))
    this.info={...this.info,revision:next};this.problem=''
   }catch(err){
    this.status='Ошибка записи';this.dirty=true;this.problem=reason(err)
    this.notify('Не сохранено · '+this.problem);throw err
   }
  }
  this.status='Сохранено';this.emit()
 }
 async flush(){
  if(this.flushing)await this.flushing
  if(!this.dirty)return
  if(!this.flushing)this.flushing=this.drain().finally(()=>{this.flushing=undefined})
  await this.flushing
  if(this.dirty)await this.flush()
 }
 save=()=>{this.saveLayout?.();this.flush().then(()=>this.notify('Сохранено на диске')).catch(()=>{})}
 change=(fn:(p:Project)=>Project,jump=false)=>{
  try{
   const before=this.project,p=fn(before)
   if(jump){this.epoch++;this.retire()}
   else if(before.world!==p.world&&this.affectsFrame(before.world,p.world)){this.retire()}
   this.update(p);return true
  }catch(err){this.error(err);return false}
 }
 // A stale frame is retired before rendering another revision, including paused views.
 private affectsFrame(a:World,b:World){
  if(!this.history.length&&!this.reserve.length&&!this.prepared&&!['confirmed','loading'].includes(this.output.state))return false
  return Object.values(b.nodes).some(n=>{
   const old=a.nodes[n.id]
   if(n===old)return false
   if(!old)return n.visible||!!n.canvas
   return old.visible!==n.visible||old.archived!==n.archived||old.image!==n.image||old.file!==n.file||old.canvas!==n.canvas||
    (n.visible&&(old.name!==n.name||old.size!==n.size||old.crop!==n.crop||old.rotation!==n.rotation||old.address!==n.address))
  })
 }
 dispatch=(cmd:Command,label?:string)=>this.change(p=>commit(p,cmd,label))
 patch:PanelProps['patch']=(id,patch,label)=>this.dispatch({type:'patch',id,patch},label)
 create:PanelProps['create']=(kind:Kind,name,props={})=>{
  const node=entity(kind,name.trim(),props)
  if(!this.dispatch({type:'create',node},'Создано · '+name))return ''
  this.select(node.id);return node.id
 }
 workspace=(diff:Partial<Project['workspace']>)=>this.update({...this.project,workspace:{...this.project.workspace,...diff}})
 select=(selected:string)=>{if(selected!==this.project.workspace.selected)this.workspace({selected})}
 star=(target:string)=>{
  const {stars}=this.project.workspace
  this.workspace({stars:stars.includes(target)?stars.filter(s=>s!==target):[...stars,target]})
 }
 view=(pid:string,diff:View)=>{
  const views=this.project.workspace.views,old=views[pid]||{}
  if(!Object.keys(diff).some(k=>JSON.stringify(diff[k])!==JSON.stringify(old[k])))return
  this.workspace({views:{...views,[pid]:{...old,...diff}}})
 }
 draft=(key:string,value:any)=>{
  const drafts={...this.project.drafts}
  if(value===null)delete drafts[key];else drafts[key]=value
  this.update({...this.project,drafts})
 }
 media=(asset?:string)=>{
  const f=asset&&this.project.world.nodes[asset]?.file
  return f&&this.info?host.media(this.info.id,f.key):''
 }
 private async put(f:File,project:string){
  if(f.size>64*1024*1024)throw Error('Файл больше 64 МиБ')
  return host.put(project,f.name,new Uint8Array(await f.arrayBuffer()))
 }
 files=async(files:File[])=>{
  const gen=this.generation,project=this.info!.id,items:Entity[]=[]
  for(const f of files){
   const name=f.name.replace(/\.[^.]+$/,'')||f.name
   if(/\.(md|txt)$/i.test(f.name)){
    if(f.size>2e6)throw Error('Текст больше 2 МБ')
    const content=(await f.text()).split(/\r?\n/).map(line=>{
     const h=line.match(/^(#{1,3})\s+(.*)$/)
     return {type:h?'heading':'paragraph',...(h?{attrs:{level:h[1].length}}:{}),content:line?[{type:'text',text:h?h[2]||' ':line}]:[]}
    })
    items.push(entity('note',name,{doc:{type:'doc',content}}))
   }else items.push(entity('asset',name,{file:await this.put(f,project)}))
  }
  if(gen!==this.generation||!items.length)return []
  if(!this.dispatch({type:'batch',commands:items.map(node=>({type:'create',node}))},'Импорт · '+items.length))return []
  this.select(items[0].id);return items.map(n=>n.id)
 }
 replace=async(id:string,f:File)=>{
  const gen=this.generation,n=this.project.world.nodes[id],file=await this.put(f,this.info!.id)
  if(gen!==this.generation||this.project.world.nodes[id]!==n)throw Error('Ресурс уже изменён')
  if(file.mime.split('/')[0]!==n.file?.mime.split('/')[0])throw Error('Выберите файл того же типа')
  this.patch(id,{file,visible:false},'Замена файла · '+n.name)
 }
 open=(e:Editor,target?:string)=>this.openPanel?.(e,target)
 savePNG=(png:string,name:string,copy=false)=>{host.savePNG(png,name,copy).then(ok=>{if(ok)this.notify(copy?'PNG в буфере обмена':'PNG сохранён')}).catch(this.error)}
 private retire(){
  this.reserve=[];this.history=[];this.hide()
 }
 queue=()=>{
  if(!this.prepared)return
  if(this.reserve.length>=8)return this.notify('В запасе уже восемь кадров')
  this.reserve=[...this.reserve,this.prepared];this.emit()
 }
 recall=(frame:Frame)=>{
  if(!this.reserve.includes(frame)&&!this.history.includes(frame))return
  this.prepared=frame;this.emit()
 }
 pair=async(frame:Frame)=>{
  const f=this.prepared,w=this.project.world
  if(!f||!this.reserve.includes(frame))return
  try{
   const images=await Promise.all([f,frame].map(async x=>{const i=new Image();i.src=x.png;await i.decode();return i}))
   if(this.prepared!==f||this.project.world!==w||!this.reserve.includes(frame))return
   const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1080
   const ctx=canvas.getContext('2d',{alpha:false})!
   images.forEach((img,i)=>{
    const k=Math.min(960/img.width,1080/img.height)
    ctx.drawImage(img,i*960+(960-img.width*k)/2,(1080-img.height*k)/2,img.width*k,img.height*k)
   })
   this.prepared={png:canvas.toDataURL(),source:f.source,caption:(f.caption+' · '+frame.caption).slice(0,160)}
   this.emit()
  }catch(e){this.error(e)}
 }
 hide=()=>{
  this.pending=undefined
  this.prepared=undefined
  this.output={state:this.output.state==='offline'?'offline':'loading',seq:this.output.seq}
  host.hide().catch(this.error);this.emit()
 }
 prepare=(png:string,source:string,w=this.project.world)=>{
  const n=w.nodes[source]
  if(w!==this.project.world||!n||!shared(n)||(!['person','asset'].includes(n.kind)&&!publishable(w,n)))return this.notify('Кадр не разрешён или устарел')
  this.prepared={png,source,caption:n.name}
  this.open('show');this.emit()
 }
 image=async(n:Entity)=>{
  const w=this.project.world,pic=n.kind==='asset'?n:w.nodes[n.image||'']
  if(!['asset','person'].includes(n.kind)||Object.values(w.nodes).some(m=>m.canvas?.type==='map'&&m.canvas.background===pic?.id))return this.notify('Исходник карты нельзя вывести напрямую. Подготовьте кадр в редакторе карты.')
  if(!shared(n)||!shared(pic)||!pic.file?.mime.startsWith('image/'))return this.notify('Нужно разрешить объект и изображение')
  try{
   const img=new Image();img.src=this.media(pic.id);await img.decode()
   const canvas=document.createElement('canvas'),k=Math.min(1,2400/Math.max(img.width,img.height))
   canvas.width=Math.max(1,Math.round(img.width*k));canvas.height=Math.max(1,Math.round(img.height*k))
   const ctx=canvas.getContext('2d',{alpha:false})!;ctx.drawImage(img,0,0,canvas.width,canvas.height)
   this.prepare(canvas.toDataURL(),n.id,w)
  }catch(e){this.error(e)}
 }
 refreshDisplays=async()=>{
  try{this.displays=await host.displays();if(!this.displays.some(d=>d.id===this.monitor))this.monitor=(this.displays.find(d=>!d.primary)||this.displays[0])?.id||'';this.emit()}catch(e){this.error(e)}
 }
 show=async()=>{
  const f=this.prepared
  if(!f||this.output.state==='offline')return this.notify('Сначала подготовьте кадр и подключите экран')
  if(this.output.state==='loading')return
  try{
   const seq=await host.show(f.png)
   if(this.prepared===f){this.pending={seq,frame:f};this.remember();this.emit()}
  }catch(e){this.error(e)}
 }
 panel(pid:string,editor?:string):PanelProps{
  const {world,drafts,workspace}=this.project
  const field=editor==='audio'?'playlists':editor==='library'?'shelves':undefined
  const local=workspace.views[pid]??{}
  const lists=workspace.views[savedLists]
  // Leave an explicitly bound legacy panel alone when its source was ambiguous.
  const shared=field&&(!Object.hasOwn(local,field)||Object.hasOwn(lists??{},field))
  const view=shared&&field?{...local,[field]:lists?.[field]??[]}:local
  const setView=(patch:View)=>{
   if(!field||!shared||!Object.hasOwn(patch,field))return this.view(pid,patch)
   const {[field]:items,...rest}=patch
   const views=this.project.workspace.views
   this.workspace({views:{...views,[pid]:{...views[pid],...rest},[savedLists]:{...views[savedLists],[field]:items}}})
  }
  return {pid,projectId:this.info!.id,world,drafts,selected:workspace.selected,view,setView,select:this.select,dispatch:this.dispatch,patch:this.patch,create:this.create,notify:this.notify,draft:this.draft,files:this.files,replace:this.replace,media:this.media,preview:(png,source)=>this.prepare(png,source,world),savePNG:this.savePNG,open:this.open}
 }
}
export const studio=new Studio()
export function useStudio(){useSyncExternalStore(studio.subscribe,studio.snapshot);return studio}
