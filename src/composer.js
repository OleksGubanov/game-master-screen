'use strict'
// Редактор и опубликованная схема независимы. В документ игроков попадают только разрешённые источники.
const audienceTypes={
 air:['Эфир','tv'],cast:['Участники','people'],image:['Изображение','layers'],video:['Видео без звука','film'],
 map:['Карта','map'],portrait:['Портрет','sheet'],blank:['Затемнение','hide']
}
function readScreen(value,depth=0,seen=new Set()){
 if(!value||depth>7)return {type:'blank'}
 if(value.axis)return zonePair(value.axis==='x'?'x':'y',readScreen(value.a,depth+1,seen),readScreen(value.b,depth+1,seen),clamp(value.ratio,.05,.95))
 const type=Object.hasOwn(audienceTypes,value.type)?value.type:'blank'
 if(['air','cast'].includes(type)&&seen.has(type))return {type:'blank'}
 seen.add(type)
 return {type,asset:safe(value.asset)?value.asset:'',fill:!!value.fill,locked:!!value.locked}
}
const screenDraft=()=>sceneInfo().screen16??=zonePair('x',{type:'air'},{type:'cast'},.8)
function composerUI(){
 return `<div class="compose16"><div class="bar"><b>Черновик · ${esc(d.book[s.page].title)}</b>
 <select aria-label="Макет игроков"><option value="">Выбрать макет…</option>
 <option value="one">Одна область</option><option value="cast">Эфир и отряд</option><option value="pair">Два кадра</option>
 <option value="story">Эфир и два плана</option></select>
 ${btn('Показать макет игрокам','applyScreen16()','tiny primary')}</div>
 <div class="preview16"></div><div class="stash16" aria-label="Отложенные окна игроков"></div><div class="bar">
 ${btn('Вернуть обычный показ','stopScreen16()','tiny')}
 ${btn('Настроить дисплей','screenMenu()','tiny')}</div>
 <details><summary>Как собрать макет</summary><small>Выберите источник слева в заголовке области. Наведите на область и выберите разделение вправо или вниз. Меню справа меняет заполнение. Перетащите заголовок на соседнюю область для обмена или за пределы макета для открепления. Правки увидят игроки после нажатия «Показать макет игрокам».</small></details></div>`
}
function saveScreen16(value){
 sceneInfo().screen16=value;save()
 for(const root of document.querySelectorAll('.compose16'))mountComposer(root.parentElement)
}
function mountComposer(panel){
 const root=panel.querySelector('.compose16'),preview=root.querySelector('.preview16'),tree=screenDraft()
 const select=root.querySelector('select'),stash=root.querySelector('.stash16')
 const detached=sceneInfo().loose16??=[]
 select.onchange=()=>{
  const air={type:'air'},blank={type:'blank'}
  const map={one:air,cast:zonePair('x',air,{type:'cast'},.8),pair:zonePair('x',air,blank),
   story:zonePair('x',air,zonePair('y',blank,{type:'blank'}),.64)}
  if(Object.hasOwn(map,select.value)){detached.length=0;saveScreen16(map[select.value])}
  select.value=''
 }
 preview.style.aspectRatio=panelState()?win.innerWidth+'/'+Math.max(1,win.innerHeight):'16/9'
 const key=JSON.stringify([tree,detached,mixer.items.map(v=>v.id),s.page])
 if(preview.signature===key&&preview.tree===tree){refreshDraft(preview);return}
 preview.tree=tree
 preview.signature=key
 const nodes=zoneLeaves(tree)
 function rejoin(n,target=tree,axis='x',first=false){
  detached.splice(detached.indexOf(n),1)
  const replacement=target.type==='blank'?n:zonePair(axis,first?n:target,first?target:n)
  saveScreen16(zoneReplace(tree,target,replacement))
 }
 function dragSource(handle,n,loose){
  handle.onpointerdown=e=>{
   if(e.button||n.locked||cancelResize)return
   e.preventDefault();handle.setPointerCapture(e.pointerId)
   const hint=document.createElement('div')
   hint.className='hintPanel16';hint.hidden=true;document.body.append(hint)
   let dest,axis,first,moved,away
   handle.onpointermove=v=>{
    if(Math.hypot(v.clientX-e.clientX,v.clientY-e.clientY)<6)return
    moved=true
    const el=document.elementFromPoint(v.clientX,v.clientY)
    const cell=el?.closest('[data-player]')
    away=!preview.contains(el)
    dest=!away&&cell?.node!==n&&!cell?.node?.locked?cell?.node:null
    hint.hidden=!dest&&(!away||loose)
    if(hint.hidden)return
    let x=v.clientX+6,y=v.clientY+6,width=126,height=36
    if(dest){
     const r=cell.getBoundingClientRect(),u=(v.clientX-r.x)/r.width,vv=(v.clientY-r.y)/r.height
     axis=Math.abs(vv-.5)>Math.abs(u-.5)?'y':'x'
     first=(axis==='x'?u:vv)<.5
     const split=loose&&dest.type!=='blank'
     width=split&&axis==='x'?r.width/2:r.width;height=split&&axis==='y'?r.height/2:r.height
     x=r.x+(first?0:r.width-width);y=r.y+(first?0:r.height-height)
    }
    hint.style.cssText=`left:${x}px;top:${y}px;width:${width}px;height:${height}px`
    hint.textContent=away?'Открепить':loose?'Встроить':'Обменять'
   }
   function finish(ok){
    handle.onlostpointercapture=handle.onpointerup=handle.onpointermove=cancelResize=null
    hint.remove()
    if(!ok||!moved)return
    if(away&&!loose){
     detached.push(n);return saveScreen16(zoneReplace(tree,n,null)||{type:'blank'})
    }
    if(!dest)return
    if(loose)return rejoin(n,dest,axis,first)
    const tmp={...n}
    for(const k of ['type','asset','fill']){n[k]=dest[k];dest[k]=tmp[k]}
    saveScreen16(tree)
   }
   handle.onpointerup=()=>finish(true)
   handle.onlostpointercapture=cancelResize=()=>finish(false)
  }
 }
 stash.replaceChildren()
 for(const n of detached){
  const row=document.createElement('div')
  row.innerHTML=`<span>${svg(audienceTypes[n.type][1])} ${audienceTypes[n.type][0]}</span>${iconBtn('split','Вернуть в макет','')}${iconBtn('x','Убрать из отложенных','')}`
  stash.append(row)
  dragSource(row.firstElementChild,n,true)
  row.children[1].onclick=()=>rejoin(n)
  row.lastElementChild.onclick=()=>{detached.splice(detached.indexOf(n),1);saveScreen16(tree)}
 }
 function render(n){
  const cell=document.createElement('section'),[label,icon]=audienceTypes[n.type]
  cell.dataset.player=n.type;cell.node=n
  cell.innerHTML=`<div>${iconBtn(icon,'Тип окна игроков · '+label,'')}<span>${label}</span>${iconBtn('dots','Разделить или закрыть','')}</div><div class="surface16"></div>`
  const head=cell.firstElementChild
  function choose(e){
   const menu=Object.entries(audienceTypes).map(([type,[name,symbol]])=>[name,()=>{
    if(n.locked)return toast('Сначала снимите закрепление')
    if(['image','video','portrait','map'].includes(type))return choosePublicAsset(type,node=>saveScreen16(zoneReplace(tree,n,node)))
    const old=[...nodes,...detached].find(other=>other!==n&&other.type===type)
    if(old&&['air','cast'].includes(type)){
     if(old.locked)return toast('Область закреплена')
     Object.assign(old,n)
    }
    saveScreen16(zoneReplace(tree,n,{type}))
   },type===n.type?'check':symbol])
   dockPopup(e,menu,'Окна игроков')
  }
  const split=axis=>{
    if(nodes.length+detached.length>=8)return toast('Максимум восемь областей')
    saveScreen16(zoneReplace(tree,n,zonePair(axis,n,{type:'blank'})))
   }
  const tools=document.createElement('div')
  tools.className='cellTools18'
  tools.innerHTML='<button>Источник</button><button aria-label="Разделить справа">＋ →</button><button aria-label="Разделить снизу">＋ ↓</button>'
  tools.children[0].onclick=choose
  tools.children[1].onclick=()=>split('x')
  tools.children[2].onclick=()=>split('y')
  head.after(tools)
  const settings=e=>{
   ctx7(e,[['Разделить по ширине',()=>split('x'),'split'],['Разделить по высоте',()=>split('y'),'split'],
    [n.locked?'Разрешить перемещение':'Закрепить положение',()=>{n.locked=!n.locked;saveScreen16(tree)},'lock'],
    ...(!['cast','blank'].includes(n.type)?[[n.fill?'Вписать целиком':'Заполнить область',()=>{n.fill=!n.fill;saveScreen16(tree)},'fit']]:[]),
    ...(nodes.length>1&&!n.locked?[['Закрыть область',()=>saveScreen16(zoneReplace(tree,n,null)),'x']]:[])])
  }
  head.firstElementChild.onclick=choose
  head.lastElementChild.onclick=settings
  if(n.type==='blank')cell.lastElementChild.onclick=choose
  cell.ondblclick=e=>{if(!e.target.closest('button')&&n.type!=='blank')choose(e)}
  cell.oncontextmenu=settings
  dragSource(head.querySelector('span'),n,false)
  return cell
 }
 preview.replaceChildren(zoneTree(tree,render,()=>saveScreen16(tree)))
 refreshDraft(preview)
}
function choosePublicAsset(type,callback){
 const options=libraryItems().filter(v=>type==='portrait'?['hero','npc'].includes(v.kind):v.kind===type)
 const title=audienceTypes[type][0]
 const folders=Map.groupBy(options,v=>pathOf(v.key))
 modal('choice16',title+' · файлы проекта',options.length?`
 <input type="search" aria-label="Поиск по проекту" placeholder="Найти по имени или папке" autofocus>
 <div class="sourceList17">${Array.from(folders,([path,items])=>`<section><h4>${esc(path||'Корень проекта')}</h4>
 <div class="assets16">${items.map(v=>`<button data-id="${esc(v.id)}">${v.src?`<img src="${esc(v.src)}" alt="">`:svg('film')}<span>${esc(v.name)}</span></button>`).join('')}</div></section>`).join('')}
 <p hidden role="status">Совпадений нет. Измените запрос.</p></div>`:
 `<p>В проекте пока нет материалов этого типа. ${type==='map'?'Добавьте карту в редакторе проекта.':type==='portrait'?'Добавьте персонажа в редакторе проекта.':'Добавьте файл в окне «Медиа».'}</p>`)
 if(!options.length)return
 const dialog=$('choice16')
 for(const el of dialog.querySelectorAll('[data-id]'))el.onclick=()=>{dialog.close();callback({type,asset:el.dataset.id})}
 dialog.querySelector('input').oninput=e=>{
  const query=e.target.value.trim().toLowerCase()
  for(const folder of dialog.querySelectorAll('section')){
   const match=folder.querySelector('h4').textContent.toLowerCase().includes(query)
   for(const b of folder.querySelectorAll('button'))b.hidden=!match&&!b.textContent.toLowerCase().includes(query)
   folder.hidden=!folder.querySelector('button:not([hidden])')
  }
  dialog.querySelector('.sourceList17 [role=status]').hidden=!!dialog.querySelector('section:not([hidden])')
 }
}
function publicAsset(n){
 if(n.type==='map'&&Object.hasOwn(d.m,n.asset))return {src:mapFrame(n.asset).src}
 if(n.type==='portrait'&&Object.hasOwn(d.h,n.asset))return {src:d.h[n.asset].pic.url}
 const v=mediaEntry(n.asset)
 if(v&&v.kind===n.type&&['image','video'].includes(n.type))return {src:v.url,video:v.kind==='video'}
}
function surfaceAsset(el,n){
 if(n.type==='map'&&d.m[n.asset]){
  const key=JSON.stringify([n.asset,s.boards[n.asset],mapInfo(n.asset).tokens,mapInfo(n.asset).art18,s.cargo,d.m[n.asset].points])
  if(el.stamp===key&&el.firstElementChild)return
  el.stamp=key
 }
 const asset=publicAsset(n)
 if(!asset){el.replaceChildren();return}
 if(el.firstElementChild?.src===asset.src)return
 const media=el.ownerDocument.createElement(asset.video?'video':'img')
 media.style.cssText=`display:block;width:100%;height:100%;object-fit:${n.fill?'cover':'contain'}`
 if(asset.video){media.muted=true;media.loop=true;media.autoplay=true;media.playsInline=true}
 media.src=asset.src;el.replaceChildren(media)
}
function refreshDraft(preview){
 for(const cell of preview.querySelectorAll('[data-player]')){
  const n=cell.node,el=cell.lastElementChild,item=stage.live
  if(n.type==='air'||n.type==='cast'){
   const canvas=el.querySelector('canvas')||document.createElement('canvas')
   if(!canvas.isConnected)el.replaceChildren(canvas)
   canvas.width=Math.max(1,el.clientWidth);canvas.height=Math.max(1,el.clientHeight)
   if(n.type==='cast'){
    if(item?.cast?.length)drawPublicCast(canvas,item.cast,canvas.width,canvas.height)
   }else if(item&&panelState()){
    const source=stage.doc.getElementById('slot')
    const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height
    if(!w||!h)continue
    const frame=projectRect(canvas.width,canvas.height,w/h,item.camera?.rect,n.fill||item.kind==='map'&&dock.fillMap15)
    canvas.getContext('2d').drawImage(source,frame.left,frame.top,frame.width,frame.height)
   }
  }else if(n.type==='blank'){
   if(!el.firstChild)el.innerHTML='<button class="emptySource17">Выбрать источник</button>'
  }
  else surfaceAsset(el,n)
 }
}
function applyScreen16(){
 const tree=readScreen(screenDraft())
 if(zoneLeaves(tree).some(n=>!['blank','air','cast'].includes(n.type)&&!publicAsset(n)))return toast('Выберите доступный материал в каждой области')
 if(!panelState()&&!openOutput())return
 if(stage.button)return toast('Сначала запустите экран игроков')
 stopScreen16()
 stage.layout16=tree
 projectPlayer();screenView();watchWall(tree);toast('Макет передан игрокам')
}
function stopScreen16(){
 if(stage.layout16){
  clearPulse();stage.layout16=null;stage.preview16=null;$('liveThumb').frame=undefined
 }
 if(panelState()){
  for(const el of stage.doc.querySelectorAll('#wall16 video'))el.pause()
  stage.doc.getElementById('wall16')?.remove()
  stage.doc.getElementById('result16')?.remove()
  projectPlayer();screenView()
 }
}
function projectRect(w,h,aspect,rect,fill){
 const zoom=rect?1/Math.max(rect.w,rect.h):1
 const scale=(rect||fill?Math.max:Math.min)(w/aspect,h)*zoom
 const width=scale*aspect,height=scale
 const left=width>w?clamp(w/2-width*(rect?rect.x+rect.w/2:.5),w-width,0):(w-width)/2
 const top=height>h?clamp(h/2-height*(rect?rect.y+rect.h/2:.5),h-height,0):(h-height)/2
 return {left,top,width,height}
}
function surfaceLayout(W,H,castWidth){
 const doc=stage.doc,tree=stage.layout16
 let fill=false
 let air={x:0,y:0,w:W-castWidth,h:H},cast=castWidth?{x:W-castWidth,y:0,w:castWidth,h:H}:null
 const place=(el,r)=>{
  Object.assign(el.style,{display:r?'block':'none',left:(r?.x||0)+'px',top:(r?.y||0)+'px',width:(r?.w||0)+'px',height:(r?.h||0)+'px'})
 }
 if(tree){
  air=cast=null
  let wall=doc.getElementById('wall16')
  if(!wall){
   wall=doc.createElement('div');wall.id='wall16'
   wall.style.cssText='position:absolute;inset:0;pointer-events:none'
   doc.body.append(wall)
  }
  let index=0
  function visit(n,r){
   if(n.axis){
    const dim=n.axis==='x'?'w':'h',offset=n.axis==='x'?'x':'y',a=Math.round(r[dim]*n.ratio)
    visit(n.a,{...r,[dim]:a})
    visit(n.b,{...r,[dim]:r[dim]-a,[offset]:r[offset]+a})
   }else if(n.type==='air'){air=r;fill=n.fill}
   else if(n.type==='cast')cast=r
   else{
    let el=wall.children[index++]
    if(!el){el=doc.createElement('div');el.style.cssText='position:absolute;overflow:hidden';wall.append(el)}
    place(el,r)
    if(!el.childElementCount||n.type==='map'&&!stage.paused&&el.frame!==stage.seq)surfaceAsset(el,n)
    el.frame=stage.seq
   }
  }
  visit(tree,{x:0,y:0,w:W,h:H})
 }
 place(doc.getElementById('plane15'),air)
 place(doc.getElementById('rail15'),cast)
 return {air,cast,fill}
}

// Одна миниатюра повторяет положение источников в реальном окне, включая макеты без эфира.
function renderWall(){
 if(!stage.layout16||!panelState())return
 const doc=stage.doc,W=win.innerWidth,H=win.innerHeight
 if(!W||!H)return
 const canvas=stage.preview16??=document.createElement('canvas')
 canvas.width=440;canvas.height=clamp(Math.round(440*H/W),1,1800)
 const ctx=canvas.getContext('2d')
 ctx.scale(canvas.width/W,canvas.height/H)
 ctx.fillStyle='#000';ctx.fillRect(0,0,W,H)
 for(const el of doc.querySelectorAll('#slot,#rail15,#wall16 img,#wall16 video')){
  if(el.style.visibility==='hidden')continue
  const w=el.naturalWidth??el.videoWidth??el.width,h=el.naturalHeight??el.videoHeight??el.height
  if(!w||!h)continue
  const box=el.id==='slot'?el.parentElement:el
  const r=box.getBoundingClientRect()
  if(!r.width||!r.height)continue
  const frame=el.id==='slot'&&stage.live?.frame||el.id==='rail15'&&{left:0,top:0,width:r.width,height:r.height}||
   projectRect(r.width,r.height,w/h,null,el.style.objectFit==='cover')
  ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.width,r.height);ctx.clip()
  ctx.drawImage(el,r.x+frame.left,r.y+frame.top,frame.width,frame.height);ctx.restore()
 }
 if(canvas.parentNode!==$('liveThumb'))$('liveThumb').replaceChildren(canvas)
 for(const target of document.querySelectorAll('.wallView16,#screenBox[open] .live15 canvas')){
  target.width=canvas.width;target.height=canvas.height
  target.getContext('2d').drawImage(canvas,0,0)
 }
}
function watchWall(tree){
 if(stage.layout16!==tree||!panelState())return
 renderWall()
 setTimeout(()=>watchWall(tree),150)
}
function noAir16(){
 if(!stage.layout16||!panelState()||zoneLeaves(stage.layout16).some(n=>n.type==='air'))return false
 toast('В макете нет области «Эфир». Добавьте её или верните обычный показ.')
 return true
}
