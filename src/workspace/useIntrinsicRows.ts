import {useLayoutEffect,type RefObject} from 'react'

// Quantize block heights, not the content itself. Dense layout never changes DOM/tab order.
export function useIntrinsicRows(root:RefObject<HTMLElement|null>){
 useLayoutEffect(()=>{
  const area=root.current
  if(!area)return
  const measure=(tile:HTMLElement,h:number)=>{
   if(!h)return
   const rows=String(Math.ceil((h+6)/2))
   if(tile.style.getPropertyValue('--rows')!==rows)tile.style.setProperty('--rows',rows)
  }
  const observer=new ResizeObserver(entries=>{
    for(const entry of entries)measure(entry.target as HTMLElement,entry.borderBoxSize[0].blockSize)
  })
  const watch=()=>{
    observer.disconnect()
    const grid=area.querySelector<HTMLElement>(':scope > .cb-grid')
    if(!grid)return
    const tiles=Array.from(grid.children) as HTMLElement[]
    const heights=tiles.map(t=>t.getBoundingClientRect().height)
    for(const [index,tile] of tiles.entries()){
       measure(tile,heights[index]);observer.observe(tile,{box:'border-box'})
    }
    grid.dataset.measured='true'
  }
  watch()
  const updated=new MutationObserver(changes=>{
    if(changes.some(c=>c.target===area||(c.target as Element).classList?.contains('cb-grid')))watch()
  })
  updated.observe(area,{childList:true,subtree:true})
  return ()=>{observer.disconnect();updated.disconnect()}
 },[root])
}
