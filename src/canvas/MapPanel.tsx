import {useState} from 'react'
import {ChevronRight,Edit3,Trash2} from 'lucide-react'
import type {Entity} from '../domain/types'
import type {PanelProps} from '../panel'
import {LayerButtons,Numeric,Options,resources,shift} from './shared'
import type {Layer,MapData,ZoneData,Portal} from './model'
import {shared,zoneOf} from './model'
import {boundary,position} from './geometry'

export type LayerKey=Layer['kind']
export const names:Record<LayerKey,string>={
  background:'Фон',grid:'Сетка',portals:'Проходы',points:'Точки',tokens:'Токены',fog:'Туман'
}
type Props={
  section?:"objects"|"layers"|"zone";local?:PanelProps;
  p:PanelProps,e:Entity,c:MapData,z:ZoneData,selected:Entity[],door?:Portal,
  update:(patch:Partial<MapData>,label?:string)=>void,zone:(patch:Partial<ZoneData>,label?:string)=>void,
  changeDoor:(patch:Partial<Portal>)=>void,chooseDoor:(id:string)=>void,editable:(kind:LayerKey)=>boolean
}
export function MapPanel({p,e,c,z,selected,door,update,zone,changeDoor,chooseDoor,editable,section,local}:Props) {
  const {world:w,view,setView,patch,notify}=p
  const [delta,amount]=useState(1)
  const tab=section??view.mapTab??'layers',setTab=(mapTab:string)=>setView({mapTab})
  const here=Object.values(w.nodes).filter(x=>!x.archived&&x.address&&'zone'in x.address&&x.address.zone===c.zone)
  const groups=[...new Set(here.map(x=>x.team||''))]
  function pick(ids:string[]){
    setView({selection:ids,door:null})
    if(ids.length)p.select(ids[0])
  }
  function reveal(value:boolean){
    if(selected.some(x=>!editable(x.kind==='point'?'points':'tokens')))return notify('Слой заблокирован или скрыт')
    p.dispatch({type:'batch',commands:selected.map(x=>({type:'patch',id:x.id,patch:{visible:value}}))},'Видимость группы · '+selected.length)
  }
  const items=Object.values(w.nodes).filter(n=>!n.archived)
  const zones=items.filter(n=>n.kind==='zone')
  const current=w.nodes[c.zone]
  const n=selected[0]
  const crop=n?.crop??(n?.image?w.nodes[n.image]?.crop:undefined)??{x:.5,y:.5,scale:1}
  const travel=(d:Portal)=>{
    const dst=zoneOf(w,d.to)
    if(!dst || !selected.length || !d.open) return
    if(selected.some(t=>!editable(t.kind==='point'?'points':'tokens'))) return notify('Слой заблокирован или скрыт')
    try {
      const commands=selected.map((t,i)=>({type:'move' as const,ids:[t.id],via:d.id,to:{zone:d.to,
        ...position(dst,{x:d.tx+(i%3)*dst.cell,y:d.ty+Math.floor(i/3)*dst.cell},t.size,false)}}))
      if(p.dispatch({type:'batch',commands},'Проход «'+d.name+'», объектов '+selected.length)) {
        const map=items.find(x=>x.canvas?.type==='map'&&x.canvas.zone===d.to)
        if(map) setView({target:map.id,camera:null,door:null,selection:selected.map(x=>x.id)})
        else notify('Переход выполнен. Для зоны пока нет карты')
      }
    } catch(err) {notify(String(err))}
  }
  function visibility(obj:Entity,label:string) {
    return <label><input type="checkbox" checked={obj.visible} onChange={()=>patch(obj.id,{visible:!obj.visible},'Видимость · '+obj.name)}/>{label}</label>
  }
  return <aside className="cv-panel">
    {(!section||section==='objects')&&<>
    <details open={!!(local??p).view.outline} onToggle={ev=>{if(ev.currentTarget.open!==!!(local??p).view.outline)(local??p).setView({outline:ev.currentTarget.open})}}>
      <summary>Объекты карты · {here.length}</summary>
      <div className="cv-row">
        <button onClick={()=>pick(here.map(x=>x.id))}>Все</button>
        <button onClick={()=>pick([])}>Снять</button>
        <button disabled={!selected.length} onClick={()=>reveal(true)}>Разрешить</button>
        <button disabled={!selected.length} onClick={()=>reveal(false)}>Скрыть</button>
      </div>
      {groups.map(team=>{
        const list=here.filter(x=>(x.team||'')===team)
        return <section key={team}>
          <button onClick={()=>pick(list.map(x=>x.id))}>{w.nodes[team]?.name||'Без отряда'} · {list.length}</button>
          {list.map(x=><label key={x.id}>
            <input type="checkbox" checked={selected.includes(x)} onChange={ev=>pick(ev.target.checked?[x.id,...selected.map(y=>y.id)]:selected.filter(y=>y!==x).map(y=>y.id))}/>
            <button title={x.name} onClick={()=>pick([x.id])}>{x.visible?'◉':'○'} {x.name}</button>
          </label>)}
        </section>
      })}
      {z.portals.map(d=><button key={d.id} onClick={()=>chooseDoor(d.id)}>↗ {d.name} · {d.open?'открыт':'закрыт'}</button>)}
    </details>
    {n&&<section>
      <div className="cv-title"><b>{n.name}{selected.length>1?' + '+(selected.length-1):''}</b>
        <button title="Свойства объекта" onClick={()=>p.open('inspector',n.id)}><Edit3/></button></div>
      <fieldset disabled={!editable(n.kind==='point'?'points':'tokens')}>
        <input aria-label="Имя объекта" key={n.id+n.name} defaultValue={n.name} onBlur={ev=>{const name=ev.target.value.trim(); if(name && name!==n.name) patch(n.id,{name})}}/>
        {visibility(n,'Виден игрокам')}
        {n.kind==='person'&&<>
          <div className="cv-title"><b>{n.hp} / {n.maxHp} HP</b><span>{n.team?w.nodes[n.team]?.name:''}</span></div>
          <div className="cv-row">
            <button title="Урон" onClick={()=>p.dispatch({type:'hp',id:n.id,delta:-delta},'Урон · '+n.name)}>−</button>
            <input type="number" min={0} value={delta||''} aria-label="Величина урона или лечения" onChange={e=>amount(Math.abs(+e.target.value))}/>
            <button title="Лечение" onClick={()=>p.dispatch({type:'hp',id:n.id,delta},'Лечение · '+n.name)}>+</button>
          </div>
        </>}
        <div className="cv-row"><Numeric label="Клетки" value={n.size} min={.1} max={100} step={.1} change={size=>patch(n.id,{size})}/>
          <Numeric label="°" value={n.rotation??0} change={rotation=>patch(n.id,{rotation})}/></div>
        <select aria-label="Портрет" value={n.image??''} onChange={ev=>patch(n.id,{image:ev.target.value||undefined,crop:undefined})}>
          <option value="">Без портрета</option><Options list={resources(p)}/>
        </select>
        {n.image&&<details><summary>Кадрирование портрета</summary>
          {(['x','y','scale'] as const).map(k=><label key={k}>{k==='scale'?'Зум':k.toUpperCase()}
            <input key={n.id+crop[k]} type="range" min={k==='scale'?1:0} max={k==='scale'?8:1} step=".01" defaultValue={crop[k]}
              onPointerUp={e=>patch(n.id,{crop:{...crop,[k]:+e.currentTarget.value}})}
              onKeyUp={e=>patch(n.id,{crop:{...crop,[k]:+e.currentTarget.value}})}/></label>)}
          <small>{n.crop?'Местный кадр персонажа':'Общий кадр ресурса'}</small>
          <div className="cv-row">
            <button disabled={!n.crop} title="Применить к токенам без местной обрезки" onClick={()=>p.dispatch({type:'batch',commands:[
              {type:'patch',id:n.image!,patch:{crop}},
              {type:'patch',id:n.id,patch:{crop:undefined}}
            ]},'Кадрирование общего портрета')}>Сделать общим</button>
            <button disabled={!n.crop} onClick={()=>patch(n.id,{crop:undefined})}>Сбросить</button>
          </div>
        </details>}
        <details><summary>Инвентарь</summary>
          {items.filter(i=>i.address && 'owner' in i.address && i.address.owner===n.id).map(i=>
            <button key={i.id} onClick={()=>p.open('inspector',i.id)}>{i.name}<ChevronRight/></button>)}
          <button onClick={()=>p.open('inspector',n.id)}>Управление</button>
        </details>
        <button disabled={selected.some(t=>!editable(t.kind==='point'?'points':'tokens'))}
          onClick={()=>p.dispatch({type:'move',ids:selected.map(t=>t.id),to:null},'Снять с карты')}>Снять с карты ({selected.length})</button>
      </fieldset>
    </section>}
    {(z.portals.length>0||door)&&<section>
      <b>Проходы зоны</b>
      {z.portals.map(d=><div className="cv-row" key={d.id}>
        <button className="cv-grow" title={d.name} aria-pressed={d.id===door?.id} onClick={()=>chooseDoor(door?.id===d.id?'':d.id)}>
          {d.open?'○':'●'} {d.name}</button>
        {n && <button disabled={!d.open} title={d.open?'Перенести выбранных':'Закрыто'} onClick={()=>travel(d)}>Перейти {selected.length}</button>}
      </div>)}
      {door&&<fieldset disabled={!editable('portals')}>
        <input key={door.id+door.name} aria-label="Название прохода" defaultValue={door.name} onBlur={ev=>{const name=ev.target.value.trim();if(name && name!==door.name) changeDoor({name})}}/>
        <select aria-label="Зона назначения" value={door.to} onChange={ev=>{
          const to=ev.target.value,dst=zoneOf(w,to)!
          changeDoor({to,tx:dst.width/2,ty:dst.height/2})
        }}><Options list={zones}/></select>
        <small>Выход в зоне назначения</small>
        <div className="cv-row">
          <Numeric label="X" value={door.tx} min={0} change={tx=>changeDoor({tx})}/>
          <Numeric label="Y" value={door.ty} min={0} change={ty=>changeDoor({ty})}/>
        </div>
        <label><input type="checkbox" checked={door.open} onChange={()=>changeDoor({open:!door.open})}/>Открыт</label>
        <label><input type="checkbox" checked={door.discovered} onChange={()=>changeDoor({discovered:!door.discovered})}/>Обнаружен</label>
        <label><input type="checkbox" checked={door.visible} onChange={()=>changeDoor({visible:!door.visible})}/>Показывать игрокам</label>
        <button onClick={()=>zone({portals:z.portals.filter(d=>d.id!==door.id)},'Убрать проход')}><Trash2/>Убрать проход</button>
      </fieldset>}
    </section>}
    </>}
    {!section&&<div className="cv-row">
      <button className="cv-grow" aria-pressed={tab==='layers'} onClick={()=>setTab('layers')}>Слои</button>
      <button className="cv-grow" aria-pressed={tab==='map'} onClick={()=>setTab('map')}>Зона и показ</button>
    </div>}
    {tab==='layers'?<>
      <section>
        {c.layers.map((l,i)=><div key={l.kind} className="cv-row cv-layer"><span>{names[l.kind]}</span>
          <LayerButtons {...l} index={i} count={c.layers.length}
            change={v=>update({layers:c.layers.map(o=>o.kind===l.kind?{...o,...v}:o)},'Слой · '+names[l.kind])}
            move={dir=>update({layers:shift(c.layers,i,dir)},'Порядок слоёв')}/>
        </div>).reverse()}
        <small>Туман всегда закрывает секреты от игроков.</small>
      </section>
      <section>
        <fieldset disabled={!editable('fog')}>
          <div className="cv-row">
            <button onClick={()=>update({fog:[boundary(z)]},'Скрыть всю карту')}>Скрыть всё</button>
            <button onClick={()=>update({fog:[]},'Открыть всю карту')}>Открыть всё</button>
          </div>
          <Numeric label="Радиус кисти" min={1} max={1024} value={view.radius??z.cell} change={radius=>setView({radius})}/>
        </fieldset>
      </section>
      <section><b>Фон</b>
        <fieldset disabled={!editable('background')}>
          <select aria-label="Фоновое изображение" value={c.background??''} onChange={ev=>update({background:ev.target.value||undefined},'Фон карты')}>
            <option value="">Без фона</option><Options list={resources(p)}/>
          </select>
          <select aria-label="Режим фона" value={c.fit} onChange={e=>update({fit:e.target.value as MapData['fit']})}>
            <option value="contain">Вписать</option><option value="cover">Заполнить</option><option value="stretch">Растянуть</option>
          </select>
          <div className="cv-row"><Numeric label="X" value={c.x} change={x=>update({x})}/><Numeric label="Y" value={c.y} change={y=>update({y})}/></div>
          <Numeric label="Масштаб" min={.01} max={100} step={.1} value={c.scale} change={scale=>update({scale})}/>
        </fieldset>
        <button onClick={()=>p.open('library')}>Библиотека</button>
      </section>
    </>:tab!=='objects'&&<section>
      <b>{current.name}</b>
      <button onClick={()=>p.open('inspector',current.id)}>Свойства зоны</button>
      <fieldset disabled={!editable('grid')}>
        <div className="cv-row">
          <Numeric label="Ш" min={1} max={16000} value={z.width} change={width=>zone({width})}/>
          <Numeric label="В" min={1} max={16000} value={z.height} change={height=>zone({height})}/>
        </div>
        <Numeric label="Клетка" min={8} max={1024} value={z.cell} change={cell=>zone({cell})}/>
        <select aria-label="Форма сетки" value={z.grid} onChange={e=>zone({grid:e.target.value as ZoneData['grid']})}>
          <option value="square">Квадраты</option><option value="pointy">Гекс · вершина</option><option value="flat">Гекс · грань</option>
        </select>
      </fieldset>
      <small>Размер и сетка общие для всех карт зоны.</small>
      {visibility(current,'Разрешить показ зоны')}
      {visibility(e,'Разрешить показ карты')}
      {c.background&&w.nodes[c.background]&&visibility(w.nodes[c.background],'Разрешить ресурс фона')}
      {c.background&&!shared(w.nodes[c.background])&&<small>Личный фон не попадёт в кадр.</small>}
    </section>}
  </aside>
}
