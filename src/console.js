'use strict'
// Публичный кадр рисуется из разрешённых слоёв. У мастера остаются
// названия, инструменты, скрытые токены и соседние области.
function cameraRect(area){
 const viewport=area?.querySelector('[data-local=viewport]'),board=area?.querySelector('[data-local=board]')
 if(!viewport||!board?.clientWidth)return
 const a=viewport.getBoundingClientRect(),b=board.getBoundingClientRect()
 const x=coord((a.left-b.left)/b.width),y=coord((a.top-b.top)/b.height)
 const w=coord((a.left+viewport.clientWidth-b.left)/b.width)-x
 const h=coord((a.top+viewport.clientHeight-b.top)/b.height)-y
 if(w>.01&&h>.01)return {x,y,w,h}
}
function mapFrame(id,camera){
 const cv=document.createElement('canvas')
 compose(cv,id,true)
 const b=s.boards[id]
 // Снимок общедоступного состава сохраняется вместе с кадром при паузе.
 const cast=b.rail?b.tokens.filter(t=>!t.hidden&&!secret(id,'a_'+t.id)&&!covered(id,t.x,t.y)).map(t=>({name:d.h[t.id].name,pic:d.h[t.id].pic.el})):[]
 return {src:cv.toDataURL('image/jpeg',.92),camera,cast,aspect:cv.width/cv.height}
}
function drawPublicCast(canvas,cast,width,height){
 const ratio=Math.min(2,win.devicePixelRatio||1)
 canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
 const c=canvas.getContext('2d')
 c.scale(ratio,ratio)
 c.fillStyle='#102e2d';c.fillRect(0,0,width,height)
 c.fillStyle='#f2ce95';c.font='bold 15px system-ui';c.textAlign='center'
 c.fillText('НА СЦЕНЕ · '+cast.length,width/2,26,width-12)
 const cols=Math.max(1,Math.ceil(cast.length*65/Math.max(1,height-42)))
 const w=width/cols,h=Math.min((height-40)/Math.ceil(cast.length/cols),w+24)
 const size=Math.max(1,Math.min(w-14,h-26,155))
 cast.forEach(({name,pic},i)=>{
  const x=(i%cols+.5)*w,y=39+Math.floor(i/cols)*h
  cover(c,pic,x-size/2,y,size)
  c.fillStyle='#f6efdd';c.font='bold 14px system-ui';c.fillText((i+1)+'. '+name,x,y+size+16,w-6)
 })
}
function projectPlayer(){
 if(!panelState())return
 const item=stage.live,doc=stage.doc,slot=doc.getElementById('slot'),plane=doc.getElementById('plane15'),rail=doc.getElementById('rail15')
 const map=item?.kind==='map',W=win.innerWidth,H=win.innerHeight
 if(!plane||!W||!H)return
 const rw=map&&item.cast?.length?Math.min(W*.27,clamp(W*(dock.rail15||16)/100,95,360)):0
 const {air,cast,fill}=surfaceLayout(W,H,rw)
 if(cast){
  if(item?.cast?.length)drawPublicCast(rail,item.cast,cast.w,cast.h)
  else rail.width=1
 }
 if(!air){if(item){delete item.frame;delete item.preview}return}
 if(!map){
  slot.style.width='100%';slot.style.height='100%';slot.style.objectFit=fill?'cover':'contain'
  return
 }
 const {w,h}=air
 const {left,top,width,height}=projectRect(w,h,item.aspect,item.camera?.rect,fill||dock.fillMap15)
 Object.assign(slot.style,{position:'absolute',width:width+'px',height:height+'px',left:left+'px',top:top+'px',objectFit:'fill'})
 item.frame={left,top,width,height,mapWidth:w,viewHeight:h}
 const preview=item.preview||document.createElement('canvas'),c=preview.getContext('2d')
 const views=document.querySelectorAll('.liveSide .tv,#screenBox[open] .live15')
 preview.width=Math.max(320,...Array.from(views,el=>Math.min(el.clientWidth,W)))
 preview.height=clamp(Math.round(preview.width*H/W),1,1600)
 c.scale(preview.width/W,preview.height/H)
 c.save();c.beginPath();c.rect(air.x,air.y,w,h);c.clip()
 c.drawImage(slot,air.x+left,air.y+top,width,height);c.restore()
 if(cast)c.drawImage(rail,cast.x,cast.y,cast.w,cast.h)
 item.preview=preview
 $('liveThumb').frame=null
 refreshPulse(item)
}

function isCameraLive(area){
 return !!area&&!!stage.live?.frame&&!!stage.live?.camera?.uid&&!stage.paused&&panelState()&&
  stage.live.camera.uid===area.dataset.uid&&stage.live.id===mapId(area)
}
function switchCamera(area=areaOf('map')){
 if(isCameraLive(area))return present('map',mapId(area),undefined,null)
 followCamera(area)
}
function followCamera(area=areaOf('map')){
 if(!area)return toast('Откройте карту для передачи вида')
 const id=mapId(area),rect=cameraRect(area)
 if(rect)present('map',id,undefined,{uid:area.dataset.uid,rect})
}
let cameraTimer
function cameraTick(area){
 const frame=stage.live
 if(!frame?.camera?.uid||frame.camera.uid!==area?.dataset.uid||stage.paused||stage.busy)return
 if(cameraTimer)return
 cameraTimer=setTimeout(()=>{
  cameraTimer=null
  if(!area.isConnected||stage.live!==frame||stage.paused||stage.busy||!panelState()||mapId(area)!==frame.id)return
  const rect=cameraRect(area)
  if(rect&&JSON.stringify(rect)!==JSON.stringify(frame.camera.rect)){
   frame.camera.rect=rect
   if(s.airHistory[0]?.camera&&s.airHistory[0].id===frame.id)s.airHistory[0].camera.rect={...rect}
   projectPlayer();screenView();queueSave()
  }
 },50)
}
const flashes={brief:['Коротко · 1 с',1],normal:['Средне · 3 с',3],long:['Долго · 8 с',8],hold:['До снятия',0]}
function durationKey(v){return Object.hasOwn(flashes,v)?v:Object.hasOwn(flashes,dock.flash)?dock.flash:'normal'}
function durationChoice(v,cmd='',inherit=false){
 const values=Object.entries(flashes).map(([k,[title]])=>[k,title])
 if(inherit)values.unshift(['','Как в настройках'])
 return option(values,v,cmd,'Длительность подсветки')
}
let activePulse
function clearPulse(){
 if(activePulse)clearTimeout(activePulse.timer)
 activePulse=null
 stage.doc?.querySelector('.pulse12')?.remove()
 if(d)drawPads()
}
function refreshPulse(item){
 if(!activePulse||!item.frame)return
 const {doc,id,keys}=activePulse
 if(item.kind!=='map'||item.id!==id||doc!==stage.doc)return clearPulse()
 // При сдвиге или изменении видимости заново проверяем разрешения.
 const rows=tokenRows(id).filter(r=>keys.includes(r.key)&&!r.owner&&!r.data.private&&!covered(id,r.x,r.y))
 if(!rows.length)return clearPulse()
 placePulse(rows)
}
function placePulse(rows){
 const doc=stage.doc,frame=stage.live.frame
 doc.querySelector('.pulse12')?.remove()
 const box=doc.createElement('div')
 box.className='pulse12'
 box.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden'
 doc.getElementById('plane15').append(box)
 for(const r of rows){
  const x=frame.left+r.x*frame.width,y=frame.top+r.y*frame.height
  if(x<0||x>frame.mapWidth||y<0||y>frame.viewHeight)continue
  // Координата находится в центре нулевого якоря. Масштабируется только кольцо.
  const anchor=doc.createElement('span'),ring=doc.createElement('i')
  anchor.style.cssText=`position:absolute;left:${x}px;top:${y}px`
  ring.style.cssText='position:absolute;left:-3vmin;top:-3vmin;box-sizing:border-box;width:6vmin;height:6vmin;border:3px solid #ffe5a5;border-radius:50%;box-shadow:0 0 2vmin #ffbc27,inset 0 0 2vmin #ffbc27'
  anchor.append(ring);box.append(anchor)
  if(!dock.steady&&!activePulse?.steady)ring.animate([{opacity:.42,transform:'scale(.68)'},{opacity:1,transform:'scale(1.2)'},{opacity:.42,transform:'scale(.68)'}],{duration:990,iterations:Infinity})
 }
 return box.childElementCount
}
function pulseRows(id,items,duration){
 items=items.filter(r=>!covered(id,r.x,r.y))
 if(!items.length)return toast('Подсветка закрыта туманом')
 if(stage.live?.kind!=='map'||stage.live.id!==id||!panelState())return toast('Сначала покажите эту карту игрокам')
 if(stage.paused||stage.busy)return toast('Сначала продолжите показ карты')
 if(!stage.live.frame)return
 clearPulse()
 const [label,seconds]=flashes[durationKey(duration)]
 activePulse={id,keys:items.map(r=>r.key),doc:stage.doc,steady:!seconds}
 const n=placePulse(items)
 if(!n){clearPulse();return toast('Точки находятся за границей кадра')}
 if(seconds)activePulse.timer=setTimeout(clearPulse,seconds*1000)
 drawPads()
 toast('Подсветка · '+n+' из '+items.length+' · '+label)
}

function readSlot(D,item){
 if(item?.kind==='cover'&&D.splash)return {kind:'cover',at:Number.isFinite(item.at)?item.at:0}
 if(!validAsset(D,item)&&!(safe(item?.id)&&['video','image'].includes(item.kind)))return null
 const {kind,id}=item,slot={kind,id}
 if(kind==='video')slot.time=clamp(item.time,0,86400)
 if(Number.isFinite(item.at)&&item.at>0&&item.at<8640000000000000)slot.at=item.at
 const r=item.camera?.rect
 if(kind==='map'&&r&&[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.x>=0&&r.y>=0&&r.w>.01&&r.h>.01&&r.w+r.x<=1.001&&r.h+r.y<=1.001){
  slot.camera={rect:{x:r.x,y:r.y,w:r.w,h:r.h}}
 }
 return slot
}
function describeSlot(item){
 if(!item)return
 const {kind,id}=item
 if(kind==='cover'&&d.splash)return {src:d.splash.url,name:'Заставка'}
 if(['video','image'].includes(kind)){
  const m=mediaEntry(id)
  if(m?.kind===kind)return {src:m.url,name:m.name}
 }
 if(validAsset(d,item))return {src:previewURL(kind,id),name:publicTitle(kind,id)}
}
function copySlot(item){
 if(item?.once18||!describeSlot(item))return null
 const ref={kind:item.kind,id:item.id}
 if(item.camera)ref.camera={rect:{...item.camera.rect}}
 if(item.kind==='video')ref.time=mixer.film?.mediaId===item.id?mixer.film.currentTime:item.time||0
 return ref
}
function slotSet(key,item){
 if(!item)return
 const history=key==='a'?s.airHistory:s.reserve
 const entry={...item,at:Date.now()}
 history.unshift(entry)
 if(key==='b'){s.slotB=entry;refreshQuick()}
 save()
}
function slotDone(item){
 if(item.camera?.uid){
  const area=[...document.querySelectorAll('.area[data-view=map]')].find(a=>a.dataset.uid===item.camera.uid)
  if(area)cameraTick(area)
 }
 if(item.refresh){
  const latest=s.airHistory[0]
  if(item.camera&&latest?.camera&&latest.id===item.id)latest.camera.rect={...item.camera.rect}
  return
 }
 if(item.swapFrom)slotSet('b',item.swapFrom)
 slotSet('a',copySlot(item))
}
function cueSlot(item,swap=false){
 const info=describeSlot(item)
 if(!info)return toast('Материал недоступен')
 const from=swap&&copySlot(stage.live)
 if(item.kind==='cover')return sendAsset({kind:'cover',src:info.src,title:info.name,swapFrom:from})
 if(item.kind==='video')return broadcastFilm(item.id,null,from,item.time)
 if(item.kind==='image')return sendAsset({kind:item.kind,id:item.id,src:info.src,title:info.name,swapFrom:from})
 return present(item.kind,item.id,undefined,item.camera||null,from)
}
function swapSlots(){
 if(!describeSlot(s.slotB))return chooseSlot('b')
 if(stage.busy)return toast('Дождитесь загрузки кадра')
 cueSlot(s.slotB,true)
}
let slotOptions=[],slotDialog='history12'
const slotTypes={all:'Все',map:'Карты',image:'Фото и GIF',video:'Видео',face:'Портреты',note:'Карточки'}
function chooseSlot(which,dialog='history12'){
 if(slotDialog!==dialog&&$(slotDialog).open)$(slotDialog).close()
 slotDialog=dialog
 const history=which==='b'?s.reserve:s.airHistory
 const pool=dialog==='history12'?[]:[...d.maps.map(v=>({kind:'map',id:v.id})),...mixer.items.filter(v=>['image','video'].includes(v.kind)),
  ...d.people.map(v=>({kind:'face',id:v.id})),...Object.values(d.C).filter(v=>isPublic(d,v.id)).map(v=>({kind:'note',id:v.id}))]
 slotOptions=[]
 function strip(items,css){
  return `<div class="strip12 ${css}">${items.map(item=>{
   const info=describeSlot(item)
   if(!info)return ''
   const i=slotOptions.push(item)-1
   const label=(item.camera?'Кадр · ':'')+(item.kind==='note'&&!isPublic(d,item.id)?'Личная · ':'')+info.name
   return `<button data-kind="${item.kind}" data-tip="${esc(label)}" onclick="selectSlot('${which}',${i})" ${item.kind==='image'?`oncontextmenu="mediaMenu(event,'${item.id}')"`:''}>
    ${item.kind==='video'?`<video muted preload="metadata" src="${esc(info.src)}"></video>`:`<img loading="lazy" alt="" src="${esc(info.src)}">`}
    <span>${esc(label)}</span>${item.at?`<time>${new Date(item.at).toLocaleTimeString('ru-RU')}</time>`:''}<i>${svg(item.camera?'cam':{video:'film',image:'layers',cover:'layers',face:'people',note:'cards',map:'map'}[item.kind])}</i></button>`
  }).join('')}</div>`
 }
 const hot=which==='a'
 if(dialog==='history12'){
  modal(dialog,hot?'История эфира':'История запаса',
   history.some(describeSlot)?'<div class="strip12 timeline14"></div>':'<p>Слот пока пуст. Выберите первый кадр из проекта.</p>',
   btn(hot?'Показать из проекта':'Выбрать в запас',`chooseSlot('${which}','quick')`,'tiny primary'))
  const row=$(dialog).querySelector('.timeline14')
  if(row){
   // Новые кадры идут первыми. Старые миниатюры строим при приближении к концу ленты.
   let next=0
   row.onwheel=e=>{if(e.deltaY){row.scrollLeft+=e.deltaY;e.preventDefault()}}
   row.onscroll=()=>{
    while(next<history.length&&row.scrollWidth-row.scrollLeft<=row.clientWidth+320){
     const batch=history.slice(next,next+32);next+=batch.length
     const holder=document.createElement('div')
     holder.innerHTML=strip(batch,'')
     row.append(...holder.firstElementChild.children)
    }
   }
   row.onscroll()
  }
  return
 }
 const camera=areaOf('map')
 modal(dialog,hot?'Эфир · выбор сразу увидят игроки':'Запас · подготовить следующий кадр',`
 <div class="switch13">
 <div class="bar">
 ${camera?btn('Вся карта',`cueMap13('${which}',false)`,'tiny')+btn(hot?'Камера · следовать':'Кадр камеры',`cueMap13('${which}',true)`,'tiny'):''}
 <label class="button tiny">＋ Фото / GIF<input hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onchange="addStill(this,'${which}')"></label>
 ${btn('Видео и звук',"$(slotDialog).close();openView('media')",'tiny')}
 ${btn('Слои',"$(slotDialog).close();layerMenu()",'tiny')}
 </div>
 <div class="filter13"><input type="search" placeholder="Найти материал" aria-label="Поиск материалов" oninput="filterSlots(this)">
 ${Object.entries(slotTypes).map(([k,title])=>`<button data-type="${k}" aria-pressed="${k==='all'}" onclick="filterSlots(this)">${title}</button>`).join('')}</div>
 ${strip(pool,'pool13')}<p class="empty13" hidden>Ничего не найдено</p></div>`)
 $(dialog).querySelector('input[type=search]').focus()
}
function filterSlots(el){
 const root=el.closest('.switch13')
 if(el.dataset.type)for(const b of root.querySelectorAll('[data-type]'))b.setAttribute('aria-pressed',b===el)
 const kind=root.querySelector('[aria-pressed=true]').dataset.type
 const search=root.querySelector('input[type=search]').value.trim().toLowerCase()
 let count=0
 for(const cell of root.querySelectorAll('[data-kind]')){
  cell.hidden=(kind!=='all'&&cell.dataset.kind!==kind)||!cell.textContent.toLowerCase().includes(search)
  if(!cell.hidden)count++
 }
 root.querySelector('.empty13').hidden=!!count
}
function cueMap13(which,cam){
 const area=areaOf('map')
 if(!area)return
 const id=mapId(area)
 $(slotDialog).close()
 if(which==='a'&&cam)return followCamera(area)
 const item={kind:'map',id}
 if(cam)item.camera={rect:cameraRect(area)}
 if(which==='b'){slotSet(which,item);renderConsole()}
 else cueSlot(item)
}

function addStill(input,which){
 const file=input.files[0]
 if(!file||!file.size||!/^image\/(png|jpeg|gif|webp)$/.test(file.type)||!mixer.ready)return toast('Проверьте формат изображения')
 const item={id:uid('кадр'),name:file.name,kind:'image',scene:'',file,url:URL.createObjectURL(file)}
 mixer.items.push(item);saveMedia()
 selectSlot(which,slotOptions.push(item)-1)
}
function selectSlot(which,index){
 const item=slotOptions[index]
 $(slotDialog).close()
 if(which==='b'){slotSet('b',copySlot(item));renderConsole()}
 else cueSlot(item)
}
function renderConsole(){
 if(!s?.director)return
 const info=describeSlot(s.slotB)
 fillPart($('standby12'),info?s.slotB.kind==='video'?svg('film'):`<img src="${esc(info.src)}" alt="">`:svg('plus'))
 $('standby12').dataset.tip='Запас · '+(info?.name||'Выбрать материал')
 const source=[...document.querySelectorAll('.area[data-view=map]')].find(isCameraLive)
 const camera=isCameraLive(areaOf('map'))
 $('slotTitle12').textContent=stage.paused?'Пауза':source?'Камера · '+d.m[stage.live.id].name:stage.live?.camera?'Кадр · '+d.m[stage.live.id].name:stage.live?'В эфире':'Эфир'
 $('slotTitle12').classList.toggle('lit',!!stage.live&&!stage.paused)
 $('cam12').dataset.tip=camera?'Камера в эфире · вернуть общий план':'Передавать вид · '+(d.m[mapId(areaOf('map'))]?.name||'откройте карту')
 $('cam12').classList.toggle('picked',camera)
 $('cam12').setAttribute('aria-pressed',camera)
 const mark=s.bookmark
 $('where12').textContent=mark?d.book[mark.page].title+(mark.block>=0?' · абз. '+(mark.block+1):''):s.resume?'К месту чтения':'Мы здесь'
 $('line12').textContent=mark?d.book[mark.page].blocks[mark.block]?.text||'К началу сцены':'Отметить абзац — флаг у текста'
 drawPads()
}
function muteChannel(key){
 if(key==='video'&&mixer.film&&!['mix','track'].includes(mixer.mode)){
  mixer.mutes.video=false;setSoundMode('mix')
 }else mixer.mutes[key]=!mixer.mutes[key]
 applyLevels();syncMixer()
}
function showLevels(){
 const el=$('levels12')
 if(!el||!mixer)return
 const signature=JSON.stringify(mixer.buses)
 if(el.dataset.buses!==signature){
  el.dataset.buses=signature
  el.classList.toggle('many15',Object.keys(mixer.buses).length>3)
  el.style.setProperty('--bus-count',Object.keys(mixer.buses).length)
  el.oncontextmenu=e=>{e.preventDefault();busPanel()}
  el.innerHTML=Object.entries(mixer.buses).map(([k,t])=>`<div class="channel12" data-bus="${k}">
  ${iconBtn('sound','Канал · '+t,`muteChannel('${k}')`)}
  <label title="${esc(t)}" for="fader_${k}">${k==='music'&&t===channels.music?'Фон':esc(t)}</label>
  <div class="fader13"><span class="meter13" id="meter_${k}"></span><input id="fader_${k}" type="range" min="0" max="100" aria-label="Уровень · ${esc(t)}" oninput="mediaLevel('${k}',this.value)"></div><output></output></div>`).join('')
 }
 for(const line of el.children){
  const k=line.dataset.bus,muted=mixer.muted||mixer.mutes[k]
  const playing=soundSources().some(v=>v?.channel===k&&!v.paused&&!v.muted)
  const value=Math.round(mixer.volume[k]*100)
  line.classList.toggle('playing',!!playing&&!muted)
  const b=line.querySelector('button')
  b.setAttribute('aria-pressed',!!muted)
  fillPart(b,svg(muted?'mute':'sound'))
  line.querySelector('input').value=value;line.querySelector('output').textContent=value+'%'
 }
}
function consoleHeight(height){
 dock.footer=clamp(height,106,Math.min(220,Math.floor(innerHeight*.38)))
 document.body.style.setProperty('--play-height',dock.footer+'px')
 layoutDesk()
}
function resizeConsole(e){
 const grip=e.currentTarget
 grip.setPointerCapture(e.pointerId)
 grip.onpointermove=v=>consoleHeight(innerHeight-v.clientY)
 grip.onlostpointercapture=()=>{grip.onpointermove=null;storeDock()}
}
function gridPattern(ctx,b,w,h,dx,dy){
 if(b.shape==='hex'){
  const side=dx/Math.sqrt(3),v=1.5*side
  for(let j=-1;j*v<h+v;j++)for(let i=-1;i*dx<w+dx;i++){
   const x=dx*(i+.5+(j&1)*.5),y=j*v+side
   for(let k=0;k<=6;k++){
    const a=Math.PI/3*k+Math.PI/6
    ctx[k?'lineTo':'moveTo'](x+side*Math.cos(a),y+side*Math.sin(a))
   }
  }
 }else if(b.shape==='iso'){
  for(let x=-h*2-w;x<w+h*2;x+=dx){
   ctx.moveTo(x,0);ctx.lineTo(x+2*h,h)
   ctx.moveTo(x,0);ctx.lineTo(x-2*h,h)
  }
 }else{
  for(let x=dx;x<w-.5;x+=dx){ctx.moveTo(x,0);ctx.lineTo(x,h)}
  for(let y=dy;y<h-.5;y+=dy){ctx.moveTo(0,y);ctx.lineTo(w,y)}
 }
}
function snapGrid(z,x,y,b,p){
 const n=b.cols,h=n*p.h/p.w
 let col=x*n,row=y*h
 if(b.shape==='iso'){
  const a=Math.floor(col+2*row)+.5,c=Math.floor(col-2*row)+.5
  col=(a+c)/2;row=(a-c)/4
 }else{
  const v=Math.sqrt(3)/2,j=Math.round((row-1/Math.sqrt(3))/v)
  const offset=.5+(j&1)*.5
  col=Math.round(col-offset)+offset;row=j*v+1/Math.sqrt(3)
 }
 z.x=clamp(col,.3,n-.3)/n;z.y=clamp(row,.3,h-.3)/h
}

// Завеса не меняет подготовленный кадр, запас и историю. Раскрытие только явное.
function curtained18(){return !!stage.doc&&stage.curtain===stage.doc}
function setCurtain18(hide=!curtained18()){
 if(!panelState())return screenMenu()
 if(hide){
  if(document.querySelector('.confirmLocal img'))cancelAsk?.()
  if(stage.live?.once18||stage.pending?.once18)clearFrame()
 }
 stage.curtain=hide?stage.doc:null
 stage.doc.body.style.opacity=hide?'0':''
 stage.doc.body.style.pointerEvents=hide?'none':''
 applyLevels();screenView()
}
function guardKey18(e){
 if(!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.code!=='KeyH'||!panelState())return
 e.preventDefault();e.stopImmediatePropagation()
 if(!curtained18())setCurtain18(true)
}
window.addEventListener('keydown',guardKey18,true)
function reflectGuard18(){
 const hidden=curtained18()
 document.body.classList.toggle('curtained18',hidden)
 for(const el of document.querySelectorAll('#curtain18,.guard18')){
  const label=hidden?'Открыть эфир игрокам':panelState()?'Затемнить экран игроков':'Настроить экран игроков'
  el.dataset.tip=label+(hidden?' · сейчас чёрный экран':' · Alt + H')
  el.setAttribute('aria-label',label);el.setAttribute('aria-pressed',hidden)
  fillPart(el,svg(hidden?'closed15':'eye15')+(el.id==='curtain18'?'<span>'+(hidden?'Скрыт':panelState()?'Эфир':'Экран')+'</span>':hidden?'Открыть эфир':'Затемнить'))
 }
 if(hidden)$('slotTitle12').textContent='Затемнение'
 for(const state of document.querySelectorAll('.state18')){
  state.textContent=!panelState()?'Нет подключения':hidden?'Чёрный экран у игроков':stage.paused?'Пауза':stage.layout16?'Макет в эфире':stage.live?'В эфире':'Нет кадра'
 }
}
function stagePair18(){
 const v=s.slotB,info=describeSlot(v)
 const picture=info?v.kind==='video'?`<video muted playsinline preload="metadata" src="${esc(info.src)}#t=${v.time||0}"></video>`:
 v.kind==='map'?'<canvas class="reserveMap18"></canvas>':`<img src="${esc(info.src)}" alt="">`:svg('plus')
 const name=info?.name||'Выбрать материал'
 return `<div class="standby18">
 <button class="pick18" onclick="chooseSlot('b','quick')" aria-label="Выбрать запас">${picture}</button>
 <div><small>ЗАПАС</small><strong>${esc(name)}</strong>
 <div class="bar">${btn('Выбрать',"chooseSlot('b','quick')",'tiny')}${info?btn('Обменять','swapSlots()','tiny primary'):''}</div></div></div>`
}
function drawReserve18(canvas){
 const slot=s.slotB
 if(!canvas||slot?.kind!=='map'||!d.m[slot.id])return
 const source=document.createElement('canvas')
 compose(source,slot.id,true)
 const W=canvas.width=480,H=canvas.height=270
 const ctx=canvas.getContext('2d')
 const rect=projectRect(W,H,source.width/source.height,slot.camera?.rect,dock.fillMap15)
 ctx.drawImage(source,rect.left,rect.top,rect.width,rect.height)
}
