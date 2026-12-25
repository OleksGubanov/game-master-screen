import type {DockviewApi,DockviewPanelApi} from 'dockview-react'
import type {PointerEvent as ReactPointerEvent} from 'react'
type Side='left'|'right'|'top'|'bottom'|'center'
const captions={left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу',center:'Вкладка'}
const inside=(r:DOMRect,x:number,y:number)=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom

// One pointer belongs to one Dockview. Only that instance can supply a drop target.
export function dragTab(e:ReactPointerEvent,source:DockviewPanelApi,api:DockviewApi){
 if(e.button!==0||(e.target as Element).closest('button'))return
 e.stopPropagation()
 const x=e.clientX,y=e.clientY
 const ghost=document.createElement('div')
 ghost.className='dock-target'
 const origin=e.currentTarget as HTMLElement
 let dragging=false
 function target(event:PointerEvent){
   const x=event.clientX,y=event.clientY
   for(const group of api.groups){
     if(!group.api.isVisible)continue
     const r=group.element.getBoundingClientRect()
     if(!inside(r,x,y)||!r.width||!r.height)continue
     let left=r.left,top=r.top,width=r.width,height=r.height
     let side:Side='center',index:number|undefined
     if(y-top<31){
       const tabs=group.panels.map(p=>({id:p.id,el:group.element.querySelector<HTMLElement>('[data-frame="'+p.id+'"]')}))
       const at=tabs.findIndex(t=>t.el&&inside(t.el.getBoundingClientRect(),x,y))
       if(at>=0){
         const t=tabs[at].el!.getBoundingClientRect(),after=x>t.left+t.width/2
         index=at+(after?1:0)
         left=(after?t.right:t.left)-2;width=4;height=30
       }else{index=group.panels.length;height=30}
     }else{
       const dx=(x-left)/width,dy=(y-top)/height
       const dist=Math.min(dx,dy,1-dx,1-dy)
       if(dist<.26){
         if(dist===dx||dist===1-dx){
           width/=2;side=dx<.5?'left':'right'
           if(side==='right')left+=width
         }else{
           height/=2;side=dy<.5?'top':'bottom'
           if(side==='bottom')top+=height
         }
       }
     }
     if(group===source.group&&group.panels.length===1)continue
     Object.assign(ghost.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})
     if(width>105&&height>40)ghost.dataset.title=captions[side]
     else delete ghost.dataset.title
     ghost.dataset.side=side
     return {group,position:side,index}
   }
 }
 const move=(event:PointerEvent)=>{
   if(!dragging&&Math.hypot(event.clientX-x,event.clientY-y)<6)return
   if(!dragging){
     dragging=true;origin.classList.add('moving');document.body.classList.add('ws-moving')
     document.body.appendChild(ghost)
   }
   event.preventDefault()
   ghost.hidden=!target(event)
 }
 const cancel=()=>{
   window.removeEventListener('pointermove',move,true);window.removeEventListener('pointerup',up,true)
   window.removeEventListener('pointercancel',cancel,true);window.removeEventListener('blur',cancel)
   window.removeEventListener('keydown',key,true)
   ghost.remove();origin.classList.remove('moving');document.body.classList.remove('ws-moving')
 }
 const up=(event:PointerEvent)=>{
   cancel()
   if(!origin.isConnected)return
   if(!dragging){source.setActive();return}
   const dest=target(event)
   if(dest){source.moveTo(dest);source.setActive()}
 }
 const key=(event:KeyboardEvent)=>{if(event.key==='Escape')cancel()}
 window.addEventListener('pointermove',move,true);window.addEventListener('pointerup',up,true)
 window.addEventListener('pointercancel',cancel,true);window.addEventListener('blur',cancel)
 window.addEventListener('keydown',key,true)
}
