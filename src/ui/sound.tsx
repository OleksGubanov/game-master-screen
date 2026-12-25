import {useEffect,useState} from 'react'
import {Headphones,Play,Pause,Repeat,Square,Volume2} from 'lucide-react'
import {studio as s} from '../studio'
import type {PanelProps} from '../panel'

type Bus={audio:HTMLAudioElement;context:AudioContext;gain:GainNode;meter:AnalyserNode;url:string;private:boolean}
const tracks=new Map<string,Bus>()
let headphones='',endSample=0
function stop(key:string){
 const b=tracks.get(key)
 if(!b)return
 b.audio.pause();b.audio.removeAttribute('src');b.audio.load();b.context.close().catch(()=>{});tracks.delete(key)
}
function stopSamples(){endSample++;for(const [k,b] of tracks)if(b.private)stop(k)}
function outputs(){return navigator.mediaDevices.enumerateDevices().then(list=>list.filter(d=>d.kind==='audiooutput'&&d.deviceId&&!['default','communications'].includes(d.deviceId)))}
navigator.mediaDevices?.addEventListener('devicechange',()=>{
 stopSamples();headphones='';s.notify('Состав устройств изменён. Приватная проба остановлена')
})
export function stopAudio(){endSample++;for(const k of tracks.keys())stop(k);s.emit()}
s.subscribe(()=>{
 for(const [k,t] of tracks)if(s.media(k.slice(1))!==t.url||s.project.world.nodes[k.slice(1)]?.archived)stop(k)
})
export async function play(id:string,personal:boolean,volume:number,loop:boolean){
 const key=(personal?'p':'r')+id
 try{
  let track=tracks.get(key)
  if(track&&!track.audio.paused){track.audio.pause();s.emit();return}
  if(!track){
   const url=s.media(id)
   const audio=new Audio()
   const context=new AudioContext()
   const meter=context.createAnalyser(),gain=context.createGain()
   gain.gain.value=volume;meter.fftSize=512
   context.createMediaElementSource(audio).connect(gain).connect(meter)
   track={audio,context,meter,gain,url,private:personal};tracks.set(key,track)
   if(personal){
    const stamp=endSample
    const sink=headphones
    if(!sink||!(await outputs()).some(x=>x.deviceId===sink)||!('setSinkId' in context))throw Error('Выберите доступные наушники')
    await (context as any).setSinkId(sink)
    if(stamp!==endSample||(context as any).sinkId!==sink)throw Error('Не удалось подтвердить наушники')
    context.addEventListener('sinkchange',()=>{if((context as any).sinkId!==sink)stopSamples()})
   }
   if(tracks.get(key)!==track)return
   meter.connect(context.destination)
   audio.onerror=()=>{if(tracks.get(key)===track){stop(key);s.notify('Не удалось воспроизвести дорожку')}}
   audio.src=url;audio.loop=loop
  }
  await track.context.resume()
  if(tracks.get(key)===track)await track.audio.play()
  s.emit()
 }catch(e){stop(key);s.error(e)}
}
function meter(track?:Bus){
 if(!track||track.audio.paused)return 0
 const data=new Float32Array(track.meter.fftSize);track.meter.getFloatTimeDomainData(data)
 return Math.max(0,60+20*Math.log10(Math.max(...data.map(Math.abs),.0001)))
}
export function Mixer(p:PanelProps){
 const [devices,setDevices]=useState<MediaDeviceInfo[]>([])
 const [,tick]=useState(0)
 useEffect(()=>{
  const refresh=()=>outputs().then(setDevices).catch(s.error)
  if(navigator.mediaDevices){refresh();navigator.mediaDevices.addEventListener('devicechange',refresh)}
  const t=setInterval(()=>tick(n=>n+1),145)
  return ()=>{clearInterval(t);navigator.mediaDevices?.removeEventListener('devicechange',refresh)}
 },[])
 const songs=Object.values(p.world.nodes).filter(n=>!n.archived&&n.file?.mime.startsWith('audio/'))
 return <div className="scroll"><div className="bar wrap">
 <button onClick={stopAudio}><Square/>Остановить всё</button>
 <Headphones/><select className="grow" aria-label="Приватный выход" value={headphones} onChange={e=>{stopSamples();headphones=e.target.value;s.emit()}}>
 <option value="">Проба отключена</option>{devices.map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||'Выход '+(i+1)}</option>)}</select>
 </div><div className="pad">
 <small>Игра звучит на системном выходе. Для пробы выберите и проверьте отдельные наушники.</small>
 <label className="filebtn">Добавить аудио<input hidden type="file" multiple accept="audio/*" onChange={e=>p.files(Array.from(e.target.files||[])).catch(s.error)}/></label>
 {songs.map(n=>{
  const a=tracks.get('r'+n.id),b=tracks.get('p'+n.id),settings=p.view[n.id]||{}
  const level=a?.gain.gain.value??settings.level??.6,loop=a?.audio.loop??settings.loop??false
  return <section key={n.id}><strong>{n.name}</strong>
   <div className="line wrap">
    <button onClick={()=>play(n.id,false,level,loop)}>{a&&!a.audio.paused?<Pause/>:<Play/>} Зал</button>
    <button className={loop?'on':''} title="Цикл" onClick={()=>{if(a)a.audio.loop=!loop;p.setView({[n.id]:{level,loop:!loop}})}}><Repeat/></button>
    <Volume2/><input type="range" min={0} max={1} step={.01} value={level} onChange={e=>{
     const v=+e.target.value;if(a)a.gain.gain.value=v;if(b)b.gain.gain.value=v;p.setView({[n.id]:{loop,level:v}})
    }}/>
    <button disabled={!headphones} className={b&&!b.audio.paused?'on':''} onClick={()=>play(n.id,true,level,false)}><Headphones/>Проба</button>
   </div><meter value={meter(a)} max={60}/><small>{Math.floor(a?.audio.currentTime||0)} с · пик от −60 до 0 dBFS</small></section>
 })}
 </div></div>
}
