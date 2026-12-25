import {actions} from '../domain/actions'
import {invoke} from '../actions'
import {useEffect,useState} from 'react'
import {ArrowUpRight,Play,Pause,RotateCcw,Plus,Minus,Dices,Star,MonitorOff} from 'lucide-react'
import {drag,dropped,type PanelProps} from '../panel'
import {type Entity,type Scalar} from '../domain/types'
import {entity,lineage} from '../domain/project'
import {studio as s} from '../studio'
import {Glyph,navigate} from '../explore/shared'
import {Health,Inventory,TextProp} from '../ui/properties'
import {HealthSummary} from '../ui/properties'
import {play,stopAudio} from '../ui/sound'
import {catalog,collection,tally,fieldTypes,type Block} from './model'

type Props={p:PanelProps,b:Block,n?:Entity}
function write(p:PanelProps,n:Entity,field:string,value:Scalar|null) {
  return p.dispatch({type:'value',id:n.id,field,value},n.name.slice(0,150)+' · '+field+' · '+String(value??'сброс').slice(0,40))
}
function Timer({duration,value,change}:{duration:number,value:number,change:(v:number|null)=>void}){
  const [,tick]=useState(0)
  useEffect(()=>{
    if(value<=Date.now())return
    const t=setInterval(()=>{tick(x=>x+1);if(Date.now()>=value)clearInterval(t)},250)
    return ()=>clearInterval(t)
  },[value])
  const left=value>0?Math.max(0,Math.ceil((value-Date.now())/1000)):value<0?-value:duration
  return <div className="line wrap">
    <output className={left?'teal':'hurt'}>{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</output>
    {value>0&&left?<button onClick={()=>change(-left)}><Pause/>Пауза</button>:
      <button onClick={()=>change(Date.now()+(left||duration)*1000)}><Play/>{value<0?'Продолжить':'Старт'}</button>}
    <button title="Сбросить таймер" onClick={()=>change(null)}><RotateCcw/></button>
  </div>
}
function Score({p,b}:{p:PanelProps,b:Block}){
  const field=b.field!,items=collection(p.world,b.tag),sum=tally(items,field)
  return <>
    <div className="line wrap"><output>{sum} / {b.limit??10}</output>
    <progress className="grow" value={Math.max(sum,0)} max={b.limit??10}/></div>
    <small>{items.filter(x=>field in x.fields).length} из {items.length} · запись заменяет прежний результат</small>
    {items.map(x=><div className="line wrap" key={x.id}>
      <button className="grow" title={x.description} onClick={()=>navigate(p,x)}>{x.name}</button>
      {[0,1,2].map(v=><button key={v} aria-pressed={x.fields[field]===v} className={x.fields[field]===v?'on':''}
        title={x.name+' · '+v} onClick={()=>write(p,x,field,x.fields[field]===v?null:v)}>{v}</button>)}
    </div>)}
  </>
}
function Dice({p,b,n}:Props){
  const mod=b.modifier??0,faces=b.limit??20
  const key='roll-'+b.id
  function roll(){
    const result=1+Math.floor(Math.random()*faces)
    const text=(n?n.name+' · ':'')+(b.label||'Проверка')+' · к'+faces+' → '+result+(mod<0?' − ':' + ')+Math.abs(mod)+' = '+(result+mod)
    const node=entity('event',text.slice(0,240),{description:text,role:'Бросок'})
    if(p.dispatch({type:'create',node},node.name))p.setView({[key]:node.id})
  }
  return <div><button onClick={roll}><Dices/>к{faces} {mod>=0?'+':''}{mod}</button>
    <p>{p.world.nodes[p.view[key]]?.description}</p></div>
}
function Chips({p,items,remove}:{p:PanelProps,items:Entity[],remove?:boolean}){
  return <div className="line wrap">{items.map(x=><div key={x.id} className="cb-chip">
    <button title={x.name} className={x.id===p.selected?'on':''} draggable onDragStart={e=>drag(e,x.id)}
      onClick={()=>remove||x.kind!=='person'?navigate(p,x):p.select(x.id)}>
      <Glyph node={x}/>{x.name}{x.kind==='person'&&<HealthSummary n={x}/>}</button>
    {remove&&<button title="Убрать из избранного" onClick={()=>s.star(x.id)}>×</button>}
  </div>)}{items.length===0&&<small>Пока пусто</small>}</div>
}
function ValueInput({p,n,field}:{p:PanelProps,n:Entity,field:string}){
  const key='block:'+n.id+':'+field, value=String(n.fields[field]??'')
  const text=typeof p.drafts[key]==='string'?p.drafts[key]:value
  return <textarea rows={2} aria-label={field} value={text} onChange={e=>p.draft(key,e.target.value)}
    onBlur={()=>{if(text===value||write(p,n,field,text))p.draft(key,null)}}/>
}
export function Contents({p,b,n}:Props){
  const {world:w}=p,field=b.field
  const live=n&&!n.archived?n:undefined
  const items=()=>collection(w,b.tag)
  if(b.type==='command'){
    const action=b.action??'sheet'
    return <button className={action==='hide'?'blackout':'on'} onClick={()=>invoke(action,live?.id)}>{actions[action][0]}</button>
  }
  if(b.type==='heading')return <h3>{b.label||catalog.heading}</h3>
  if(b.type==='log')return <>{lineage(s.project,s.project.head).slice(-5).reverse().map(op=><p key={op.id}>{op.label}</p>)}<button onClick={()=>p.open('session')}>Встреча</button></>
  if(b.type==='broadcast')return <div className="line wrap">
    <button onClick={()=>p.open('show')}>Режиссёрская</button>
    <button className="on" disabled={!s.prepared||s.output.state==='offline'||s.output.state==='loading'} onClick={s.show}>В эфир</button>
    <button className="blackout" onClick={s.hide}><MonitorOff/>Погасить</button>
  </div>
  if(b.type==='audio')return <div className="line wrap">
    {live?.file?.mime.startsWith('audio/')&&<button onClick={()=>play(live.id,false,.6,false)}><Play/>{live.name}</button>}
    <button onClick={()=>p.open('audio')}>Микшер</button><button onClick={stopAudio}>Стоп</button></div>
  if(b.type==='stars'){
    const stars=s.project.workspace.stars
    const take=(key:string)=>{if(w.nodes[key]&&!stars.includes(key))s.star(key)}
    return <div onDrop={e=>{e.preventDefault();e.stopPropagation();take(dropped(e))}} onDragOver={e=>e.preventDefault()}>
      <Chips p={p} items={stars.map(k=>w.nodes[k]).filter(x=>x&&!x.archived)} remove/>
      <button onClick={()=>take(p.selected)} disabled={!p.selected||stars.includes(p.selected)}><Star/>Добавить выбор</button>
    </div>
  }
  if(b.type==='list')return <Chips p={p} items={items()}/>
  if(b.type==='members')return <Chips p={p} items={items().filter(x=>x.kind==='person'&&(
    live?.kind==='group'?x.team===live.id:live?.kind==='party'?x.party===live.id:
    live?.kind==='zone'?x.address&&'zone'in x.address&&x.address.zone===live.id:true))}/>
  if(b.type==='dice')return <Dice {...{p,b,n:live}}/>
  if(fieldTypes(b.type)&&!field)return <small>Выберите поле в настройке блока</small>
  if(b.type==='score')return <Score p={p} b={b}/>
  if(!n||n.archived)return <small>Нет доступной цели · выберите объект</small>
  const value=n.fields[field??''],num=typeof value==='number'?value:0
  const set=(v:Scalar|null)=>write(p,n,field!,v)
  switch(b.type){
    case 'identity':return <><h3 draggable onDragStart={e=>drag(e,n.id)}><Glyph node={n}/> {n.name}</h3><small>{n.role}</small></>
    case 'health':return n.kind==='person'?<Health p={p} n={n}/>:<small>Нужен персонаж</small>
    case 'inventory':return <Inventory p={p} n={n}/>
    case 'notes':return <TextProp p={p} n={n} title="Заметки" field="description"/>
    case 'photo':{
      const pic=n.kind==='asset'?n:w.nodes[n.image??'']
      return pic?.file?.mime.startsWith('image/')?<><img className="cb-photo" src={p.media(pic.id)} alt={n.name}/>
        <button onClick={()=>s.image(n)}>Подготовить портрет</button></>:<small>Добавьте изображение в Свойствах</small>
    }
    case 'related':return <>{w.edges.filter(e=>e.from===n.id||e.to===n.id).map(e=>{
      const other=w.nodes[e.from===n.id?e.to:e.from]
      return <button className="ref" key={e.id} onClick={()=>navigate(p,other)}>{e.label} · {other.name}</button>
    })}</>
    case 'shortcut':return <button onClick={()=>navigate(p,n)}><ArrowUpRight/>{n.name}</button>
    case 'input':return <ValueInput p={p} n={n} field={field!}/>
    case 'flag':return <label><input type="checkbox" checked={value===true} onChange={e=>set(e.target.checked)}/>{field}</label>
    case 'timer':return <Timer duration={b.limit??60} value={num} change={set}/>
    case 'counter':
    case 'gauge':return <>
      <div className="line wrap">
        <button title="Уменьшить" onClick={()=>set(num-(b.step??1))}><Minus/></button>
        <output className="grow">{num}{b.type==='gauge'?' / '+(b.limit??10):''}</output>
        <button title="Увеличить" onClick={()=>set(num+(b.step??1))}><Plus/></button>
      </div>
      {b.type==='gauge'&&<progress value={Math.max(0,num)} max={b.limit??10}/>}
    </>
    default:return null
  }
}
