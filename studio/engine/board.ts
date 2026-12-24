import {active, allowed, makeView, type Book, type Point, type Layer, type Grid, type Labels} from '../data/model'
import {layerList, writable} from './layers'

export type BoardEdit =
 | {id:'map.savePoint'; point:Point; create:boolean}
 | {id:'map.removePoint'; key:string}
 | {id:'map.saveLayer'; layer:Layer; create:boolean}
 | {id:'map.removeLayer'; key:string}
 | {id:'map.grid'; enabled:boolean; mesh:Grid}
 | {id:'map.labels'; audience:'master'|'players'; flags:Labels}
 | {id:'map.follow'; value:boolean}
 | {id:'map.rename'; name:string}
 | {id:'map.newView'}
 | {id:'map.addTag'; name:string}
 | {id:'actor.conditions'; actor:string; text:string}
export const defaults={master:{name:true,hp:true,bar:true,states:true},players:{name:false,hp:false,bar:false,states:false}}
export function prepareBoard(b:Book,edit:boolean,cmd:BoardEdit):string|((draft:Book)=>void){
 const {v,s,r,party}=active(b)
 const stale='Проверьте объект, режим и текущую карту'
 const valid=({x,y}:{x:number;y:number})=>x>=0&&x<=1&&y>=0&&y<=1
 switch(cmd.id){
 case 'map.savePoint':{
  const p=cmd.point
  const old=v.points.find(x=>x.id===p.id)
  if (!!old===cmd.create||!valid(p)||!p.name.trim()|| (p.image && allowed(b.world,p.image)?.kind!=='image')||
    (p.to && !s.views.some(x=>x.id===p.to&&x!==v))||
    (p.actor && (!party.some(x=>x.id===p.actor)||v.points.some(x=>x!==old&&x.actor===p.actor))))return stale
  return book=>{
   const {v,r}=active(book)
   if(cmd.create)v.points.push({...p,visible:false})
   else {
    const current=v.points.find(x=>x.id===p.id)!
    const changed=current.image!==p.image||current.actor!==p.actor
    Object.assign(current,p,{visible:changed?false:current.visible})
    if(changed)for(const run of book.runs)delete run.visible[p.id]
    delete r.positions[p.id]
   }
  }
 }
 case 'map.removePoint':{
  if(!v.points.some(p=>p.id===cmd.key))return stale
  return book=>{
   const {s,v}=active(book)
   v.points=v.points.filter(x=>x.id!==cmd.key)
   for(const run of book.runs){
    delete run.positions[cmd.key]; delete run.visible[cmd.key];delete run.items[cmd.key]
   }
   for(const block of s.blocks)if(block.point===cmd.key)delete block.point
  }
 }
 case 'map.removeLayer':
 case 'map.saveLayer':{
  const key='key' in cmd?cmd.key:cmd.layer.id
  const layers=layerList(v,r)
  const old=layers.find(x=>x.id===key)
  const create='create'in cmd && cmd.create
  if(!!old===create || (old && !edit && v.layers?.includes(old)))return stale
  if(cmd.id==='map.removeLayer')return book=>{
   const list=writable(book,old!)
   list.splice(list.findIndex(x=>x.id===key),1)
   for(const run of book.runs)delete run.visible[key]
  }
  const l=cmd.layer
  if(!l.path.every(valid)||l.path.length>4096||l.path.length<(l.shape==='polygon'?3:2)||
    (l.shortcut&&layers.some(x=>x!==old&&x.shortcut===l.shortcut)))return stale
  return book=>{
   const {r,v}=active(book)
   if(old)Object.assign(writable(book,old).find(x=>x.id===key)!,l)
   else (edit?(v.layers??=[]):((r.layers??={})[v.id]??=[])).push(l)
  }
 }
 case 'map.grid':{
  const g=cmd.mesh
  if(!(g.size>=.5&&g.size<=100&&Math.abs(g.x)<=100&&Math.abs(g.y)<=100&&g.opacity>=0&&g.opacity<=1&&g.width>=.25&&g.width<=10&&/^#[a-f0-9]{6}$/i.test(g.color)))return 'Проверьте параметры сетки'
  return book=>{const {v}=active(book);v.grid=cmd.enabled;v.mesh=g}
 }
 case 'map.labels':return book=>{active(book).v.labels={...(v.labels??defaults),[cmd.audience]:cmd.flags}}
 case 'map.follow':return book=>{book.output.follow=cmd.value}
 case 'map.rename':return !edit?stale:book=>{active(book).v.name=cmd.name}
 case 'map.newView':return !edit?stale:book=>{const next=makeView('Новый вид');active(book).s.views.push(next);book.desk.view[s.id]=next.id}
 case 'map.addTag':return !cmd.name.trim()||b.world.tags.includes(cmd.name)?stale:book=>{book.world.tags.push(cmd.name)}
 case 'actor.conditions':return !b.world.actors.some(a=>a.id===cmd.actor)?stale:book=>{(active(book).r.conditions??={})[cmd.actor]=cmd.text}
 }
}
