import {useMemo,useState} from 'react'
import {JsonForms} from '@jsonforms/react'
import {vanillaCells,vanillaRenderers} from '@jsonforms/vanilla-renderers'
import {Archive,ArrowDown,ArrowUp,Eye,EyeOff,Heart,Minus,Pin,Plus,Star,UserRound} from 'lucide-react'
import {type Entity,id,kinds,type Scalar} from '../domain/types'
import {drag,dropped,type PanelProps} from '../panel'
import {studio} from '../studio'
import {Glyph} from '../explore/shared'
import {backlinks} from '../explore/data'

function Target({p,n}:{p:PanelProps,n?:Entity}){
 const pin=p.view.pinned
 return <div className="bar">
  <button title={pin?'Следовать выбору':'Закрепить'} className={pin?'on':''} onClick={()=>p.setView({pinned:!pin,target:n?.id})}><Pin/></button>
  <select aria-label="Цель инспектора" className="grow" value={n?.id||''} onChange={e=>{p.setView({target:e.target.value});if(!pin)p.select(e.target.value)}}>
   <option value="">Выберите объект</option>
   {Object.values(p.world.nodes).map(x=><option key={x.id} value={x.id}>{x.name} · {kinds[x.kind]}</option>)}
  </select>
  {n&&<button title="На Пульт" className={studio.project.workspace.stars.includes(n.id)?'on':''} onClick={()=>studio.star(n.id)}><Star/></button>}
 </div>
}
function TextProp({p,n,field,title}:{p:PanelProps,n:Entity,field:'name'|'description'|'tags'|'role',title:string}){
 const k='prop:'+n.id+':'+field,initial=field==='tags'?n.tags.join(', '):n[field]
 const text=typeof p.drafts[k]==='string'?p.drafts[k]:initial
 function commit(){
  if(text===initial){if(k in p.drafts)p.draft(k,null);return}
  if(field==='name'&&!text.trim())return p.notify('Имя не должно быть пустым')
  const val=field==='tags'?text.split(',').map(x=>x.trim()).filter(Boolean):text
  if(p.patch(n.id,{[field]:val},title+' · '+n.name))p.draft(k,null)
 }
 const props={'aria-label':title,value:text,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>p.draft(k,e.target.value),onBlur:commit}
 return <label className="field">{title}{field==='description'?<textarea rows={3} {...props}/>:<input {...props} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>}</label>
}
export function Health({n,p}:{n:Entity,p:PanelProps}){
 const [num,number]=useState('1')
 function adjust(sign:number){
  if(!Number.isFinite(+num)||+num<=0)return p.notify('Введите положительную величину')
  p.dispatch({type:'hp',id:n.id,delta:sign*Number(num)},n.name+' · '+(sign>0?'+':'−')+num+' HP')
 }
 return <div className="hp"><div className="line"><Heart/><strong>{n.hp} / {n.maxHp}</strong>
 <progress className="grow" value={Math.max(0,n.hp)} max={n.maxHp}/></div>
 <div className="line"><button title="Урон" className="hurt" onClick={()=>adjust(-1)}><Minus/> Урон</button>
 <input type="number" className="grow" aria-label="Величина" min={0} value={num} onChange={e=>number(e.target.value)}/>
 <button className="on" title="Лечение" onClick={()=>adjust(1)}><Plus/>Лечение</button></div></div>
}
function Option({p,n,k,title}:{p:PanelProps,n:Entity,k:'party'|'team'|'image',title:string}){
 const items=Object.values(p.world.nodes).filter(x=>!x.archived&&(k==='image'?x.file?.mime.startsWith('image/'):x.kind===(k==='team'?'group':'party')))
 return <label className="field">{title}<select value={n[k]||''} onChange={e=>p.patch(n.id,{[k]:e.target.value||undefined})}>
 <option value="">Не задано</option>{items.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
}
function Inventory({p,n}:{p:PanelProps,n:Entity}){
 const [item,choose]=useState(''),[slot,setSlot]=useState(''),all=Object.values(p.world.nodes)
 const mine=all.filter(e=>e.address&&'owner'in e.address&&e.address.owner===n.id)
 const where=n.address&&('owner'in n.address?n.address.owner:n.address.zone)
 function accept(s:string){if(s&&p.dispatch({type:'move',ids:[s],to:{owner:n.id,...(slot.trim()?{slot:slot.trim()}:{})}},'Передача · '+n.name))choose('')}
 return <section onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();accept(dropped(e))}}>
 <h4>Инвентарь · {mine.length}</h4>
 {where&&<span className="dim">Где сейчас <button onClick={()=>p.select(where)}>{p.world.nodes[where]?.name}</button></span>}
 {mine.map(x=><div key={x.id} className="line"><button className="grow" draggable onDragStart={e=>drag(e,x.id)} onClick={()=>p.select(x.id)}>{x.name} {x.address&&'slot'in x.address&&x.address.slot}</button>
 <button title="Снять размещение" onClick={()=>p.dispatch({type:'move',ids:[x.id],to:null})}>Убрать</button></div>)}
 <div className="line"><select className="grow" aria-label="Предмет" value={item} onChange={e=>choose(e.target.value)}><option value="">Предмет…</option>
 {all.filter(e=>e.id!==n.id&&e.kind==='item'&&!e.archived).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
 <input placeholder="Слот" className="grow" value={slot} onChange={e=>setSlot(e.target.value)}/><button disabled={!item} title="Передать" onClick={()=>accept(item)}><Plus/></button></div>
 </section>
}
function Custom({p,n,keys}:{p:PanelProps,n:Entity,keys:string[]}){
 return <>{keys.map(key=><Field key={n.id+key} p={p} n={n} field={key}/>)}</>
}
// A single control per binding prevents stale form snapshots from overwriting neighbours.
function Field({p,n,field}:{p:PanelProps,n:Entity,field:string}){
 const kind=p.world.schemas[field]||'string'
 const value=n.fields[field]??(kind==='number'?0:kind==='boolean'?false:'')
 const schema=useMemo(()=>({type:'object',properties:{value:{type:kind,title:field}}}),[kind,field])
 const data=useMemo(()=>({value}),[value])
 return <div className="sheet-field"><JsonForms schema={schema} validationMode="NoValidation" data={data} renderers={vanillaRenderers} cells={vanillaCells}
  onChange={({data})=>{
   const v=data.value as Scalar
   if(v===value||typeof v!==kind)return
   const current=studio.project.world.nodes[n.id]
   if(current&&studio.info?.id===p.projectId&&current.fields[field]===n.fields[field])
    p.patch(n.id,{fields:{...current.fields,[field]:v}},n.name+' · '+field)
  }}/></div>
}
function Details({p,n}:{p:PanelProps,n:Entity}){
 const [key,setKey]=useState(''),[kind,setKind]=useState<'string'|'number'|'boolean'>('string')
 const edit=(change:Partial<Entity>)=>p.patch(n.id,change)
 const href=n.kind==='asset'?n.id:n.image
 const people=Object.values(p.world.nodes).filter(e=>(n.kind==='party'?e.party:e.team)===n.id&&!e.archived)
 const attrs=Object.keys(p.world.schemas)
 const mentioned=backlinks(p.world,n.id)
 return <div className="props">
 <section><div className="line">
 {href&&p.world.nodes[href]?.file?.mime.startsWith('image/')?<img className="face" src={p.media(href)}/>:<Glyph node={n} size={24}/>}
 <div className="grow"><strong draggable onDragStart={e=>drag(e,n.id)}>{n.name}</strong><small>{kinds[n.kind]}</small></div>
 <button title="Разрешение показа" className={n.visible?'on':''} onClick={()=>edit({visible:!n.visible})}>{n.visible?<Eye/>:<EyeOff/>}{n.visible?'Разрешён':'Скрыт'}</button>
 </div>
 {n.kind==='person'&&<Health n={n} p={p}/>}
 <TextProp {...{p,n}} title="Имя" field="name"/><TextProp {...{p,n}} title="Роль / тип" field="role"/>
 <TextProp {...{p,n}} title="Теги" field="tags"/><TextProp {...{p,n}} title="Заметки" field="description"/>
 {n.kind==='person'&&<>
 <label className="field">Макс. HP<input key={n.maxHp} type="number" defaultValue={n.maxHp} min={1} onBlur={e=>edit({maxHp:+e.target.value})}/></label>
 <Option p={p} n={n} k="team" title="Отряд"/></>}
 {['person','group'].includes(n.kind)&&<Option p={p} n={n} k="party" title="Партия"/>}
 {['party','group'].includes(n.kind)&&<div className="line wrap">{people.map(x=><button key={x.id} onClick={()=>p.select(x.id)}>{x.name}</button>)}</div>}
 {['person','item','point','clue','other'].includes(n.kind)&&<Option p={p} n={n} k="image" title="Портрет"/>}
 <div className="line wrap">
 {href&&['person','asset'].includes(n.kind)&&p.world.nodes[href]?.file?.mime.startsWith('image/')&&<button onClick={()=>studio.image(n)}>Подготовить изображение</button>}
 <button onClick={()=>p.open('sheet',n.id)}>Открыть лист</button>
 <button onClick={()=>edit({archived:!n.archived,visible:false})}><Archive/>{n.archived?'Вернуть':'В архив'}</button></div>
 </section>
 {['person','item','other'].includes(n.kind)&&<Inventory p={p} n={n}/>}
 <section><h4>Связи и упоминания</h4>
 {p.world.edges.filter(e=>[e.from,e.to].includes(n.id)).map(e=>{
 const other=e.from===n.id?e.to:e.from
 return <button className="ref" key={e.id} onClick={()=>p.select(other)}>{e.label} · {p.world.nodes[other].name}</button>})}
 {mentioned.map(x=><button className="ref" key={x.id} onClick={()=>p.open('note',x.id)}>{x.name}</button>)}
 <button onClick={()=>p.open('graph',n.id)}>В Паутину</button></section>
 <section><h4>Поля мира</h4>
 <Custom p={p} n={n} keys={attrs}/>
 <div className="line"><input className="grow" placeholder="Новое поле" value={key} onChange={e=>setKey(e.target.value)}/>
 <select aria-label="Тип поля" value={kind} onChange={e=>setKind(e.target.value as typeof kind)}>
 <option value="string">Текст</option><option value="number">Число</option><option value="boolean">Флаг</option></select>
 <button title="Добавить поле" disabled={!key.trim()} onClick={()=>{if(p.dispatch({type:'schema',key:key.trim(),kind}))setKey('')}}><Plus/></button></div>
 </section>
 </div>
}
export function Inspector(p:PanelProps){
 const n=p.world.nodes[(p.view.pinned?p.view.target:p.selected)||'']
 return <div className="scroll"><Target p={p} n={n}/>{n?<Details p={p} n={n} key={n.id}/>:<p className="pad dim">Выберите объект на карте, в тексте или в дереве.</p>}</div>
}
export function Sheet(p:PanelProps){
 const n=p.world.nodes[(p.view.pinned?p.view.target:p.selected)||p.view.target||'']
 const sheet=p.world.sheets.find(t=>t.id===p.view.sheet)??p.world.sheets[0]
 const [name,setName]=useState('')
 const keys=sheet?.keys??[]
 const update=(keys:string[])=>sheet&&p.dispatch({type:'sheet',sheet:{...sheet,keys}})
 return <div className="scroll"><Target p={p} n={n}/><div className="props">
 <section><div className="line"><select className="grow" aria-label="Шаблон листа" value={sheet?.id} onChange={e=>p.setView({sheet:e.target.value})}>
 {p.world.sheets.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select>
 <button className={p.view.edit?'on':''} onClick={()=>p.setView({edit:!p.view.edit})}>Настроить</button></div>
 {p.view.edit&&<>
 <div className="line"><input className="grow" placeholder="Имя нового шаблона" value={name} onChange={e=>setName(e.target.value)}/>
 <button disabled={!name.trim()} onClick={()=>{const sid=id();if(p.dispatch({type:'sheet',sheet:{name,id:sid,keys:[...keys]}})){p.setView({sheet:sid});setName('')}}}><Plus/></button></div>
 {[...keys,...Object.keys(p.world.schemas).filter(k=>!keys.includes(k))].map((key,i)=><div className="line" key={key}>
 <label className="grow"><input type="checkbox" checked={keys.includes(key)} onChange={()=>update(keys.includes(key)?keys.filter(k=>k!==key):[...keys,key])}/>{key}</label>
 {i>0&&keys.includes(key)&&<button onClick={()=>{const a=[...keys];a.splice(i,1);a.splice(i-1,0,key);update(a)}}><ArrowUp/></button>}
 {i<keys.length-1&&<button onClick={()=>{const a=[...keys];a.splice(i,1);a.splice(i+1,0,key);update(a)}}><ArrowDown/></button>}
 </div>)}
 <small>Поля создаются в Свойствах. Порядок общий для всех листов шаблона.</small></>}
 </section>
 {n&&<section><h3><UserRound/>{n.name}</h3><p>{n.role}</p>
 {n.kind==='person'&&<Health n={n} p={p}/>}<Custom n={n} p={p} keys={keys}/></section>}
 </div></div>
}
