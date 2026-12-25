import {useEffect,useState} from 'react'
import {Timer,Play,Pause,RotateCcw} from 'lucide-react'
import {Amount,Button,Field,IconButton,Gauge,Tools,Value,useDensity} from './Primitives'
import {sizing,type Descriptor} from './contract'
import type {View,PanelProps} from '../panel'

const clean=(v:View):View=>({
 label:typeof v.label==='string'?v.label.slice(0,72):'Ход игрока',
 minutes:Number.isInteger(v.minutes)&&v.minutes>=1&&v.minutes<=720?v.minutes:5,
 left:Number.isFinite(v.left)?Math.min(43200,Math.max(0,v.left)):undefined,
 until:Number.isFinite(v.until)?v.until:0
})
function Clock({view,setView}:PanelProps){
 const {ref,mode}=useDensity()
 const {minutes,label,left,until}=clean(view)
 const [now,tick]=useState(Date.now)
 const total=minutes*60
 const remaining=until?Math.max(0,Math.ceil((until-now)/1000)):left??total
 const running=until>now
 useEffect(()=>{
  if(!running)return
  const timer=setInterval(()=>tick(Date.now()),200)
  return ()=>clearInterval(timer)
 },[running])
 const toggle=()=>{
   const time=Date.now()
   tick(time)
   setView(running?{left:remaining,until:0}:{until:time+1000*(remaining||total),left:undefined})
 }
 const action=running?'Пауза':'Старт'
 return <div ref={ref} className="clock-host" data-density={mode}>
  <div className="clock-face">
    <Field className="clock-label" aria-label="Название таймера" title={label} value={label} maxLength={72} onChange={e=>setView({label:e.target.value})}/>
    <Value aria-label="Осталось" className={remaining?'':'hurt'}>{String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0')}</Value>
    <Gauge value={remaining} max={total}/>
    <Tools>
     <Button className="primary" title={action} onClick={toggle}>{running?<Pause/>:<Play/>}<span>{action}</span></Button>
     <IconButton title="Сброс" onClick={()=>setView({until:0,left:undefined})}><RotateCcw/></IconButton>
     <label><Amount aria-label="Длительность в минутах" min={1} max={720} disabled={running} value={minutes} onChange={e=>setView({minutes:Math.min(720,Math.max(1,Math.floor(+e.target.value))),left:undefined,until:0})}/> мин</label>
    </Tools>
  </div>
 </div>
}
export const clock:Descriptor={
 id:'clock',category:'Время',name:'Таймер',description:'Отдельный обратный отсчёт с паузой',icon:Timer,
 component:Clock,levels:['root','nested'],scopes:['desk','composition','map'],contexts:['none'],
 size:{...sizing('preferred',286,188,['icons','summary']),max:[1440,980]},
 commands:['start','pause','reset'],visibility:'master',
 state:{initial:()=>clean({}),save:clean,restore:clean}
}
