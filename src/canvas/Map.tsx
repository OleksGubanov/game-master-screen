import {Nested} from '../workspace/bridge'
import {useMemo,useRef,useState} from 'react'
import {Stage,Layer,Shape,Circle,Line,Group,Rect} from 'react-konva'
import {Pencil,MousePointer2,Hand,UserPlus,MapPinPlus,DoorOpen,Brush,Eraser,Pentagon,PenTool,Magnet,Monitor,Plus,Eye,Check,X} from 'lucide-react'
import {dropped,type PanelProps} from '../panel'
import {entity} from '../domain/project'
import {id,kinds,type Entity,type Command} from '../domain/types'
import {makeMap,makeZone,zoneOf,publishable,type MapData,type ZoneData,type Portal} from './model'
import {MapPanel,type LayerKey} from './MapPanel'
import {brush,clamp,distance,editMask,polygon,position,worldPoint,type XY,type Camera} from './geometry'
import {mapScene,physical,type Marker} from './projection'
import {paintMap,exportMap} from './paint'
import {Options,requireImages,useBoard,usePictures} from './shared'

const tools={
  pick:[MousePointer2,'Выбор · Shift для группы'],pan:[Hand,'Панорама · средняя кнопка'],
  place:[UserPlus,'Разместить объект'],point:[MapPinPlus,'Точка интереса'],door:[DoorOpen,'Новый проход'],
  ink:[Pencil,'Нарисовать линию · I'],cover:[Brush,'Закрыть туманом'],reveal:[Eraser,'Открыть область'],poly:[Pentagon,'Контур тумана'],edit:[PenTool,'Вершины тумана']
} as const
type Tool=keyof typeof tools
type Pick={screen:XY,point:XY,kind:'place'|'point'|'door'|'new'}
type Stroke={
  start:XY,screen:XY,camera:Camera,mode:'pan'|'ink'|'cover'|'reveal'|'drag'|'edit',
  marker?:Marker,vertex?:[number,number,number],map:MapData,zone:ZoneData
}
function createMap(p:PanelProps,zone?:string,existing?:Entity) {
  const area=zone?p.world.nodes[zone]:entity('zone','Новая зона',{canvas:makeZone()})
  const canvas=makeMap(area.id,existing?.image)
  const e=existing??entity('map','Карта · '+area.name,{canvas})
  const commands:Command[]=[]
  if(!zone) commands.push({type:'create',node:area})
  commands.push(existing?{type:'patch',id:e.id,patch:{canvas}}:{type:'create',node:e})
  if(p.dispatch({type:'batch',commands},'Подготовить карту')) {
    p.select(e.id)
    p.setView({target:e.id,camera:null,selection:[],door:null,player:false,tool:'pick'})
  }
}
export function MapEditor(p:PanelProps) {
  const list=Object.values(p.world.nodes).filter(e=>!e.archived && e.kind==='map')
  const e=list.find(n=>n.id===p.view.target)??list[0]
  const zones=Object.values(p.world.nodes).filter(n=>!n.archived&&n.kind==='zone')
  function select(target:string) {
    p.setView({target,camera:null,selection:[],door:null,player:false})
    p.select(target)
  }
  const chooser=<select aria-label="Карта" value={e?.id??''} onChange={ev=>select(ev.target.value)}><Options list={list}/></select>
  if(e?.canvas?.type==='map') {
    const z=zoneOf(p.world,e.canvas.zone)
    if(z) return <MapHost p={p} e={e} c={e.canvas} z={z} chooser={chooser}/>
  }
  return <div className="gms-canvas cv-empty">
    {e&&chooser}
    <b>{e?'Выберите пространство карты':'Создайте первую карту'}</b>
    <button onClick={()=>createMap(p,undefined,e)}><Plus/>Новая зона</button>
    {zones.map(n=><button key={n.id} onClick={()=>createMap(p,n.id,e)}>{n.name}</button>)}
  </div>
}
function mapActions(p:PanelProps,e:Entity,c:MapData,z:ZoneData,player:boolean){
  const {world:w,view}=p
  const layers=Object.fromEntries(c.layers.map(l=>[l.kind,l]))
  function editable(kind:LayerKey) { return !player && !!layers[kind].visible && !layers[kind].locked }
  const door=z.portals.find(d=>d.id===view.door)
  const ids:string[]=Array.isArray(view.selection)?view.selection:[]
  const selected=ids.map(key=>w.nodes[key]).filter(n=>n&&physical(n)&&n.address&&'zone' in n.address&&n.address.zone===c.zone)
  const items=Object.values(w.nodes).filter(n=>!n.archived)
  function update(patch:Partial<MapData>,label='Оформление карты') {p.patch(e.id,{canvas:{...c,...patch}},label)}
  function zone(patch:Partial<ZoneData>,label='Изменить зону') {p.patch(c.zone,{canvas:{...z,...patch}},label)}
  function changeDoor(patch:Partial<Portal>) {
    if(door && editable('portals')) zone({portals:z.portals.map(d=>d.id===door.id?{...d,...patch}:d)},'Изменить проход')
  }
  return {editable,door,ids,selected,items,update,zone,changeDoor}
}
type BoardProps={p:PanelProps,e:Entity,c:MapData,z:ZoneData,chooser:React.ReactNode}
function MapHost(props:BoardProps){
 const {p,e,c,z}=props,ctx=mapActions(p,e,c,z,false)
 const single=<Board key={e.id} {...props} solo/>
 if(p.view.tools===false||p.view.player&&publishable(p.world,e))return single
 function side(section:'objects'|'layers'|'zone',local:PanelProps){
   return <div className="gms-canvas map-side">
    <MapPanel {...ctx} p={p} e={e} c={c} z={z} section={section} local={local} chooseDoor={id=>p.setView({door:id})}/>
   </div>
 }
 function stage(local:PanelProps){
   const inMap=local.view.mapId===e.id
   const view={...p.view,...(inMap?{camera:local.view.camera}:{})}
   const setView:PanelProps['setView']=patch=>{
     if('camera'in patch&&!('target'in patch)){
       local.setView({mapId:e.id,camera:patch.camera})
       const {camera,...rest}=patch
       if(Object.keys(rest).length)p.setView(rest)
     }else p.setView(patch)
   }
   return <Board {...props} key={e.id} p={{...p,view,setView}}/>
 }
 return <Nested owner={p.pid} slot="map" scope="map" fallback={<Board {...props} key={e.id} legacy/>}
    parts={{stage,objects:q=>side('objects',q),layers:q=>side('layers',q),zone:q=>side('zone',q)}}
    seed={(api,add)=>{
      const board=add('stage')
      const tools=add('objects',board,api.width>=540?'right':'within',Math.min(274,Math.max(216,Math.floor(api.width*.3))),undefined,api.width<540)
      add('layers',tools,'within',undefined,undefined,true)
      add('zone',tools,'within',undefined,undefined,true)
      api.getPanel(board)?.api.setActive()
    }}/>
}
function Board({p,e,c,z,chooser,legacy}:BoardProps&{legacy?:boolean,solo?:boolean}) {
  const {world:w,view,setView,notify}=p
  const board=useBoard(p,z.width,z.height)
  const {camera,ref,box}=board
  const tool:Tool=Object.hasOwn(tools,String(view.tool))?view.tool:'pick'
  const snap=view.snap!==false
  const radius:number=view.radius??z.cell
  const [pick,picker]=useState<Pick>()
  const [query,filter]=useState('')
  const [cursor,hover]=useState<XY>()
  const [trail,outline]=useState<XY[]>([])
  const [ghost,ghostAt]=useState<XY>()
  const [placing,placeSize]=useState<number>()
  const stroke=useRef<Stroke|null>(null)
  const [clear,erase]=useState(false)
  const canShow=publishable(w,e)
  const player=!!view.player && canShow
  const scene=useMemo(()=>mapScene(w,e,player),[w,e,player])
  const images=usePictures(p,[scene.background,...scene.markers.map(m=>m.image)])
  const {editable,door,ids,selected,items,update,zone,changeDoor}=mapActions(p,e,c,z,player)
  function preview() {
    try {
      const source=mapScene(w,e,true)
      requireImages(images,[source.background,...source.markers.map(m=>m.image)])
      p.preview(exportMap(source,images),e.id)
    } catch(err){notify(String(err))}
  }
  function cancel() {
    picker(undefined);outline([]);ghostAt(undefined);placeSize(undefined);stroke.current=null
  }
  function pop(kind:Pick['kind'],screen:XY,point:XY) {
    cancel();filter('');picker({kind,screen,point})
  }
  function validLayer(kind:LayerKey) {
    if(editable(kind)) return true
    notify('Слой скрыт или заблокирован')
    return false
  }
  function place(n:Entity,point:XY,create=false) {
    if(!physical(n) || !validLayer(n.kind==='point'?'points':'tokens')) return
    try {
      const to={zone:c.zone,...position(z,point,n.size,snap)}
      const cmd:Command=create?{type:'create',node:{...n,address:to}}:{type:'move',ids:[n.id],to}
      if(p.dispatch(cmd,'Разместить · '+n.name)) {
        setView({selection:[n.id],door:null})
        p.select(n.id);cancel()
      }
    } catch(err){notify(String(err))}
  }
  function newDoor(dst:Entity,point:XY) {
    if(!validLayer('portals')) return
    if(z.cell*.74>Math.min(z.width,z.height)) return notify('Уменьшите клетку для размещения прохода')
    const target=zoneOf(w,dst.id)!
    const d:Portal={id:id(),name:dst.name.slice(0,200),...position(z,point,.74,snap),to:dst.id,tx:target.width/2,ty:target.height/2,
      open:false,visible:false,discovered:false}
    zone({portals:[...z.portals,d]},'Создать проход')
    setView({door:d.id,tools:true});cancel()
  }
  function drop(ev:React.DragEvent) {
    ev.preventDefault();ev.stopPropagation();cancel()
    if(player) return
    const n=w.nodes[dropped(ev)]
    if(!n||n.archived) return
    if(n.kind==='asset' && n.file?.mime.startsWith('image/')) {
      if(validLayer('background')) update({background:n.id},'Фон карты')
    } else if(n.kind==='zone') newDoor(n,at(ev))
    else if(physical(n)) place(n,at(ev))
    else notify('Перетащите персонажа, предмет, точку, зону или изображение')
  }
  function commitPolygon() {
    if(!validLayer('fog')) return
    try {update({fog:editMask(z,c.fog,[polygon(trail)],clear)},'Контур тумана');cancel()}
    catch(err){notify(String(err))}
  }
  function relative(ev:React.MouseEvent):XY {
    const rect=ref.current!.getBoundingClientRect()
    return {x:ev.clientX-rect.left,y:ev.clientY-rect.top}
  }
  function at(ev:React.MouseEvent) {return worldPoint(relative(ev),camera)}
  function bounded(a:XY) {return {x:clamp(a.x,0,z.width),y:clamp(a.y,0,z.height)}}
  function hit(q:XY) {
    for(const kind of [...scene.order].reverse()) {
      const m=[...scene.markers].reverse().find(m=>m.kind===kind && distance(m,q)<=m.r)
      if(m) return m
    }
  }
  function pointerDown(ev:React.PointerEvent) {
    if(!ev.isPrimary) return
    ref.current!.focus()
    const screen=relative(ev),point=at(ev)
    const begin=(mode:Stroke['mode'],extra:Partial<Stroke>={})=>{
      ev.currentTarget.setPointerCapture(ev.pointerId)
      stroke.current={mode,screen,start:point,camera,map:c,zone:z,...extra}
    }
    picker(undefined)
    if(player || ev.button===1 || tool==='pan') return begin('pan')
    if(ev.button===2) return pop('place',screen,bounded(point))
    if(distance(bounded(point),point)>0) return begin('pan')
    if(tool==='place'||tool==='point'||tool==='door') return pop(tool,screen,point)
    if(tool==='ink'){outline([point]);return begin('ink')}
    if(tool==='poly'||tool==='cover'||tool==='reveal'||tool==='edit') {
      if(!validLayer('fog')) return
      if(tool==='poly') {outline([...trail,point]);return}
      if(tool==='edit') {
        for(const [i,poly] of c.fog.entries()) for(const [j,ring] of poly.entries()) {
          const k=ring.findIndex(([x,y])=>distance(point,{x,y})*camera.zoom<=9)
          if(k!==-1) return begin('edit',{vertex:[i,j,k]})
        }
        return
      }
      outline([point]);begin(tool);return
    }
    const marker=hit(point)
    if(!marker || !marker.id) {setView({selection:[],door:null});begin('pan');return}
    const k=marker.id
    if(marker.kind==='portals') setView({door:k,tools:true})
    else {
      const group=ev.shiftKey||ev.ctrlKey||ev.metaKey
      const selection=group?(ids.includes(k)?ids.filter(a=>a!==k):[k,...ids]):ids.includes(k)?ids:[k]
      setView({selection,door:null})
      p.select(k)
      if(group) return
    }
    if(editable(marker.kind) && 2*marker.r<=Math.min(z.width,z.height)+1e-6) begin('drag',{marker})
  }
  function dragPoint(s:Stroke,point:XY) {
    const m=s.marker!
    return position(z,{x:m.x+point.x-s.start.x,y:m.y+point.y-s.start.y},m.r*2/z.cell,snap)
  }
  function pointerMove(ev:React.PointerEvent) {
    const s=stroke.current
    const q=at(ev)
    hover(q)
    if(!s) return
    if(s.mode==='pan') {
      const pos=relative(ev)
      board.move({...s.camera,x:s.camera.x+pos.x-s.screen.x,y:s.camera.y+pos.y-s.screen.y})
    } else if(s.mode==='drag') ghostAt(dragPoint(s,q))
    else if(s.mode==='edit') ghostAt(bounded(q))
    else if(!trail.length || distance(trail.at(-1)!,q)>(s.mode==='ink'?2/camera.zoom:Math.max(1,radius*.15))) outline([...trail,bounded(q)])
  }
  function pointerUp(ev:React.PointerEvent) {
    const s=stroke.current
    if(!s) return
    stroke.current=null
    if(s.mode==='pan') return
    const q=bounded(at(ev))
    try {
      if(s.map!==c||s.zone!==z) return notify('Карта изменилась, повторите действие')
      if(s.mode==='ink'){
        if(!player&&trail.length)update({ink:[...c.ink??[],{visible:!!view.sharedInk,points:[...trail,q].map(a=>[a.x,a.y] as [number,number])}]},'Линия на карте')
      }else if(s.mode==='drag') {
        if(distance(s.screen,relative(ev))<3||!s.marker?.id||!editable(s.marker.kind)) return
        const pos=dragPoint(s,q)
        if(s.marker.kind==='portals') changeDoor(pos)
        else {
          const n=w.nodes[s.marker.id]
          const prev=n.address
          if(!prev||!('zone' in prev)||prev.zone!==c.zone||distance(prev,s.marker)>1e-5) return notify('Объект уже перемещён')
          const moving=ids.includes(n.id)?selected:[n]
          if(moving.some(x=>!editable(x.kind==='point'?'points':'tokens')))return notify('Слой скрыт или заблокирован')
          const commands:Command[]=moving.map(x=>{
            const a=x.address as {zone:string,x:number,y:number}
            return {type:'move',ids:[x.id],to:{zone:c.zone,x:a.x+pos.x-prev.x,y:a.y+pos.y-prev.y}}
          })
          p.dispatch(commands.length===1?commands[0]:{type:'batch',commands},'Передвинуть · '+moving.length)
        }
      } else if(s.mode==='edit'&&s.vertex&&editable('fog')) {
        const [i,j,k]=s.vertex
        const fog=structuredClone(c.fog)
        const ring=fog[i][j]
        ring[k]=[q.x,q.y]
        if(k===0) ring[ring.length-1]=[q.x,q.y]
        update({fog:editMask(z,[],fog,false)},'Вершина маски')
      } else if(editable('fog')) {
        const points=trail.length?[...trail]:[s.start]
        if(distance(points.at(-1)!,q)>1) points.push(q)
        update({fog:editMask(z,c.fog,brush(points,radius),s.mode==='reveal')},s.mode==='reveal'?'Рассеять туман':'Закрыть туманом')
      }
    } catch(err){notify(String(err))}
    finally {cancel()}
  }
  function keydown(ev:React.KeyboardEvent) {
    if(ev.target!==ref.current) return
    if(ev.key==='Escape'){cancel();setView({selection:[],door:null})}
    const keys:Record<string,Tool>={KeyV:'pick',KeyI:'ink',KeyH:'pan',KeyB:'cover',KeyR:'reveal',KeyP:'point'}
    if(!player&&!ev.ctrlKey&&!ev.altKey&&!ev.metaKey&&keys[ev.code]){cancel();setView({tool:keys[ev.code]})}
    if(ev.key==='Enter'&&tool==='poly') commitPolygon()
    if(ev.key==='Backspace'&&tool==='poly') outline(trail.slice(0,-1))
    if(ev.key==='Home') board.move(null)
    if(ev.code==='KeyN'&&!ev.ctrlKey) setView({tools:view.tools===false})
    if(ev.key==='Delete'&&selected.length&&!player&&selected.every(n=>editable(n.kind==='point'?'points':'tokens')))
      p.dispatch({type:'move',ids:selected.map(n=>n.id),to:null},'Снять с карты')
  }
  const indicator=stroke.current?.marker
  const hint=player?'Просмотр игроков':tool==='poly'?'Enter · готово     Esc · отменить':tool==='pick'?'ПКМ · добавить     Shift · группа':tools[tool][1]
  const matching=items.filter(n=>(pick?.kind==='door'||pick?.kind==='new'?n.kind==='zone':pick?.kind==='point'?n.kind==='point':physical(n))&&
    n.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  const hoverPlace=(n:Entity)=>{
    if(pick&&physical(n)) {
      try {ghostAt(position(z,pick.point,n.size,snap));placeSize(n.size)}catch{ghostAt(undefined)}
    }
  }
  return <div className="gms-canvas" data-canvas="map">
    <div className="cv-bar">{chooser}
      <button title="Создать карту" onClick={()=>pop('new',{x:6,y:4},{x:0,y:0})}><Plus/></button>
      <button title="Свойства карты" onClick={()=>p.open('inspector',e.id)}>Свойства</button>
      <button title="Привязка к сетке" aria-pressed={snap} onClick={()=>setView({snap:!snap})}><Magnet/></button>
      {board.controls}
      <button title="Вид игроков" disabled={!canShow} aria-pressed={player} onClick={()=>{cancel();setView({player:!player})}}><Eye/></button>
      <button title="Подготовить кадр для экрана игроков" onClick={preview}><Monitor/>Кадр</button>
    </div>
    {!player&&tool==='ink'&&<div className="cv-bar">
      <label><input type="checkbox" checked={!!view.sharedInk} onChange={ev=>setView({sharedInk:ev.target.checked})}/>Новые линии видны игрокам</label>
      <button disabled={!c.ink?.length} onClick={()=>update({ink:c.ink?.slice(0,-1)},'Убрать линию')}>Убрать последнюю</button>
    </div>}
    {!player&&tool==='poly'&&<div className="cv-bar">
      <label><input type="checkbox" checked={clear} onChange={()=>erase(!clear)}/>Рассеять туман</label>
      <button disabled={trail.length<3} onClick={commitPolygon}><Check/>Завершить</button>
      <button onClick={cancel}><X/>Сбросить</button>
    </div>}
    <div className="cv-work">
      {!player&&<div className="cv-shelf">
        {(Object.keys(tools) as Tool[]).map(k=>{
          const [Icon,title]=tools[k]
          return <button key={k} title={title} aria-label={title} aria-pressed={tool===k} onClick={()=>{cancel();setView({tool:k})}}><Icon/></button>
        })}
      </div>}
      <div className="cv-board" ref={ref} data-tool={player?'pan':tool} tabIndex={0} onKeyDown={keydown}
        onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={cancel}
        onPointerLeave={()=>hover(undefined)} onWheel={board.wheel} onContextMenu={ev=>ev.preventDefault()}
        onDragOver={ev=>{ev.preventDefault();ev.stopPropagation()}} onDrop={drop}>
        <Stage {...box}>
          <Layer listening={false}>
            <Group x={camera.x} y={camera.y} scaleX={camera.zoom} scaleY={camera.zoom}>
              <Shape sceneFunc={ctx=>paintMap(ctx._context,scene,images,camera.zoom)}/>
              <Rect width={z.width} height={z.height} stroke="#566775" strokeWidth={1/camera.zoom}/>
              {!player&&<>
                {scene.markers.filter(m=>m.id&&(ids.includes(m.id)||door?.id===m.id)).map(m=>
                  <Circle key={m.id} x={m.x} y={m.y} radius={m.r+3/camera.zoom} stroke="#5fd4bf" strokeWidth={2/camera.zoom}/>)}
                {ghost&&<Circle {...ghost} radius={indicator?.r??(placing?placing*z.cell/2:6/camera.zoom)} stroke="#82eeda" strokeWidth={2/camera.zoom} fill="#5fd4bf4d"/>}
                {(tool==='cover'||tool==='reveal')&&cursor&&<Circle {...cursor} radius={radius} stroke="#d3e6f9" strokeWidth={1/camera.zoom}/>}
                {!!trail.length&&<Line points={[...trail,...(cursor?[cursor]:[])].flatMap(p=>[p.x,p.y])} stroke={tool==='cover'?'#0e1726':'#5fd4bf'}
                  lineJoin="round" lineCap="round" opacity={.57} strokeWidth={tool==='ink'||tool==='poly'?3/camera.zoom:radius*2}/>}
                {tool==='edit'&&editable('fog')&&c.fog.flat(1).map((ring,i)=>ring.slice(1).map(([x,y],j)=>
                  <Circle key={i+'-'+j} x={x} y={y} radius={4/camera.zoom} fill="#5fd4bf"/>))}
              </>}
            </Group>
          </Layer>
        </Stage>
        {pick&&<div className="cv-popup" onPointerDown={ev=>ev.stopPropagation()} onWheel={ev=>ev.stopPropagation()}
          onKeyDown={ev=>{if(ev.key==='Escape') cancel()}}
          style={{left:Math.max(2,Math.min(pick.screen.x+8,box.width-228)),top:Math.max(2,Math.min(pick.screen.y+8,box.height-262))}}>
          <div className="cv-title"><b>{pick.kind==='new'?'Карта зоны':pick.kind==='door'?'Перейти в зону':'Разместить в точке'}</b>
            <button onClick={cancel}><X/></button></div>
          <input autoFocus value={query} onChange={e=>filter(e.target.value)} placeholder="Найти или ввести имя"/>
          {pick.kind==='new'?<button onClick={()=>{createMap(p);cancel()}}><Plus/>Новая зона</button>:
            pick.kind!=='door'&&<div className="cv-row">
              {(['point','person'] as const).map(kind=> <button key={kind} onClick={()=>place(entity(kind,query.trim()||kinds[kind]),pick.point,true)}><Plus/>{kinds[kind]}</button>)}
            </div>}
          {matching.map(n=><button className="cv-option" key={n.id} onMouseEnter={()=>hoverPlace(n)}
            onClick={()=>pick.kind==='new'?(createMap(p,n.id),cancel()):pick.kind==='door'?newDoor(n,pick.point):place(n,pick.point)}>
            {n.name}<small>{n.address?'Перенести':kinds[n.kind]}</small>
          </button>)}
        </div>}
      </div>
      {legacy&&view.tools!==false&&!player&&<MapPanel p={p} e={e} c={c} z={z} selected={selected} door={door} update={update} zone={zone}
        changeDoor={changeDoor} chooseDoor={id=>setView({door:id})} editable={editable}/>}
    </div>
    <div className="cv-status"><span>{w.nodes[c.zone].name} · {hint}</span>
      {cursor&&<span>{Math.round(cursor.x)}, {Math.round(cursor.y)}</span>}</div>
  </div>
}
