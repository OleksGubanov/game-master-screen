import {cropRect,hexGrid} from './geometry'
import type {MapScene,Marker} from './projection'

type Ctx=CanvasRenderingContext2D
export type Pictures=Map<string,HTMLImageElement>

function grid(ctx:Ctx,s:MapScene,zoom:number) {
  const {cell,width,height}=s
  if(cell*zoom<3) return
  ctx.beginPath()
  ctx.lineWidth=Math.max(.7/zoom,cell/74)
  ctx.strokeStyle='rgba(226,235,244,.29)'
  if(s.grid==='square') {
    for(let x=cell;x<width;x+=cell){ctx.moveTo(x,0);ctx.lineTo(x,height)}
    for(let y=cell;y<height;y+=cell){ctx.moveTo(0,y);ctx.lineTo(width,y)}
  } else {
    const Hex=hexGrid(s)
    // Avoid drawing cells outside the visible viewport on large boards.
    const m=ctx.getTransform().inverse()
    const a=m.transformPoint({x:0,y:0}), b=m.transformPoint({x:ctx.canvas.width,y:ctx.canvas.height})
    const dx=s.grid==='flat'?cell*Math.sqrt(3)/2:cell,dy=s.grid==='flat'?cell:cell*Math.sqrt(3)/2
    const startX=Math.max(-2,Math.floor(a.x/dx)-2),startY=Math.max(-2,Math.floor(a.y/dy)-2)
    const endX=Math.min(width,b.x)/dx+2,endY=Math.min(height,b.y)/dy+2
    if((endX-startX)*(endY-startY)>200000) return
    for(let row=startY;row<endY;row++) for(let col=startX;col<endX;col++) {
      const [first,...points]=new Hex({col,row}).corners
      ctx.moveTo(first.x,first.y)
      for(const p of points) ctx.lineTo(p.x,p.y)
      ctx.closePath()
    }
  }
  ctx.stroke()
}
function photo(ctx:Ctx,s:MapScene,img:HTMLImageElement) {
  const a=s.width/img.width,b=s.height/img.height
  const k=(s.fit==='cover'?Math.max(a,b):Math.min(a,b))*s.scale
  const w=s.fit==='stretch'?s.width*s.scale:img.width*k
  const h=s.fit==='stretch'?s.height*s.scale:img.height*k
  ctx.drawImage(img,s.x+(s.width-w)/2,s.y+(s.height-h)/2,w,h)
}
function counter(ctx:Ctx,m:Marker,pictures:Pictures,zoom:number) {
  const {r,x,y}=m
  const isDoor=m.kind==='portals',isPoint=m.kind==='points'
  const accent=isDoor?(m.open?'#71dfae':'#ff9886'):isPoint?'#efc577':'#a5ded8'
  ctx.save()
  ctx.translate(x,y)
  if(m.private){ctx.globalAlpha=.68;ctx.setLineDash([r*.28,r*.15])}
  ctx.beginPath()
  ctx.arc(0,0,r*.94,0,Math.PI*2)
  ctx.fillStyle='#16232e'
  ctx.fill()
  const image=m.image && pictures.get(m.image)
  if(image) {
    ctx.save()
    ctx.clip()
    ctx.rotate((m.rotation??0)*Math.PI/180)
    const cut=cropRect(image.width,image.height,m.crop)
    ctx.drawImage(image,cut.x,cut.y,cut.size,cut.size,-r,-r,2*r,2*r)
    ctx.restore()
  } else {
    const text=isDoor?(m.open?'↗':'×'):isPoint?'◆':m.name.trim().slice(0,2).toUpperCase()
    ctx.fillStyle=accent
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='bold '+r*(isDoor?1.3:.8)+'px sans-serif'
    ctx.fillText(text,0,r*.05,r*1.6)
  }
  ctx.strokeStyle=accent
  ctx.lineWidth=r*.12
  ctx.stroke()
  if(m.hp!==undefined && m.maxHp) {
    ctx.setLineDash([])
    ctx.beginPath()
    ctx.arc(0,0,r*.8,-Math.PI/2,Math.PI*2*Math.max(0,Math.min(m.hp/m.maxHp,1))-Math.PI/2)
    ctx.strokeStyle=m.hp/m.maxHp<.4?'#ff8d81':'#7cea98'
    ctx.stroke()
  }
  if(r*zoom>=7) {
    const label=(m.private?'● ':'')+m.name+(isDoor?(m.open?' · открыт':' · закрыт'):m.hp!==undefined?'  '+m.hp+'/'+m.maxHp:'')
    const fs=Math.max(11/zoom,Math.min(20/zoom,r*.52))
    ctx.font='600 '+fs+'px sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    const width=Math.min(ctx.measureText(label).width,fs*16)+fs
    ctx.fillStyle='rgba(12,20,27,.92)'
    ctx.beginPath()
    ctx.roundRect(-width/2,r+fs*.18,width,fs*1.4,fs*.28)
    ctx.fill()
    ctx.fillStyle='#f2f5f8'
    ctx.fillText(label,0,r+fs*.9,width-fs)
  }
  ctx.restore()
}
function fog(ctx:Ctx,s:MapScene,zoom:number) {
  ctx.save()
  // Opaque and slightly expanded at the public edge, regardless of the GM's visibility toggle.
  ctx.fillStyle=s.publicView?'#0d131b':'rgba(7,11,22,.68)'
  ctx.strokeStyle=s.publicView?'#0d131b':'#98a6bb'
  ctx.lineJoin='round'
  ctx.lineWidth=(s.publicView?4:1)/zoom
  if(!s.publicView) ctx.setLineDash([5/zoom,4/zoom])
  for(const polygon of s.fog) {
    ctx.beginPath()
    for(const [p,...points] of polygon) {
      ctx.moveTo(...p)
      for(const point of points) ctx.lineTo(...point)
      ctx.closePath()
    }
    ctx.fill('evenodd')
    ctx.stroke()
  }
  ctx.restore()
}
export function paintMap(ctx:Ctx,s:MapScene,pictures:Pictures,zoom:number) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0,0,s.width,s.height)
  ctx.clip()
  ctx.fillStyle='#26383f'
  ctx.fillRect(0,0,s.width,s.height)
  // Overlay is always beneath the public fog, including a reordered grid.
  for(const kind of s.order) {
    if(kind==='fog'||(!s.order.includes('fog')&&kind===s.order.at(-1))){
      for(const line of s.ink??[]){
        ctx.save();ctx.lineCap='round';ctx.lineJoin='round'
        ctx.strokeStyle=line.visible?'#ffc468':'#82ead6'
        if(!line.visible)ctx.setLineDash([7/zoom,4/zoom])
        ctx.lineWidth=Math.max(2/zoom,s.cell*.08)
        ctx.beginPath();for(const [x,y] of line.points)ctx.lineTo(x,y)
        ctx.stroke();ctx.restore()
      }
    }
    if(kind==='background') {
      const image=s.background && pictures.get(s.background)
      if(image) photo(ctx,s,image)
    } else if(kind==='grid') grid(ctx,s,zoom)
    else if(kind==='fog') fog(ctx,s,zoom)
    else for(const marker of s.markers) if(marker.kind===kind) counter(ctx,marker,pictures,zoom)
  }
  ctx.restore()
}
export function exportMap(scene:MapScene,pictures:Pictures):string {
  if(!scene.publicView || scene.order.at(-1)!=='fog') throw Error('Требуется безопасный кадр')
  const scale=Math.min(1,2400/Math.max(scene.width,scene.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(scene.width*scale))
  canvas.height=Math.max(1,Math.round(scene.height*scale))
  const ctx=canvas.getContext('2d',{alpha:false})!
  ctx.scale(canvas.width/scene.width,canvas.height/scene.height)
  paintMap(ctx,scene,pictures,scale)
  return canvas.toDataURL('image/png')
}
