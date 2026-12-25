import {useLayoutEffect,useRef,useState} from 'react'
import Konva from 'konva'
import {Layer,Group,Stage,Shape,Text,Rect,Image as KImage,Transformer} from 'react-konva'
import {Copy,Download,ImagePlus,Monitor,Plus,Square,Trash2,Type,Eye,Undo2} from 'lucide-react'
import {type PanelProps,dropped} from '../panel'
import type {Entity} from '../domain/types'
import {themes,cardStyle,makeCard,newLayer,publishable,type CardData,type CardLayer} from './model'
import {cardScene} from './projection'
import {LayerButtons,Numeric,Options,requireImages,resources,shift,useBoard,usePictures} from './shared'
import type {Pictures} from './paint'
import {clamp,worldPoint,type XY} from './geometry'

const titles={title:'Заголовок',text:'Текст',image:'Рисунок',block:'Плашка'}
function frame(c:CardData,ctx:CanvasRenderingContext2D) {
  const {width:w,height:h,style:s}=c
  ctx.save()
  ctx.fillStyle=s.paper
  ctx.fillRect(0,0,w,h)
  ctx.strokeStyle=s.accent
  ctx.fillStyle=s.accent
  const d=Math.min(w,h)/31
  ctx.lineWidth=d*.12
  ctx.strokeRect(d,d,w-2*d,h-2*d)
  ctx.lineWidth=d*.04
  ctx.strokeRect(d*1.3,d*1.3,w-2.6*d,h-2.6*d)
  for(const x of [d,w-d]) for(const y of [d,h-d]) {
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(Math.PI/4)
    ctx.fillRect(-d*.3,-d*.3,d*.6,d*.6)
    ctx.restore()
  }
  ctx.restore()
}
function textConfig(l:CardLayer,c:CardData) {
  const title=l.kind==='title'
  return {width:l.width,height:l.height,text:l.text,fontSize:l.fontSize,align:l.align,lineHeight:1.28,
    fontFamily:c.style.font,fontStyle:title?'bold':'normal',fill:l.color??(title?c.style.accent:c.style.ink),
    verticalAlign:title?'middle':'top',ellipsis:true}
}
function imageConfig(l:CardLayer,image:HTMLImageElement) {
  const scale=Math.min(l.width/image.width,l.height/image.height)
  const width=image.width*scale,height=image.height*scale
  return {image,width,height,x:(l.width-width)/2,y:(l.height-height)/2}
}
// The export surface is built afresh, with the same text layout as the editor.
// Nothing from the stage (handles, private layers, selection, zoom) is serialized.
export function exportCard(c:CardData,pictures:Pictures) {
  requireImages(pictures,c.layers.filter(l=>l.kind==='image').map(l=>l.asset))
  const root=new Konva.Group()
  root.add(new Konva.Shape({sceneFunc:ctx=>frame(c,ctx._context)}))
  for(const l of c.layers) {
    if(!l.visible) continue
    const group=new Konva.Group({x:l.x,y:l.y,rotation:l.rotation})
    if(l.kind==='image') {
      const img=l.asset && pictures.get(l.asset)
      if(img) group.add(new Konva.Image(imageConfig(l,img)))
    } else if(l.kind==='block') group.add(new Konva.Rect({fill:l.color??c.style.accent,width:l.width,height:l.height}))
    else group.add(new Konva.Text(textConfig(l,c)))
    root.add(group)
  }
  try {
    return root.toDataURL({x:0,y:0,width:c.width,height:c.height,pixelRatio:1,mimeType:'image/png'})
  } finally {root.destroy()}
}
function CompositionLayer({c,l,img,active,preview,select,change}:{
  c:CardData,l:CardLayer,img?:HTMLImageElement,active:boolean,preview:boolean,
  select:()=>void,change:(patch:Partial<CardLayer>)=>void
}) {
  const group=useRef<Konva.Group>(null)
  const handles=useRef<Konva.Transformer>(null)
  const movable=!preview&&!l.locked
  useLayoutEffect(()=>{
    if(group.current && handles.current) handles.current.nodes([group.current])
  },[active,preview,l])
  function finish() {
    const g=group.current!
    const width=clamp(l.width*g.scaleX(),1,16000),height=clamp(l.height*g.scaleY(),1,16000)
    g.scale({x:1,y:1})
    change({x:g.x(),y:g.y(),rotation:g.rotation(),width,height})
  }
  return <>
    <Group ref={group} x={l.x} y={l.y} rotation={l.rotation} draggable={movable} listening={!preview}
      onMouseDown={select} onTap={select} onDragEnd={finish} onTransformEnd={finish}>
      <Rect width={l.width} height={l.height} fill={l.kind==='block'?l.color??c.style.accent:'transparent'}/>
      {l.kind==='image'?img?<KImage {...imageConfig(l,img)}/>:!preview&&
        <Text text="Выберите изображение" width={l.width} height={l.height} fontSize={20} align="center" verticalAlign="middle" fill={c.style.ink}/>
        :l.kind!=='block'&&<Text {...textConfig(l,c)}/>}
    </Group>
    {active&&movable&&<Transformer ref={handles} flipEnabled={false} keepRatio={false} borderStroke="#1b9894"
      anchorStroke="#1b9894" anchorFill="#e0ffff" anchorSize={8} rotateAnchorOffset={18} enabledAnchors={['top-left','top-center','top-right','middle-left','middle-right','bottom-left','bottom-center','bottom-right']}/>}
  </>
}
export function CardEditor(p:PanelProps) {
  const list=Object.values(p.world.nodes).filter(n=>!n.archived && n.kind==='card')
  const e=list.find(n=>n.id===p.view.target)??list[0]
  function choose(target:string) {
    p.select(target)
    p.setView({target,camera:null,layer:null,proof:false})
  }
  function create() {
    const target=p.create('card','Новая карточка',{canvas:makeCard()})
    if(target) choose(target)
  }
  if(!e) return <div className="gms-canvas cv-empty"><button onClick={create}><Plus/>Создать карточку</button></div>
  if(e.canvas?.type!=='card') return <div className="gms-canvas cv-empty">
    <button onClick={()=>p.patch(e.id,{canvas:makeCard(e.name,e.description,e.image)})}>Создать макет</button></div>
  const chooser=<>
    <select aria-label="Карточка" value={e.id} onChange={ev=>choose(ev.target.value)}><Options list={list}/></select>
    <button title="Новая карточка" onClick={create}><Plus/></button>
  </>
  return <CardBoard p={p} key={p.projectId+e.id} e={e} c={e.canvas} chooser={chooser}/>
}
function CardBoard({p,e,c,chooser}:{p:PanelProps,e:Entity,c:CardData,chooser:React.ReactNode}) {
  const {world:w,view,setView,patch,notify}=p
  const board=useBoard(p,c.width,c.height)
  const {camera,ref,box}=board
  const tab=view.cardTab??'layers',show=(cardTab:string)=>setView({cardTab})
  const proof=!!view.proof,publicAccess=publishable(w,e)
  const images=usePictures(p,c.layers.filter(l=>l.kind==='image').map(l=>l.asset))
  const all=Object.values(w.nodes).filter(n=>!n.archived && n.id!==e.id)
  const assets=resources(p)
  const selected=c.layers.find(l=>l.id===view.layer)??c.layers.at(-1)
  const recipient=c.recipient?w.nodes[c.recipient]:undefined
  const style=cardStyle(w,c)
  const draftKey=(l:CardLayer)=>'card-'+e.id+'-'+l.id
  function current(l:CardLayer):CardLayer {
    if(l.binding)return {...l,text:w.nodes[c.link??'']?.name??'Выберите связь'}
    const d=p.drafts[draftKey(l)]
    return d && typeof d.text==='string'?{...l,text:d.text}:l
  }
  const scene=proof?cardScene(w,e,publicAccess):{...c,layers:c.layers.filter(l=>l.visible).map(current),style}
  const pan=useRef<XY | undefined>(undefined)
  function update(v:Partial<CardData>,label='Карточка · '+e.name) {return patch(e.id,{canvas:{...c,...v}},label)}
  function design(v:Partial<CardData['style']>) {update({template:undefined,style:{...style,...v}},'Оформление карточки')}
  function select(l:CardLayer) {
    setView({layer:l.id})
    show('layers')
  }
  function change(l:CardLayer,v:Partial<CardLayer>) {
    return update({layers:c.layers.map(o=>o.id===l.id?{...o,...v}:o)})
  }
  function applyText(l:CardLayer,force=false) {
    const key=draftKey(l),d=p.drafts[key]
    if(!d) return
    if(d.base!==l.text&&!force) return notify('Текст изменился в другом редакторе. Выберите версию слоя')
    if(d.text===l.text || change(l,{text:d.text})) p.draft(key,null)
  }
  function add(kind:CardLayer['kind'],v:Partial<CardLayer>={}) {
    const l=newLayer(kind,{x:c.width*.1,y:c.height*.33,width:c.width*.8,height:c.height*.3,
      ...(kind==='image'&&assets[0]?{asset:assets[0].id}:{}),...v})
    if(update({layers:[...c.layers,l]},'Добавить слой')) select(l)
  }
  function send(mode:'show'|'save'|'copy') {
    try {
      if(c.layers.some(l=>p.drafts[draftKey(l)])) throw Error('Сначала примените текст слоя')
      const safe=cardScene(w,e,mode==='show'||publicAccess)
      const png=exportCard(safe,images)
      if(mode==='show') p.preview(png,e.id)
      else p.savePNG(png,(recipient?recipient.name+' — ':'')+e.name,mode==='copy')
    } catch(err){notify(String(err))}
  }
  function drop(ev:React.DragEvent) {
    ev.preventDefault();ev.stopPropagation()
    const n=w.nodes[dropped(ev)]
    if(!n||n.archived||proof||e.id===n.id) return
    if(n.kind==='asset' && n.file?.mime.startsWith('image/')) {
      const rect=ref.current!.getBoundingClientRect()
      const pt=worldPoint({x:ev.clientX-rect.left,y:ev.clientY-rect.top},camera)
      add('image',{asset:n.id,x:pt.x-c.width*.3,y:pt.y-c.height*.15,width:c.width*.6})
    } else {update({link:n.id});show('access')}
  }
  const d=selected&&p.drafts[draftKey(selected)]
  const l=selected
  return <div className="gms-canvas" data-canvas="card">
    <div className="cv-bar">
      {chooser}
      <button title="Свойства карточки" onClick={()=>p.open('inspector',e.id)}>Свойства</button>
      {board.controls}
      <button title="Предпросмотр результата" aria-pressed={proof} onClick={()=>setView({proof:!proof})}><Eye/></button>
      <button title="Копировать PNG" onClick={()=>send('copy')}><Copy/></button>
      <button title="Экспорт PNG" onClick={()=>send('save')}><Download/>PNG</button>
      <button title="Подготовить кадр для экрана игроков" disabled={!publicAccess} onClick={()=>send('show')}><Monitor/>Кадр</button>
    </div>
    <div className="cv-work">
      {!proof&&<div className="cv-shelf">
        <button title="Добавить текст" onClick={()=>add('text')}><Type/></button>
        <button title="Добавить изображение" onClick={()=>add('image')}><ImagePlus/></button>
        <button title="Добавить плашку" onClick={()=>add('block')}><Square/></button>
      </div>}
      <div className="cv-board" ref={ref} onWheel={board.wheel} onDragOver={ev=>ev.preventDefault()} onDrop={drop}
        onPointerDown={ev=>{
          if(ev.button!==1&&!proof) return
          ev.currentTarget.setPointerCapture(ev.pointerId)
          pan.current={x:ev.clientX-camera.x,y:ev.clientY-camera.y}
        }} onPointerMove={ev=>{if(pan.current)board.move({...camera,x:ev.clientX-pan.current.x,y:ev.clientY-pan.current.y})}}
        onPointerUp={()=>pan.current=undefined} onPointerCancel={()=>pan.current=undefined}>
        <Stage {...box}>
          <Layer>
            <Group x={camera.x} y={camera.y} scaleX={camera.zoom} scaleY={camera.zoom}
              clipWidth={c.width} clipHeight={c.height}>
              <Shape listening={false} sceneFunc={ctx=>frame(scene,ctx._context)}/>
              {scene.layers.map(layer=><CompositionLayer key={layer.id} c={scene} l={layer} active={l?.id===layer.id}
                preview={proof} img={layer.asset?images.get(layer.asset):undefined}
                select={()=>select(layer)} change={v=>change(layer,v)}/>)}
            </Group>
          </Layer>
        </Stage>
      </div>
      {view.tools!==false&&!proof&&<aside className="cv-panel">
        <div className="cv-row">
          <button aria-pressed={tab==='layers'} onClick={()=>show('layers')}>Слои</button>
          <button aria-pressed={tab==='design'} onClick={()=>show('design')}>Шаблон</button>
          <button aria-pressed={tab==='access'} onClick={()=>show('access')}>Доступ</button>
        </div>
        {tab==='layers'&&<>
          <section>{c.layers.map((a,i)=><div key={a.id} className="cv-row cv-layer">
            <button aria-pressed={a.id===l?.id} className="cv-grow" title={a.text} onClick={()=>select(a)}>{titles[a.kind]}</button>
            <LayerButtons {...a} index={i} count={c.layers.length}
              change={v=>change(a,v)} move={dir=>update({layers:shift(c.layers,i,dir)})}/>
          </div>).reverse()}</section>
          {l&&<section>
            <fieldset disabled={l.locked}>
              {l.kind==='image'?<>
                <select aria-label="Изображение слоя" value={l.asset??''} onChange={ev=>change(l,{asset:ev.target.value||undefined})}>
                  <option value="">Выберите изображение</option><Options list={assets}/>
                </select>
                <button onClick={()=>p.open('library')}>Библиотека</button>
              </>:l.kind!=='block'&&<>
                <label><input type="checkbox" disabled={!c.link&&!l.binding} checked={!!l.binding}
                  onChange={ev=>change(l,{binding:ev.target.checked?'name':undefined})}/>Имя связанного объекта</label>
                {l.binding&&<small>В общий кадр попадёт только разрешённое имя. Связь выбирается в «Доступ».</small>}
                <textarea readOnly={!!l.binding} key={l.id} aria-label="Текст слоя" rows={5} maxLength={16000} value={current(l).text}
                  onChange={ev=>p.draft(draftKey(l),{base:d?.base??l.text,text:ev.target.value})} onBlur={()=>applyText(l)}/>
                {d&&<div className="cv-row">
                  <button onClick={()=>applyText(l,true)}>{d.base===l.text?'Применить':'Заменить текст'}</button>
                  <button onClick={()=>p.draft(draftKey(l),null)}>Сбросить</button>
                </div>}
                <Numeric label="Шрифт" min={6} max={512} value={l.fontSize} change={fontSize=>change(l,{fontSize})}/>
                <select aria-label="Выравнивание" value={l.align} onChange={ev=>change(l,{align:ev.target.value as CardLayer['align']})}>
                  <option value="left">Слева</option><option value="center">По центру</option><option value="right">Справа</option>
                </select>
              </>}
              {l.kind!=='image'&&<div className="cv-row"><label>Цвет <input type="color"
                value={l.color??(l.kind==='text'?style.ink:style.accent)} onChange={ev=>change(l,{color:ev.target.value})}/></label>
                <button title="Из шаблона" onClick={()=>change(l,{color:undefined})}><Undo2/></button></div>}
              <div className="cv-row">
                <Numeric label="X" value={l.x} change={x=>change(l,{x})}/><Numeric label="Y" value={l.y} change={y=>change(l,{y})}/>
              </div>
              <div className="cv-row">
                <Numeric label="Ш" min={1} max={16000} value={l.width} change={width=>change(l,{width})}/>
                <Numeric label="В" min={1} max={16000} value={l.height} change={height=>change(l,{height})}/>
              </div>
              <Numeric label="Поворот °" value={l.rotation} min={-3600} max={3600} change={rotation=>change(l,{rotation})}/>
              <button onClick={()=>{if(update({layers:c.layers.filter(a=>a.id!==l.id)})) p.draft(draftKey(l),null)}}><Trash2/>Удалить слой</button>
            </fieldset>
          </section>}
        </>}
        {tab==='design'&&<section>
          <b>Общий стиль</b>
          <select aria-label="Источник стиля" value={c.template??''} onChange={ev=>update({template:ev.target.value||undefined,style:{...style}})}>
            <option value="">Собственное оформление</option>
            <Options list={all.filter(n=>n.canvas?.type==='card'&&!n.canvas.template)}/>
          </select>
          <small>Выберите другую карточку как образец. Ручная правка создаст местную копию стиля.</small>
          {Object.entries(themes).map(([name,v])=><button key={name} style={{background:v.paper,color:v.ink,fontFamily:v.font}} onClick={()=>design(v)}>{name}</button>)}
          <label>Бумага<input type="color" value={style.paper} onChange={ev=>design({paper:ev.target.value})}/></label>
          <label>Акцент<input type="color" value={style.accent} onChange={ev=>design({accent:ev.target.value})}/></label>
          <label>Текст<input type="color" value={style.ink} onChange={ev=>design({ink:ev.target.value})}/></label>
          <div className="cv-row">
            <Numeric label="Ш" min={100} max={3200} value={c.width} change={width=>update({width})}/>
            <Numeric label="В" min={100} max={3200} value={c.height} change={height=>update({height})}/>
          </div>
        </section>}
        {tab==='access'&&<section>
          <b>Выдача</b>
          <select aria-label="Доступ к карточке" value={publicAccess?'public':c.recipient??''}
            onChange={ev=>{const k=ev.target.value;patch(e.id,{visible:k==='public',canvas:{...c,recipient:k==='public'?undefined:k||undefined}},'Доступ к карточке')}}>
            <option value="">Только мастер</option><option value="public">Общая карточка</option>
            <optgroup label="Личная карточка"><Options list={all.filter(n=>n.kind==='person')}/></optgroup>
          </select>
          <small>{publicAccess?'Личные изображения исключены из PNG.':'PNG для передачи вручную. На экран игроков не выводится.'}</small>
          <b>Связанный материал</b>
          <select aria-label="Связанный материал" value={c.link??''} onChange={ev=>update({link:ev.target.value||undefined})}>
            <option value="">Не выбран</option><Options list={all}/>
          </select>
          {c.link&&<button onClick={()=>p.open('inspector',c.link)}>Открыть свойства</button>}
        </section>}
      </aside>}
    </div>
    <div className="cv-status">
      <span>{publicAccess?'Общая карточка':recipient?'Лично · '+recipient.name:'Только мастер'}{proof?' · Предпросмотр':''}</span>
      <span>{c.width} × {c.height} px</span>
    </div>
  </div>
}
