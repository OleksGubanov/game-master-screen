import type {World,Entity} from '../domain/types'
import {cardStyle,publishable,shared,zoneOf,type CardData,type MapData,type ZoneData,type Layer} from './model'
import {obscured,type XY} from './geometry'

export type Marker=XY & {
  name:string,r:number,kind:'points'|'portals'|'tokens',private?:boolean,
  image?:string,crop?:Entity['crop'],rotation?:number,open?:boolean,
  // Only populated for the interactive master scene
  id?:string,hp?:number,maxHp?:number
}
export type MapScene = {
  grid:ZoneData['grid'], width:number,height:number,cell:number,
  background?:string, x:number, y:number, scale:number, fit:MapData['fit'],
  ink?:MapData['ink'],order:Layer['kind'][],markers:Marker[],fog:MapData['fog'],publicView:boolean
}
export function physical(e:Entity) {
  return !e.archived && ['person','item','point','clue','other'].includes(e.kind)
}
function imageAllowed(w:World,key:string|undefined,publicView:boolean) {
  const e=key && w.nodes[key]
  return e && e.kind==='asset' && !e.archived && (!publicView || shared(e))?key:undefined
}
// Never pass World, these render instructions or a Konva snapshot through IPC.
// Only the final flattened, opaque pixels may leave the master process.
export function mapScene(w:World,map:Entity,publicView:boolean):MapScene {
  const c=map.canvas
  if(c?.type!=='map' || (publicView&&!publishable(w,map))) throw Error('Сначала разрешите показ карты и зоны')
  const z=zoneOf(w,c.zone)
  if(!z) throw Error('Не найдена зона')
  const order=c.layers.filter(l=>l.visible&&(!publicView || l.kind!=='fog')).map(l=>l.kind)
  // Master layer opacity and stack position never change public access.
  if(publicView) order.push('fog')
  const markers:Marker[]=[]
  for(const e of Object.values(w.nodes)) {
    const a=e.address
    if(!a || !('zone' in a) || a.zone!==c.zone || !physical(e)) continue
    const r=z.cell*e.size/2, kind=e.kind==='point'?'points':'tokens'
    if(!order.includes(kind) || (publicView && (!shared(e)||obscured(c.fog,a,r)))) continue
    const image=imageAllowed(w,e.image,publicView)
    markers.push({kind,x:a.x,y:a.y,r,name:e.name,rotation:e.rotation,...(image?{image,crop:e.crop??w.nodes[image].crop}:{}),
      ...(publicView?{}:{private:!shared(e),id:e.id,...(e.kind==='person'?{hp:e.hp,maxHp:e.maxHp}:{})})})
  }
  if(order.includes('portals')) for(const p of z.portals) {
    const r=z.cell*.37
    if(publicView && (!p.discovered || !p.visible || obscured(c.fog,p,r))) continue
    markers.push({kind:'portals',x:p.x,y:p.y,r,name:p.name,open:p.open===true,
      ...(publicView?{}:{private:!p.discovered||!p.visible,id:p.id})})
  }
  return {grid:z.grid,cell:z.cell,width:z.width,height:z.height,
    background:order.includes('background')?imageAllowed(w,c.background,publicView):undefined,
    ink:c.ink?.filter(stroke=>!publicView||stroke.visible),fit:c.fit,x:c.x,y:c.y,scale:c.scale,order,markers,fog:c.fog,publicView}
}
export function cardScene(w:World,e:Entity,publicView:boolean):CardData {
  const c=e.canvas
  if(c?.type!=='card' || (publicView&&!publishable(w,e))) throw Error('Личную карточку нельзя показывать всем')
  const linked=w.nodes[c.link??'']
  const layers=c.layers.filter(l=>l.visible &&
    (!l.binding||linked&&(!publicView||shared(linked))) &&
    (l.kind!=='image'||imageAllowed(w,l.asset,publicView)&&(!publicView||!Object.values(w.nodes).some(m=>m.canvas?.type==='map'&&m.canvas.background===l.asset))))
  return {type:'card',width:c.width,height:c.height,style:cardStyle(w,c),layers:layers.map(l=>l.binding?{...l,text:linked.name}:l)}
}
