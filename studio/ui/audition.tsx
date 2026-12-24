import {useEffect,useRef,useState,useSyncExternalStore} from 'react'
import {Pause,Play,Square,Headphones} from 'lucide-react'
import {asset,type Asset} from '../data/model'
import {say,useDesk} from '../engine/session'
import {Btn} from './parts'

// One transport owned by the master window. No channel, cue or playlist changes.
let current='',active=false
let output:HTMLAudioElement|undefined
const listeners=new Set<()=>void>()
function subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn)}}
function notify(){listeners.forEach(fn=>fn())}
export const useAudition=()=>useSyncExternalStore(subscribe,()=>active?current:'')
function resume(){
 const player=output
 if(!player)return
 void player.play().catch(error=>{if(error.name!=='AbortError')say('Не удалось воспроизвести аудио. Проверьте кодек и выход')})
}
export function stopPreview(){
 current='';active=false
 output?.pause()
 output?.removeAttribute('src')
 output?.load()
 notify()
}
export function audition(a:Asset){
 if(!a.src||!output)return say('Встроенный эффект доступен с пульта сцены')
 if(current===a.id&&output.src===a.src&&!output.paused){output.pause();return}
 if(current!==a.id||output.src!==a.src){current=a.id;output.src=a.src}
 resume()
 notify()
}
function clock(t:number){return Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'–:––'}
export function Audition(){
 const {world}=useDesk()
 const id=useSyncExternalStore(subscribe,()=>current)
 const a=asset(world,id)
 const playing=useAudition()
 const [time,seek]=useState(0),[duration,length]=useState(0),[volume,gain]=useState(.45)
 const [devices,list]=useState<MediaDeviceInfo[]>([]),[sink,set]=useState('')
 const ref=useRef<HTMLAudioElement>(null)
 useEffect(()=>{
  const el=ref.current!
  output=el;el.volume=.45
  return ()=>{stopPreview();output=undefined}
 },[])
 useEffect(()=>{
  if(id&&(!a||a.src!==output?.src))stopPreview()
 },[id,a?.src,world.id])
 useEffect(()=>{
  const media=navigator.mediaDevices
  if(!media?.enumerateDevices||!ref.current?.setSinkId)return
  const refresh=async()=>{
    const options=(await media.enumerateDevices().catch(()=>[])).filter(d=>d.kind==='audiooutput'&&d.deviceId&&d.deviceId!=='default')
    list(options)
    if(sink&&!options.some(d=>d.deviceId===sink)){stopPreview();say('Выход отключён. Предпрослушивание остановлено')}
  }
  void refresh()
  media.addEventListener('devicechange',refresh)
  return ()=>media.removeEventListener('devicechange',refresh)
 },[sink])
 return <div hidden={!a} className="audition">
 <audio ref={ref} onPlay={()=>{active=true;notify()}} onPause={()=>{active=false;notify()}}
 onEnded={stopPreview} onTimeUpdate={e=>seek(e.currentTarget.currentTime)}
 onLoadedMetadata={e=>length(e.currentTarget.duration)} onEmptied={()=>{seek(0);length(0)}}/>
 <Headphones size={17}/><b title={a?.name}>{a?.name}</b>
 <Btn icon={playing?Pause:Play} title={playing?'Пауза пробы':'Продолжить пробу'} onClick={()=>a&&audition(a)}/>
 <Btn title="Остановить пробу" icon={Square} onClick={stopPreview}/>
 <small>{clock(time)} / {clock(duration)}</small>
 <input type="range" min="0" step=".1" max={Number.isFinite(duration)?duration:0} value={time} aria-label="Перемотка" onChange={e=>{ref.current!.currentTime=+e.target.value}}/>
 <input type="range" min="0" step=".01" max="1" value={volume} aria-label="Громкость пробы" onChange={e=>{gain(+e.target.value);ref.current!.volume=+e.target.value}}/>
 <select aria-label="Выход пробы" title="Общий выход слышен игрокам" value={sink} onChange={async e=>{
 const value=e.currentTarget.value
 ref.current!.pause()
 try{await ref.current!.setSinkId(value);set(value)}
 catch{say('Не удалось переключить устройство')}
 }}>
 <option value="">Системный · слышно всем</option>
 {devices.map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||'Выход '+(i+1)}</option>)}
 </select>
 </div>
}
