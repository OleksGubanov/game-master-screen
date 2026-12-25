import {useEffect} from 'react'
import {RefreshCw,Monitor,EyeOff,Play,Star,Plus,AudioLines,FileText} from 'lucide-react'
import {studio as s} from '../studio'
import {drag,dropped,type PanelProps} from '../panel'
import {Glyph,navigate} from '../explore/shared'
import {Health} from './properties'
export const labels={offline:'Нет связи',black:'Погашено',loading:'Ожидание',confirmed:'Кадр подтверждён'}
export function Broadcast(p:PanelProps){
 useEffect(()=>{s.refreshDisplays()},[])
 return <div className="scroll">
  <div className="bar wrap">
  <select aria-label="Экран игроков" className="grow" value={s.monitor} onChange={e=>{s.monitor=e.target.value;s.emit()}}>
   {s.displays.map(x=><option key={x.id} value={x.id}>{x.label} {x.primary?'· основной':''}</option>)}
  </select>
  <button onClick={s.refreshDisplays} title="Обновить дисплеи"><RefreshCw/></button>
  <button title="Открыть чёрное окно" disabled={!s.monitor} onClick={()=>window.host.connect(s.monitor,s.fullscreen).catch(s.error)}><Monitor/>Подключить</button>
  </div>
  <div className="pad">
  <div className="line wrap"><label><input type="checkbox" checked={s.fullscreen} onChange={e=>{s.fullscreen=e.target.checked;s.emit()}}/> Полный экран при подключении</label></div>
  <div className="frames">
   <div><small>Подготовлено</small><div className="frame">{s.prepared?<img alt="Подготовленный кадр" src={s.prepared.png}/>:<span>Нет кадра</span>}</div></div>
   <div><small className="teal">{labels[s.output.state]}</small><div className="frame">{s.output.state==='confirmed'&&s.output.png?<img alt="Подтверждённый кадр" src={s.output.png}/>:<span>{s.output.state==='offline'?'Нет связи':'•'}</span>}</div></div>
  </div>
  <div className="line">
   <button className="primary grow" disabled={!s.prepared||s.output.state==='offline'||s.output.state==='loading'} onClick={s.show}><Play/>Показать</button>
   <button className="blackout grow" onClick={s.hide}><EyeOff/>Погасить</button>
  </div>
  {!s.prepared&&<small>В Карте или Карточках нажмите «Кадр». Для портрета выберите «Подготовить изображение» в Свойствах.</small>}
  <div className="line wrap">
   <button onClick={s.queue} disabled={!s.prepared}>В запас</button>
   <button onClick={()=>{s.reserve=[];s.emit()}} disabled={!s.reserve.length}>Очистить запас</button>
  </div>
  {!!s.reserve.length&&<h4>Запас · подготовить без показа</h4>}
  {s.reserve.map((f,i)=><div className="line wrap" key={i}>
    <button className="grow" onClick={()=>s.recall(f)}>{i+1} · {f.caption}</button>
    <button title="Справа от подготовленного кадра" disabled={!s.prepared} onClick={()=>s.pair(f)}>Рядом</button>
    <button title="Убрать из запаса" onClick={()=>{s.reserve=s.reserve.filter((_,j)=>i!==j);s.emit()}}>×</button>
  </div>)}
  {!!s.history.length&&<h4>Подтверждённые показы</h4>}
  {s.history.map((f,i)=><button key={i} className="ref" onClick={()=>s.recall(f)}>{f.caption}</button>)}
  <details><summary>Быстрый выбор</summary>
   {Object.values(p.world.nodes).filter(x=>x.visible&&!x.archived&&(
    x.canvas?.type==='map'||x.canvas?.type==='card'&&!x.canvas.recipient||x.kind==='person'&&x.image
   )).map(x=><button key={x.id} className="ref" onClick={()=>x.kind==='person'?s.image(x):navigate(p,x)}>{x.name}</button>)}
  </details>
  </div>
 </div>
}
