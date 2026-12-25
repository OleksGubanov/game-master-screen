import {defineHex, Orientation, pointToCube} from 'honeycomb-grid'
import {difference,intersection,union,type MultiPolygon,type Polygon,type Pair} from 'polygon-clipping'
import type {ZoneData} from './model'
export type XY={x:number,y:number}
export type Camera=XY & {zoom:number}
export const clamp=(x:number,low:number,high:number)=>Math.max(low,Math.min(high,x))
export const distance=(a:XY,b:XY)=>Math.hypot(a.x-b.x,a.y-b.y)
export const worldPoint=(p:XY,c:Camera)=>({x:(p.x-c.x)/c.zoom,y:(p.y-c.y)/c.zoom})
export function zoomAt(c:Camera,p:XY,factor:number):Camera {
  const zoom=clamp(c.zoom*factor,0.01,8)
  const w=worldPoint(p,c)
  return {x:p.x-w.x*zoom,y:p.y-w.y*zoom,zoom}
}
export function hexGrid(z:Pick<ZoneData,'cell'|'grid'>) {
  return defineHex({dimensions:z.cell/Math.sqrt(3),origin:'topLeft',
    orientation:z.grid==='flat'?Orientation.FLAT:Orientation.POINTY})
}
// One coordinate path for the ghost, drop, click, keyboard and pointer drag.
export function position(z:ZoneData,p:XY,size:number,snap=true):XY {
  const r=z.cell*size/2
  if(r*2>Math.min(z.width,z.height)+1e-6) throw Error('Размер токена превышает размеры зоны')
  let {x,y}=p
  if(snap && z.grid==='square') {
    const offset=size%2===0?0:z.cell/2
    x=Math.round((p.x-offset)/z.cell)*z.cell+offset
    y=Math.round((p.y-offset)/z.cell)*z.cell+offset
  } else if(snap) {
    const Hex=hexGrid(z), h=new Hex(pointToCube(new Hex(),p))
    x=h.x; y=h.y
  }
  return {x:clamp(x,r,z.width-r),y:clamp(y,r,z.height-r)}
}
export function cropRect(w:number,h:number,crop?:{x:number,y:number,scale:number}) {
  const size=Math.min(w,h)/clamp(crop?.scale??1,1,20)
  return {size,x:clamp(w*(crop?.x??0.5)-size/2,0,w-size),y:clamp(h*(crop?.y??0.5)-size/2,0,h-size)}
}
export const boundary=(z:ZoneData):Polygon=>[[[0,0],[z.width,0],[z.width,z.height],[0,z.height],[0,0]]]
export function polygon(points:XY[]):Polygon {
  if(points.length<3) throw Error('Для контура нужны три точки')
  const ring=points.map(({x,y}):Pair=>[x,y])
  ring.push(ring[0])
  return [ring]
}
export function brush(points:XY[],radius:number):MultiPolygon {
  if(!points.length || !(radius>0)) throw Error('Пустой штрих')
  // Each segment is a capsule, so fast sweeps do not leave unpainted gaps.
  const capsules=points.map((b,i)=>{
    const a=i?points[i-1]:b
    const angle=Math.atan2(b.y-a.y,b.x-a.x)
    const outline:XY[]=[]
    for(const [side,center] of [b,a].entries()) for(let j=0;j<=8;j++) {
      const theta=angle+(side===0?-Math.PI/2:Math.PI/2)+j*Math.PI/8
      outline.push({x:center.x+radius*Math.cos(theta),y:center.y+radius*Math.sin(theta)})
    }
    return polygon(outline)
  })
  return union(capsules[0],...capsules.slice(1))
}
export function editMask(z:ZoneData,fog:MultiPolygon,shape:MultiPolygon,clear:boolean):MultiPolygon {
  if(!shape.length) return fog
  const next=clear?difference(fog,shape):union(fog,shape)
  return intersection(boundary(z),next)
}
// Conservative disk vs. multipolygon test, including contact with a hole boundary.
export function obscured(fog:MultiPolygon,p:XY,radius=0) {
  for(const region of fog) {
    let inside=false
    for(const ring of region) for(let i=1;i<ring.length;i++) {
      const [x,y]=ring[i-1], [x2,y2]=ring[i]
      const dx=x2-x,dy=y2-y
      const t=clamp(((p.x-x)*dx+(p.y-y)*dy)/(dx*dx+dy*dy||1),0,1)
      if(Math.hypot(p.x-x-t*dx,p.y-y-t*dy)<=radius+1e-6) return true
      if((y>p.y)!==(y2>p.y) && p.x < x+dx*(p.y-y)/dy) inside=!inside
    }
    if(inside) return true
  }
  return false
}
