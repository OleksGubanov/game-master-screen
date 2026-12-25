import {Nested} from '../workspace/bridge'
import {BlockSet} from './BlockSet'
import {actions,actionIDs,type Action} from '../domain/actions'
import {useLayoutEffect,useRef,useState,type DragEvent} from 'react'
import {ArrowUp,ArrowDown,Check,Copy,GripVertical,Plus,SlidersHorizontal,Trash2,Settings2} from 'lucide-react'
import type {PanelProps} from '../panel'
import {dropped} from '../panel'
import {id,type Template,type Command,kinds} from '../domain/types'
import {Target} from '../ui/properties'
import {Contents} from './Blocks'
import {catalog,sources,layoutOf,defaultDeck,resolveTarget,fieldTypes,copyTree,moveBlock,subtree,type Block,type BlockType} from './model'
import './composition.css'

const dragKey='application/x-gms-block'
const independent=new Set<BlockType>(['group','heading','broadcast','stars','log','list','score'])
type Config={b:Block,blocks:Block[],p:PanelProps,change:(patch:Partial<Block>,schema?:Command)=>void}
function Settings({p,b,blocks,change}:Config){
  const hidden=subtree(blocks,b.id),kind=fieldTypes(b.type)
  const [newField,setField]=useState('')
  const role=b.source==='scene'||b.source==='adventure'||b.source==='session'?b.source:null
  const options=Object.values(p.world.nodes).filter(x=>!x.archived).map(x=><option key={x.id} value={x.id}>{x.name} · {kinds[x.kind]}</option>)
  return <div className="cb-settings">
    <label>Подпись<input aria-label="Подпись блока" maxLength={250} defaultValue={b.label??''} placeholder={catalog[b.type]}
      onBlur={e=>{if(e.target.value!==(b.label??''))change({label:e.target.value})}}/></label>
    {b.type==='command'&&<label>Команда<select aria-label="Команда блока" value={b.action??'sheet'} onChange={e=>change({action:e.target.value as Action})}>
      {actionIDs.map(k=><option key={k} value={k}>{actions[k][0]}</option>)}
    </select></label>}
    {!independent.has(b.type)&&<>
      <label>Источник<select aria-label="Источник" value={b.source??'context'} onChange={e=>change({source:e.target.value as Block['source'],target:undefined})}>
        {Object.entries(sources).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></label>
      {b.source==='fixed'&&<label>Привязка<select aria-label="Привязать объект" value={b.target??''} onChange={e=>change({target:e.target.value||undefined})}>
        <option value="">Выберите объект</option>{options}</select></label>}
      {role&&<label>{sources[role]} в этом окне<select value={p.view.roles?.[role]??''} onChange={e=>p.setView({roles:{...p.view.roles,[role]:e.target.value}})}>
        <option value="">Выберите объект</option>{options}</select></label>}
    </>}
    {kind&&<>
      <label>Поле<select aria-label="Поле блока" value={b.field??''} onChange={e=>change({field:e.target.value||undefined})}>
        <option value="">Без привязки</option>
        {Object.keys(p.world.schemas).filter(k=>p.world.schemas[k]===kind).map(k=><option key={k}>{k}</option>)}
      </select></label>
      <form className="line" onSubmit={e=>{
        e.preventDefault()
        const key=newField.trim()
        if(!key)return
        change({field:key},{type:'schema',key,kind});setField('')
      }}>
        <input placeholder="Создать поле" className="grow" value={newField} maxLength={250} onChange={e=>setField(e.target.value)}/>
        <button disabled={!newField.trim()} title="Создать и привязать"><Plus/></button>
      </form>
    </>}
    {['members','list','score'].includes(b.type)&&<label>Тег выборки<select value={b.tag??''} onChange={e=>change({tag:e.target.value})}>
      <option value="">Все объекты</option>
      {[...new Set(Object.values(p.world.nodes).flatMap(n=>n.tags))].map(tag=><option key={tag}>{tag}</option>)}
    </select></label>}
    {(['counter','gauge'].includes(b.type))&&<label>Шаг<input type="number" min="1" max="10000" defaultValue={b.step??1} onBlur={e=>change({step:+e.target.value})}/></label>}
    {['gauge','score','timer','dice'].includes(b.type)&&<label>{b.type==='timer'?'Секунды':b.type==='dice'?'Грани':'Цель'}
      <input type="number" min="1" max="86400" defaultValue={b.limit??(b.type==='timer'?60:b.type==='dice'?20:10)}
        onBlur={e=>change({limit:+e.target.value})}/></label>}
    {b.type==='dice'&&<label>Модификатор<input type="number" defaultValue={b.modifier??0} onBlur={e=>change({modifier:+e.target.value})}/></label>}
    <label>Контейнер<select aria-label="Контейнер" value={b.parent??''} onChange={e=>change({parent:e.target.value||undefined})}>
      <option value="">Основной</option>{blocks.filter(x=>x.type==='group'&&!hidden.has(x.id)).map((x,i)=><option key={x.id} value={x.id}>{x.label||'Группа '+(i+1)}</option>)}
    </select></label>
    <label>Ширина<select aria-label="Ширина" value={b.span??1} onChange={e=>change({span:+e.target.value})}>
      {[1,2,3,4].map(x=><option key={x} value={x}>{x===4?'Вся строка':x+' кол.'}</option>)}</select></label>
    <label>Мин. высота<select value={b.height??0} onChange={e=>change({height:+e.target.value})}>
      {[0,100,160,240,320,480].map(x=><option key={x} value={x}>{x?x+' px':'По содержимому'}</option>)}</select></label>
    <label><input type="checkbox" checked={!!b.compact} onChange={e=>change({compact:e.target.checked})}/> Компактно</label>
  </div>
}

function Composer({p,deck}:{p:PanelProps,deck:boolean}){
  const {world:w,view:v,setView}=p
  const templates=w.sheets.filter(t=>(t.surface==='deck')===deck)
  const fallback=deck?defaultDeck():{name:'Общий лист',id:'general',keys:[]}
  const t:Template=templates.find(x=>x.id===v.sheet)??templates[0]??fallback
  const blocks=layoutOf(t,w),edit=!!v.edit,focus=v.focusBlock
  const base=(v.pinned?v.target:p.selected||v.target)??''
  const root=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{if(root.current)root.current.scrollTop=v.composeScroll||0},[p.pid,t.id])
  function commit(next:Block[],label:string,schema?:Command){
    const cmd:Command={type:'sheet',sheet:{...t,keys:[],blocks:next}}
    return p.dispatch(schema?{type:'batch',commands:[schema,cmd]}:cmd,label)
  }
  function make(copy:boolean){
    const sheet:Template={id:id(),surface:deck?'deck':'sheet',name:v.newName?.trim()||(copy?t.name+' · копия':(deck?'Пульт ':'Лист ')+(templates.length+1)),keys:[],blocks:copy?copyTree(blocks):[]}
    if(p.dispatch({type:'sheet',sheet},'Создано представление · '+sheet.name))setView({sheet:sheet.id,newName:'',edit:true,focusBlock:'',composeScroll:0})
  }
  function add(type:BlockType,target?:string,parent?:string){
    const b:Block={id:id(),type,parent,...(target?{source:'fixed',target}:{}),...(type==='group'?{span:4}:{})}
    if(!commit([...blocks,b],'Добавить · '+catalog[type]))return
    setView({focusBlock:b.id,edit:true})
    requestAnimationFrame(()=>root.current?.querySelector('[data-block="'+b.id+'"]')?.scrollIntoView({block:'nearest'}))
  }
  function drop(e:DragEvent,over?:Block,inside=false){
    e.preventDefault();e.stopPropagation()
    const node=dropped(e),moving=e.dataTransfer.getData(dragKey)
    const parent=inside?over?.id:over?.parent
    if(moving&&edit&&blocks.some(x=>x.id===moving)){
      const next=moveBlock(blocks,moving,parent,inside?undefined:over?.id)
      if(next!==blocks)commit(next,'Перенос блока')
    }else if(node&&w.nodes[node]){
      if(edit&&over&&!independent.has(over.type))commit(blocks.map(x=>x===over?{...x,source:'fixed',target:node}:x),'Привязка объекта')
      else if(edit)add('shortcut',node,parent)
      else setView({target:node,pinned:true})
    }
  }
  function grid(parent?:string,only?:string[]){
    const siblings=blocks.filter(b=>b.parent===parent&&(!only||only.includes(b.id)))
    return <div className="cb-grid" data-items={Math.min(4,siblings.reduce((count,x)=>count+(x.span??1),0))}
      data-unit={siblings.length>=5&&siblings.every(x=>!x.span||x.span===1)?Math.min(6,siblings.length):undefined}>{siblings.map((b,i)=>{
      const n=resolveTarget(w,b,base,p.selected,v.roles??{})
      const expanded=focus===b.id&&edit
      const replace=(patch:Partial<Block>,schema?:Command)=>commit(blocks.map(x=>x.id===b.id?{...x,...patch}:x),'Настроить · '+catalog[b.type],schema)
      const shift=(by:number)=>{
        const next=[...blocks],a=blocks.indexOf(b),z=blocks.indexOf(siblings[i+by])
        if(z<0)return
        ;[next[a],next[z]]=[next[z],next[a]]
        commit(next,'Порядок блоков')
      }
      const label=b.label||b.field||catalog[b.type]
      return <article key={b.id} className={'cb-tile'+(expanded?' configuring':'')+(b.compact?' compact':'')} data-block={b.id} data-kind={b.type}
        style={{'--span':b.span??1,minHeight:b.height||undefined} as React.CSSProperties}
        onDragOver={e=>e.preventDefault()} onDrop={e=>drop(e,b)}>
        {edit&&<div className="cb-tools">
          <button draggable title="Перетащите перед другим блоком" onDragStart={e=>{e.stopPropagation();e.dataTransfer.setData(dragKey,b.id);e.dataTransfer.effectAllowed='move'}}><GripVertical/></button>
          <button title="Параметры блока" className={expanded?'on':''} onClick={()=>setView({focusBlock:expanded?'':b.id})}><Settings2/></button>
          <button title="Выше" disabled={!i} onClick={()=>shift(-1)}><ArrowUp/></button>
          <button title="Ниже" disabled={i===siblings.length-1} onClick={()=>shift(1)}><ArrowDown/></button>
          <button title="Дублировать блок" onClick={()=>commit([...blocks,...copyTree(blocks,b.id)],'Копия блока')}><Copy/></button>
          <button title="Убрать блок с вложениями" onClick={()=>{const ids=subtree(blocks,b.id);commit(blocks.filter(x=>!ids.has(x.id)),'Убрать блок')}}><Trash2/></button>
        </div>}
        {b.type!=='heading'&&<div className="cb-caption"><strong>{label}</strong>
          {n&&!independent.has(b.type)&&b.type!=='identity'&&<button title="Выбрать цель" onClick={()=>p.select(n.id)}>{n.name}</button>}
        </div>}
        {expanded&&<Settings {...{p,b,blocks,change:replace}}/>}
        {b.type==='group'?<>
          {edit&&<div className="cb-drop" onDrop={e=>drop(e,b,true)}>Перенести внутрь · {label}</div>}
          {grid(b.id)}
        </>:<Contents key={n?.id} {...{p,b,n}}/>}
      </article>
    })}</div>
  }
  return <div className={edit?"scroll cb editing":"scroll cb playing"} ref={root} data-surface={deck?'deck':'sheet'} onScroll={e=>setView({composeScroll:e.currentTarget.scrollTop})}
    onDragOver={e=>e.preventDefault()} onDrop={e=>drop(e)}>
    <div className="cb-head">
      <select className="grow" aria-label={deck?'Пульт':'Шаблон листа'} value={t.id} onChange={e=>setView({sheet:e.target.value,focusBlock:'',edit:false,composeScroll:0})}>
        {(templates.length?templates:[t]).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <button className={edit?'primary':''} title={edit?'Завершить настройку':'Настроить'} onClick={()=>setView({edit:!edit,focusBlock:''})}>
        {edit?<Check/>:<SlidersHorizontal/>}{edit?'Готово':'Настроить'}</button>
    <Target p={p} n={w.nodes[base]}/>
    </div>
    {edit&&<div className="cb-catalog">
      <div className="line wrap">
        <input placeholder="Название представления" className="grow" value={v.newName??''} maxLength={150} onChange={e=>setView({newName:e.target.value})}/>
        <button onClick={()=>make(false)}><Plus/>С нуля</button>
        <button onClick={()=>make(true)}><Copy/>Копия</button>
        <button disabled={!v.newName?.trim()} onClick={()=>{if(p.dispatch({type:'sheet',sheet:{...t,name:v.newName.trim()}},'Название представления'))setView({newName:''})}}>Переименовать</button>
      </div>
      <small>Изменения общие для «{t.name}». Для независимой версии создайте копию. Перетащите объект на блок для привязки.</small>
      <div className="cb-options">{(Object.keys(catalog) as BlockType[]).map(k=><button key={k} data-add={k} onClick={()=>add(k)}>{catalog[k]}</button>)}</div>
    </div>}
    {!edit&&blocks.length?<div className="cb-work">
      <Nested owner={p.pid} slot={'template-'+t.id} scope="composition"
       seed={(_,init)=>{init('blocks')}}
       parts={{blocks:local=><BlockSet p={local} blocks={blocks} render={only=>grid(undefined,only)}/>}}
       fallback={grid()}/>
    </div>:blocks.length?grid():<p className="pad dim">{edit?'Выберите первый блок выше.':'Пустое представление. Нажмите «Настроить».'}</p>}
  </div>
}
export function Sheet(p:PanelProps){return <Composer p={p} deck={false}/>}
export function Deck(p:PanelProps){return <Composer p={p} deck/>}
