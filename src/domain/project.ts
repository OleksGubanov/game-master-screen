import {blockSchema,validateBlocks,defaultDeck} from '../composition/model'
import {z} from 'zod'
import {produce} from 'immer'
import {canvasSchema,validateCanvas,canPass,makeZone,makeCard} from '../canvas/model'
import {type Command,type World,type Entity,type Kind,kinds,id} from './types'
import type {FileInfo} from '../host'
import type {View} from '../panel'
z.config({jitless:true})

export const modes={plan:'Подготовка',play:'Игра',rewrite:'Переписать историю'}
export type Mode=keyof typeof modes
const mode=z.enum(['plan','play','rewrite'])
const safe=(s:string)=>!(s in Object.prototype)&&s!=='prototype'
const key=z.string().regex(/^[a-zA-Z0-9_-]{1,90}$/).refine(safe)
const pointer=key.or(z.literal(''))
const name=z.string().min(1).max(500).refine(s=>!!s.trim())
const field=name.refine(safe)
const scalar=z.union([z.number(),z.string(),z.boolean()])
const address=z.union([z.strictObject({zone:key,x:z.number(),y:z.number()}),z.strictObject({owner:key,slot:name.optional()}),z.null()])
const file=z.strictObject({key:z.string().regex(/^[0-9a-f]{64}$/),name,mime:name,size:z.int().positive()})
const node=z.strictObject({
 id:key,kind:z.enum(Object.keys(kinds) as [Kind,...Kind[]]),name,role:z.string(),category:z.string().max(120).optional(),tags:z.array(z.string()),description:z.string(),fields:z.record(field,scalar),visible:z.boolean(),address,
 hp:z.number(),maxHp:z.number().positive(),size:z.number().min(.1).max(100),image:key.optional(),crop:z.strictObject({x:z.number().min(0).max(1),y:z.number().min(0).max(1),scale:z.number().min(.01).max(100)}).optional(),rotation:z.number().optional(),team:key.optional(),party:key.optional(),archived:z.boolean().optional(),file:file.optional(),doc:z.record(z.string(),z.any()).optional(),canvas:canvasSchema.optional()
})
const edge=z.strictObject({id:key,from:key,to:key,label:name,directed:z.boolean()})
const folder=z.strictObject({id:key,name,parent:pointer})
const link=z.strictObject({id:key,parent:pointer,target:key})
const sheet=z.strictObject({id:key,name,keys:z.array(field),surface:z.enum(['sheet','deck']).optional(),blocks:z.array(blockSchema).max(512).optional()})
const schemaKind=z.enum(['string','number','boolean'])
const world=z.strictObject({nodes:z.record(key,node),edges:z.array(edge),folders:z.array(folder),links:z.array(link),sheets:z.array(sheet),schemas:z.record(field,schemaKind)})
const optionalKeys=['image','team','party','crop','file','doc','rotation','canvas','archived'] as const
const command:z.ZodType<Command>=z.lazy(()=>z.discriminatedUnion('type',[
 z.strictObject({type:z.literal('create'),node}),
 z.strictObject({type:z.literal('patch'),id:key,patch:node.omit({id:true,kind:true,address:true}).partial(),clear:z.array(z.enum(optionalKeys)).optional()}),
 z.strictObject({type:z.literal('move'),ids:z.array(key).min(1),to:address,via:key.optional()}),
 z.strictObject({type:z.literal('value'),id:key,field,value:scalar.nullable()}),
 z.strictObject({type:z.literal('hp'),id:key,delta:z.number()}),
 z.strictObject({type:z.literal('edge'),edge}),z.strictObject({type:z.literal('unlink'),id:key}),
 z.strictObject({type:z.literal('folder'),folder}),z.strictObject({type:z.literal('file'),link}),
 z.strictObject({type:z.literal('unfile'),id:key}),z.strictObject({type:z.literal('unfolder'),id:key}),
 z.strictObject({type:z.literal('schema'),key:field,kind:schemaKind}),z.strictObject({type:z.literal('sheet'),sheet}),
 z.strictObject({type:z.literal('batch'),commands:z.array(command).min(1)})
]))
const op=z.strictObject({id:key,prev:pointer,at:z.int(),mode,label:name,session:z.int().optional(),command,source:key.optional()})
const branch=z.strictObject({id:key,name,tip:pointer})
const shot=z.strictObject({id:key,head:key,at:z.int(),name,mode,branch:key})
const session=z.strictObject({n:z.int().positive(),at:z.int(),status:z.enum(['open','closed','cancelled']),end:z.int().optional(),branch:key})
const opaque=z.record(z.string().refine(safe),z.any())
const project=z.strictObject({
 format:z.literal(1),base:world,world,ops:z.array(op),head:pointer,branches:z.array(branch).min(1),active:key,mode,
 shots:z.array(shot),sessions:z.array(session),drafts:opaque,
 workspace:z.strictObject({space:name,layouts:opaque,views:z.record(key,opaque),selected:pointer,stars:z.array(key),scale:z.number().min(.7).max(1.6)})
})
export type Op=z.infer<typeof op>
export type Project=Omit<z.infer<typeof project>,'world'|'base'|'workspace'>&{
 world:World;base:World;workspace:Omit<z.infer<typeof project>['workspace'],'views'>&{views:Record<string,View>}
}
export function entity(kind:Kind,name:string,props:Partial<Entity>={}):Entity{
 const init=kind==='zone'?{canvas:makeZone()}:kind==='card'?{canvas:makeCard(name)}:kind==='note'?{doc:{type:'doc',content:[{type:'paragraph'}]}}:{}
 return {id:id(),kind,name,role:'',tags:[],description:'',fields:{},visible:false,address:null,hp:10,maxHp:10,size:1,...init,...props}
}
export function newProject(w?:World):Project{
 const base=w??{nodes:{},edges:[],folders:[],links:[],schemas:{},sheets:[{id:'general',name:'Общий лист',keys:[]},defaultDeck()]}
 const active=id()
 return {format:1,base,world:base,head:'',ops:[],shots:[],sessions:[],active,branches:[{id:active,name:'Основная',tip:''}],mode:'plan',drafts:{},workspace:{space:'prepare',layouts:{},views:{},selected:'',stars:[],scale:1}}
}
function check(ok:unknown,msg='Повреждён проект или нарушена связь'):asserts ok{if(!ok)throw Error(msg)}
function unique(arr:{id:string}[]){check(new Set(arr.map(x=>x.id)).size===arr.length,'Повтор идентификатора')}
function walk(x:any,level=0){
 if(x==null||typeof x!=='object')return
 check(level<65,'Превышена допустимая вложенность')
 for(const k of Object.keys(x)){check(safe(k),'Зарезервированный ключ');walk(x[k],level+1)}
}
function validateDoc(d:any,w:World){
 check(d&&typeof d.type==='string'&&['doc','paragraph','heading','text','image','entityRef','privateBlock','bulletList','orderedList','listItem','codeBlock','blockquote','horizontalRule','hardBreak'].includes(d.type),'Неизвестный блок Полотна')
 check(!d.marks||Array.isArray(d.marks))
 check(!d.content||Array.isArray(d.content))
 if(d.attrs){
  check(typeof d.attrs==='object'&&!Array.isArray(d.attrs)&&!d.attrs.src&&!d.attrs.href)
  for(const k of ['slot','label'])if(d.attrs[k]!=null)check(typeof d.attrs[k]==='string')
  if(d.attrs.expanded!=null)check(typeof d.attrs.expanded==='boolean')
 }
 if(d.type==='text')check(typeof d.text==='string'&&d.text.length)
 if(d.type==='entityRef')check(w.nodes[d.attrs?.target],'Потеряна ссылка в тексте')
 if(d.type==='image')check(w.nodes[d.attrs?.assetId]?.kind==='asset','Потеряно изображение в тексте')
 if(d.marks)for(const m of d.marks)check(['bold','italic','strike','underline','highlight','code'].includes(m.type),'Неподдерживаемый стиль')
 if(d.content)for(const child of d.content)validateDoc(child,w)
}
export function integrity(w:World){
 const slots=new Set<string>()
 const folders=new Map(w.folders.map(f=>[f.id,f]))
 unique([...Object.values(w.nodes),...w.edges,...w.links,...w.folders,...w.sheets])
 for(const f of w.folders){
  const seen=new Set<string>()
  for(let a=f.parent;a;a=folders.get(a)!.parent){check(folders.has(a)&&!seen.has(a),'Цикл или потеря папки');seen.add(a)}
 }
 for(const l of w.links)check(w.nodes[l.target]&&(!l.parent||folders.has(l.parent)))
 for(const e of w.edges)check(w.nodes[e.from]&&w.nodes[e.to]&&e.from!==e.to,'Укажите две разные цели связи')
 for(const [k,n] of Object.entries(w.nodes)){
  check(k===n.id)
  if(n.image)check(w.nodes[n.image]?.file?.mime.startsWith('image/'),'Нет изображения')
  if(n.file)check(n.kind==='asset')
  if(n.team)check(w.nodes[n.team]?.kind==='group','Нет такого отряда')
  if(n.party)check(w.nodes[n.party]?.kind==='party','Нет такой партии')
  if(n.doc){check(n.doc.type==='doc');validateDoc(n.doc,w)}
  for(const [key,v] of Object.entries(n.fields))check(!w.schemas[key]||typeof v===w.schemas[key],'Неверный тип свойства')
  if(n.address){
   check(['item','person','point','clue','other'].includes(n.kind),'Этот объект нельзя разместить')
   if('owner' in n.address&&n.address.slot){
    const a=n.address.owner+':'+n.address.slot
    check(!slots.has(a),'Слот занят');slots.add(a)
   }
   const seen=new Set<string>([k])
   for(let addr:Entity['address']=n.address;addr&&'owner'in addr;){
    const owner:Entity=w.nodes[addr.owner]
    check(owner&&!seen.has(owner.id)&&['item','person','other'].includes(owner.kind),'Циклическая вложенность или неверный контейнер')
    seen.add(owner.id);addr=owner.address
   }
  }
 }
 for(const t of w.sheets)validateBlocks(t,w)
 validateCanvas(w)
}
function upsert<T extends {id:string}>(arr:T[],entry:T){
 const i=arr.findIndex(x=>x.id===entry.id)
 if(i<0)arr.push(entry);else arr[i]=entry
}
function apply(w:World,c:Command){
 const target=(k:string)=>{const e=w.nodes[k];check(e,'Объект больше не существует');return e}
 switch(c.type){
  case 'create':check(!w.nodes[c.node.id],'Объект уже есть');w.nodes[c.node.id]=structuredClone(c.node);break
  case 'patch':{
   const obj=target(c.id);Object.assign(obj,c.patch);for(const key of c.clear??[])delete obj[key];break
  }
  case 'value':{
   const n=target(c.id)
   check(!n.archived&&w.schemas[c.field],'Поле или объект недоступны')
   if(c.value===null)delete n.fields[c.field]
   else n.fields[c.field]=c.value
   break
  }
  case 'hp':{const n=target(c.id);check(n.kind==='person'&&!n.archived);n.hp+=c.delta;check(Number.isFinite(n.hp));break}
  case 'move':{
   check(new Set(c.ids).size===c.ids.length)
   for(const idx of c.ids){
    const n=target(idx);check(!n.archived,'Объект в архиве')
    if(c.to&&'zone'in c.to){
     check(!target(c.to.zone).archived)
     if(c.via)check(n.address&&'zone'in n.address&&canPass(w,n.address.zone,c.to.zone,c.via),'Проход закрыт или недоступен')
    }else if(c.to)check(!target(c.to.owner).archived)
    n.address=c.to
   }break
  }
  case 'edge':check(!w.edges.some(e=>e.id===c.edge.id));w.edges.push(c.edge);break
  case 'unlink':check(w.edges.some(e=>e.id===c.id));w.edges=w.edges.filter(e=>e.id!==c.id);break
  case 'file':upsert(w.links,c.link);break
  case 'unfile':w.links=w.links.filter(e=>e.id!==c.id);break
  case 'folder':upsert(w.folders,c.folder);break
  case 'unfolder':{
   const f=w.folders.find(e=>e.id===c.id);check(f)
   for(const v of [...w.folders,...w.links])if(v.parent===f.id)v.parent=f.parent
   w.folders=w.folders.filter(e=>e.id!==f.id);break
  }
  case 'sheet':upsert(w.sheets,c.sheet);break
  case 'schema':check(!w.schemas[c.key]||w.schemas[c.key]===c.kind,'Тип поля уже задан');w.schemas[c.key]=c.kind;break
  case 'batch':for(const step of c.commands)apply(w,step)
 }
}
function execute(w:World,c:Command):World{
 const next=produce(w,d=>apply(d,c))
 integrity(next)
 return next
}
function normalize(c:Command):Command{
 if(c.type==='batch')return {...c,commands:c.commands.map(normalize)}
 if(c.type!=='patch')return c
 const clear=optionalKeys.filter(k=>Object.hasOwn(c.patch,k)&&c.patch[k]===undefined)
 return clear.length?{...c,clear}:c
}
const descriptions:Record<Command['type'],string>={create:'Создание',patch:'Свойства',move:'Перемещение',hp:'Здоровье',edge:'Связь',unlink:'Убрать связь',folder:'Папка',file:'Вхождение',unfile:'Убрать вхождение',unfolder:'Убрать папку',sheet:'Композиция',value:'Значение поля',schema:'Поле',batch:'Группа действий'}
export function commit(p:Project,input:Command,label?:string,source?:string):Project{
 const c=command.parse(JSON.parse(JSON.stringify(normalize(input))))
 const world=execute(p.world,c)
 if(p.world===world)return p
 const branch=p.branches.find(b=>b.id===p.active)!
 const fork=branch.tip!==p.head
 const active=fork?id():p.active
 const op:Op={id:id(),prev:p.head,at:Date.now(),mode:p.mode,session:p.sessions.find(s=>s.status==='open')?.n,label:label?.trim().slice(0,500)||descriptions[c.type],command:c,source}
 const prev=p.ops.at(-1)
 // Consecutive edits on one document between boundaries form one history group.
 const merge=!fork&&!source&&prev&&prev.id===p.head&&prev.mode===p.mode&&prev.session===op.session&&prev.at+900>op.at&&
 c.type==='patch'&&c.patch.doc&&prev.command.type==='patch'&&prev.command.id===c.id&&prev.command.patch.doc&&
 Object.keys(prev.command.patch).length===1&&Object.keys(c.patch).length===1&&!p.shots.some(s=>s.head===p.head)
 if(merge)op.prev=prev.prev
 const branches=fork?[...p.branches,{id:active,name:'Линия '+(p.branches.length+1),tip:op.id}]:p.branches.map(b=>b.id===active?{...b,tip:op.id}:b)
 return {...p,active,branches,world,ops:[...(merge?p.ops.slice(0,-1):p.ops),op],head:op.id}
}
export function snapshot(p:Project,name:string):Project{
 if(!p.head||p.shots.some(s=>s.head===p.head))return p
 return {...p,shots:[...p.shots,{id:id(),head:p.head,name,branch:p.active,mode:p.mode,at:Date.now()}]}
}
export function changeMode(p:Project,mode:Mode){
 if(p.mode===mode)return p
 return {...snapshot(p,modes[p.mode]),mode}
}
export function meeting(p:Project,status:'open'|'closed'|'cancelled'){
 const running=p.sessions.find(s=>s.status==='open')
 if(status==='open'){
  check(!running,'Встреча уже идёт')
  return {...changeMode(p,'play'),sessions:[...p.sessions,{n:p.sessions.length+1,status,at:Date.now(),branch:p.active}]}
 }
 check(running,'Нет текущей встречи')
 return {...changeMode(p,'plan'),sessions:p.sessions.map(s=>s.n===running.n?{...s,status,end:Date.now()}:s)}
}
export function lineage(p:Project,head:string):Op[]{
 const map=new Map(p.ops.map(x=>[x.id,x])),steps:Op[]=[]
 while(head){const x=map.get(head);check(x);steps.push(x);head=x.prev}
 return steps.reverse()
}
export function checkout(p:Project,head:string,active=p.active):Project{
 const b=p.branches.find(x=>x.id===active);check(b)
 check(!head||lineage(p,b.tip).some(x=>x.id===head),'Событие вне выбранной линии')
 const world=lineage(p,head).reduce((w,x)=>execute(w,x.command),p.base)
 return {...p,active,head,world}
}
export function undo(p:Project){
 const op=p.ops.find(x=>x.id===p.head);check(op,'Нечего отменять')
 return checkout(p,op.prev)
}
export function redo(p:Project){
 const b=p.branches.find(x=>x.id===p.active)!
 const next=lineage(p,b.tip).find(x=>x.prev===p.head);check(next,'Нечего повторять')
 return checkout(p,next.id)
}
function same(a:any,b:any):boolean{
 if(a===b)return true
 if(!(a&&b&&typeof a==='object'&&typeof b==='object')||Array.isArray(a)!==Array.isArray(b))return false
 const keys=Object.keys(a).filter(k=>a[k]!==undefined)
 return keys.length===Object.keys(b).filter(k=>b[k]!==undefined).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
}
const filter=z.object({query:z.string().optional(),tags:z.array(z.string()).optional(),category:z.string().optional()})
const viewShape=z.object({
    target:z.string().optional(),pinned:z.boolean().optional(),sheet:z.string().optional(),
    roles:z.record(field,z.string()).optional(),
    filters:filter.optional(),recent:z.array(key).optional(),
    shelves:z.array(z.object({id:key,name,filters:filter,compact:z.boolean(),sort:z.string()})).optional(),
    playlists:z.array(z.object({id:key,name,items:z.array(key)})).optional(),
    selection:z.array(key).optional()
})
// Reserved project record, independent of both Dockview and SpatialDock IDs.
// Only one authoritative set can be recovered without guessing panel identities.
export const savedLists='gms_saved_lists_v1'
export function withSavedLists(views:Record<string,View>){
 const saved={...views[savedLists]}
 for(const key of ['playlists','shelves']){
  if(Object.hasOwn(saved,key))continue
  const sources=Object.values(views).map(v=>v[key]).filter(v=>Array.isArray(v)&&v.length)
  if(sources.length===1)saved[key]=structuredClone(sources[0])
 }
 return Object.keys(saved).length?{...views,[savedLists]:saved}:views
}

export function validateProject(data:unknown):Project{
 walk(data)
 const p=project.parse(data) as Project
 for(const view of Object.values(p.workspace.views))viewShape.parse(view)
 integrity(p.base)
 unique([...p.ops,...p.branches,...p.shots])
 check(p.sessions.filter(s=>s.status==='open').length<=1)
 const known=(id:string)=>p.branches.some(b=>b.id===id)
 p.sessions.forEach((s,i)=>check(s.n===i+1&&known(s.branch)))
 const states=new Map<string,World>([['',p.base]])
 for(const op of p.ops){
  const prev=states.get(op.prev);check(prev,'Неизвестный предок операции')
  check((!op.source||states.has(op.source))&&(op.session===undefined||p.sessions[op.session-1]))
  states.set(op.id,execute(prev,op.command))
 }
 const reached=new Set([''])
 for(const b of p.branches){
  const path=new Set(lineage(p,b.tip).map(x=>x.id));path.add('')
  for(const k of path)reached.add(k)
  for(const s of p.shots)if(s.branch===b.id)check(path.has(s.head))
  if(b.id===p.active)check(path.has(p.head))
 }
 check(known(p.active)&&p.shots.every(s=>known(s.branch))&&states.size===reached.size)
 check(same(states.get(p.head),p.world),'Итог мира расходится с журналом')
 return p
}
export function filesOf(p:Project):FileInfo[]{
 const items=new Map<string,FileInfo>()
 function take(n:Partial<Entity>){if(n.file){const old=items.get(n.file.key);check(!old||(old.size===n.file.size&&old.mime===n.file.mime),'Конфликт файла');items.set(n.file.key,n.file)}}
 function collect(c:Command){if(c.type==='create')take(c.node);if(c.type==='patch')take(c.patch);if(c.type==='batch')c.commands.forEach(collect)}
 Object.values(p.base.nodes).forEach(take);Object.values(p.world.nodes).forEach(take)
 p.ops.forEach(op=>collect(op.command));return [...items.values()]
}
