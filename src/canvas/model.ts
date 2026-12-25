// Only project data and invariants. No scene nodes, DOM handles, paths or cameras.
import { z } from 'zod'
import type { Entity, World } from '../domain/types'

const ref = z.string().regex(/^[a-zA-Z0-9_-]{1,90}$/).refine(s => !(s in Object.prototype) && s!=='prototype')
const flag = z.boolean()
const coord = z.number().min(-50000).max(50000)
const length = z.number().min(1).max(16000)
const color = z.string().regex(/^#[\da-fA-F]{6}$/)
const access = {visible: flag, locked: flag}
const portal = z.strictObject({
  id: ref, name: z.string().min(1).max(200), x: coord, y: coord, to: ref, tx: coord, ty: coord,
  open: flag, discovered: flag, visible: flag
})
const zone = z.strictObject({
  type: z.literal('zone'), width: length, height: length, cell: z.number().min(8).max(1024),
  grid: z.enum(['square','pointy','flat']), portals: z.array(portal).max(1000)
})
const ring = z.array(z.tuple([coord,coord])).min(4).max(60000).refine(
  r => r.length > 3 && r[0][0] === r.at(-1)![0] && r[0][1] === r.at(-1)![1], 'Незамкнутый контур'
)
const layer = z.strictObject({
  kind: z.enum(['background','grid','tokens','points','portals','fog']), ...access
})
const map = z.strictObject({
  type: z.literal('map'), zone: ref, background: ref.optional(), x: coord, y: coord,
  scale: z.number().min(0.01).max(100), fit: z.enum(['cover','contain','stretch']),
  layers: z.array(layer).length(6).refine(ls => new Set(ls.map(l=>l.kind)).size===6),
  ink:z.array(z.strictObject({points:z.array(z.tuple([coord,coord])).min(2).max(10000),visible:flag})).max(1000).optional(),
  fog: z.array(z.array(ring).min(1).max(10000)).max(10000)
})
const style = z.strictObject({
  paper: color, ink: color, accent: color, font: z.enum(['serif','sans-serif','monospace'])
})
const cardLayer = z.strictObject({
  id: ref, kind: z.enum(['title','text','image','block']), ...access,
  x: coord, y: coord, width: length, height: length, rotation: z.number().min(-3600).max(3600),
  binding:z.literal('name').optional(), text: z.string().max(16000), fontSize: z.number().min(6).max(512),
  color: color.optional(), asset: ref.optional(), align: z.enum(['left','center','right'])
})
const card = z.strictObject({
  type: z.literal('card'), width: z.int().min(100).max(3200), height: z.int().min(100).max(3200),
  layers: z.array(cardLayer).max(256), style, template: ref.optional(), recipient: ref.optional(),
  link: ref.optional()
})
export const canvasSchema = z.discriminatedUnion('type',[zone,map,card])
export type CanvasData = z.infer<typeof canvasSchema>
export type ZoneData = z.infer<typeof zone>
export type MapData = z.infer<typeof map>
export type CardData = z.infer<typeof card>
export type Portal = z.infer<typeof portal>
export type Layer = z.infer<typeof layer>
export type CardLayer = z.infer<typeof cardLayer>

export function makeZone(width=1200,height=800,cell=64):ZoneData {
  return {type:'zone',width,height,cell,grid:'square',portals:[]}
}
export function makeMap(zone:string,background?:string):MapData {
  const order: Layer['kind'][]=['background','grid','points','portals','tokens','fog']
  return {type:'map',zone,...(background?{background}:{}),fit:'contain',x:0,y:0,scale:1,
    layers:order.map(kind=>({kind,locked:false,visible:true})),fog:[]}
}
export const themes: Record<string,CardData['style']> = {
  'Пергамент':{paper:'#f3e6c8',ink:'#382c20',accent:'#9d4631',font:'serif'},
  'Север':{paper:'#193034',ink:'#ede9d7',accent:'#eac483',font:'serif'},
  'Архив':{paper:'#f0f2f3',ink:'#182630',accent:'#425db2',font:'sans-serif'},
  'Шифр':{paper:'#172431',ink:'#d2e4e7',accent:'#66d8bb',font:'monospace'}
}
export function newLayer(kind:CardLayer['kind'],values:Partial<CardLayer>={}):CardLayer {
  return {id:crypto.randomUUID(),kind,x:60,y:80,width:600,height:160,rotation:0,text:'Текст',
    fontSize:30,align:'left',visible:true,locked:false,...values}
}
export function makeCard(title='Заголовок',body='Текст карточки',image?:string):CardData {
  return {type:'card',width:720,height:960,style:{...themes['Пергамент']},layers:[
    newLayer('title',{text:title,y:65,height:125,fontSize:46,align:'center'}),
    ...(image?[newLayer('image',{asset:image,y:197,height:315,text:''})]:[]),
    newLayer('text',{text:body,y:image?542:225,height:image?350:660})
  ]}
}
export function zoneOf(w:World,id:string) {
  const e=w.nodes[id]
  return e?.kind==='zone' ? (e.canvas?.type==='zone'?e.canvas:makeZone()) : undefined
}
export function canPass(w:World,from:string,to:string,via:string):boolean {
  if(w.nodes[from]?.archived || w.nodes[to]?.archived || !zoneOf(w,to)) return false
  return !!zoneOf(w,from)?.portals.some(p=>p.id===via && p.to===to && p.open===true)
}
export function fits(w:World,zone:string,x:number,y:number,size:number):boolean {
  const z=zoneOf(w,zone)
  if (!z || !(size > 0)) return false
  const r=size*z.cell/2
  return Math.min(x,y,z.width-x,z.height-y)>=r-1e-6
}
export function cardStyle(w:World,c:CardData) {
  const t=c.template && w.nodes[c.template]?.canvas
  return t && t.type==='card'?t.style:c.style
}
export function shared(e?:Entity) {return !!e && e.visible===true && !e.archived}
export function publishable(w:World,e:Entity) {
  if(!shared(e)) return false
  return e.canvas?.type==='card' ? !e.canvas.recipient :
    e.canvas?.type==='map' && shared(w.nodes[e.canvas.zone])
}
// Called after schema validation and at the end of an atomic command.
export function validateCanvas(w:World) {
  function need(id:string,kind?:string) {
    if(!w.nodes[id] || (kind && w.nodes[id].kind!==kind)) throw Error('Потеряна ссылка на объект карты или карточки')
  }
  const doors=new Set<string>()
  for(const e of Object.values(w.nodes)) {
    const a=e.address
    if(a && 'zone' in a && !fits(w,a.zone,a.x,a.y,e.size)) throw Error('Объект «'+e.name+'» выходит за границы зоны')
    const c=e.canvas
    if(!c) continue
    if(c.type!==e.kind) throw Error('Неверный тип данных редактора')
    if(c.type==='zone') {
      for(const p of c.portals) {
        if(doors.has(p.id)) throw Error('Повтор идентификатора прохода')
        doors.add(p.id)
        need(p.to,'zone')
        const dst=zoneOf(w,p.to)!
        if(Math.min(p.x,p.y,c.width-p.x,c.height-p.y,p.tx,p.ty,dst.width-p.tx,dst.height-p.ty)<0)
          throw Error('Проход находится вне зоны')
      }
    } else if(c.type==='map') {
      need(c.zone,'zone')
      if(c.background) need(c.background,'asset')
    } else {
      if(c.link) need(c.link)
      if(c.recipient) need(c.recipient,'person')
      if(c.template) {
        need(c.template,'card')
        if(c.template===e.id || w.nodes[c.template].canvas?.type!=='card') throw Error('Недопустимый шаблон')
      }
      if(new Set(c.layers.map(l=>l.id)).size!==c.layers.length) throw Error('Повтор слоя карточки')
      for(const layer of c.layers) if(layer.asset) need(layer.asset,'asset')
    }
  }
}
