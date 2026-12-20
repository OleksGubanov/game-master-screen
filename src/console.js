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
 const cv=document.createElement('canvas');compose(cv,id,true)
 const {x,y,w,h}=camera?.rect||{x:0,y:0,w:1,h:1}
 const rail=cv.width-1800
 let out=cv
 if(camera){
  out=document.createElement('canvas')
  const scale=Math.min(1800/(1800*w),1400/(cv.height*h))
  const width=Math.round(1800*w*scale)
  out.height=Math.max(1,Math.round(cv.height*h*scale))
  const strip=Math.round(rail*out.height/cv.height)
  out.width=width+strip
  const c=out.getContext('2d')
  c.drawImage(cv,1800*x,cv.height*y,1800*w,cv.height*h,0,0,width,out.height)
  if(rail)c.drawImage(cv,1800,0,rail,cv.height,width,0,strip,out.height)
 }
 return {src:out.toDataURL('image/jpeg',.92),camera,frame:{x,y,w,h,width:out.width,height:out.height,ratio:rail?1-rail/cv.height*out.height/out.width:1}}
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
  if(rect&&JSON.stringify(rect)!==JSON.stringify(frame.camera.rect))followCamera(area)
 },50)
}
function pulseRows(id,items){
 if(stage.live?.kind!=='map'||stage.live.id!==id||!panelState())return toast('Сначала покажите эту карту игрокам')
 if(stage.paused||stage.busy)return toast('Сначала продолжите показ карты')
 const frame=stage.live.frame
 if(!frame)return
 const doc=stage.doc
 doc.querySelectorAll('.pulse12').forEach(el=>el.remove())
 const box=doc.createElement('div')
 box.className='pulse12'
 const size=Math.min(win.innerWidth/frame.width,win.innerHeight/frame.height)
 box.style.cssText=`position:absolute;width:${frame.width*size}px;height:${frame.height*size}px;pointer-events:none;overflow:hidden`
 let n=0
 for(const r of items){
  const x=(r.x-frame.x)/frame.w,y=(r.y-frame.y)/frame.h
  if(x<0||x>1||y<0||y>1)continue
  const ring=doc.createElement('i')
  ring.style.cssText=`position:absolute;left:${x*100*frame.ratio}%;top:${y*100}%;width:5vmin;height:5vmin;border:3px solid #ffe5a5;border-radius:100%;box-shadow:0 0 2vmin #ffbc27,inset 0 0 2vmin #ffbc27;transform:translate(-50%,-50%)`
  box.append(ring);n++
  if(!dock.steady)ring.animate([{opacity:.35,scale:'.85'},{opacity:1,scale:'1.2'},{opacity:.35,scale:'.85'}],{duration:980,iterations:3})
 }
 if(!n)return toast('Точки находятся за границей кадра')
 doc.body.append(box);setTimeout(()=>box.remove(),3000)
 toast('Подсветка · '+n+' из '+items.length+' · 3 с')
}
function readSlot(D,item){
 if(!validAsset(D,item)&&!(safe(item?.id)&&['video','image'].includes(item.kind)))return null
 const {kind,id}=item,slot={kind,id}
 if(kind==='video')slot.time=clamp(item.time,0,86400)
 const r=item.camera?.rect
 if(kind==='map'&&r&&[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.x>=0&&r.y>=0&&r.w>.01&&r.h>.01&&r.w+r.x<=1.001&&r.h+r.y<=1.001){
  slot.camera={rect:{x:r.x,y:r.y,w:r.w,h:r.h}}
 }
 return slot
}
function describeSlot(item){
 if(!item)return
 const {kind,id}=item
 if(['video','image'].includes(kind)){
  const m=mediaEntry(id)
  if(m?.kind===kind)return {src:m.url,name:m.name}
 }
 if(validAsset(d,item))return {src:previewURL(kind,id),name:publicTitle(kind,id)}
}
function copySlot(item){
 if(!describeSlot(item))return null
 const ref={kind:item.kind,id:item.id}
 if(item.camera)ref.camera={rect:{...item.camera.rect}}
 if(item.kind==='video')ref.time=mixer.film?.mediaId===item.id?mixer.film.currentTime:item.time||0
 return ref
}
function slotSet(key,item){
 if(!item)return
 const history=key==='a'?s.airHistory:s.reserve
 const other=history.filter(t=>t.id!==item.id||t.kind!==item.kind)
 if(key==='a')s.airHistory=[item,...other].slice(0,32)
 else{s.slotB=item;s.reserve=[item,...other].slice(0,32)}
 save()
}
function slotDone(item){
 if(item.camera?.uid){
  const area=[...document.querySelectorAll('.area[data-view=map]')].find(a=>a.dataset.uid===item.camera.uid)
  if(area)cameraTick(area)
 }
 if(item.swapFrom)slotSet('b',item.swapFrom)
 slotSet('a',copySlot(item))
}
function cueSlot(item,swap=false){
 const info=describeSlot(item)
 if(!info)return toast('Материал недоступен')
 const from=swap&&copySlot(stage.live)
 if(item.kind==='video')return broadcastFilm(item.id,null,from,item.time)
 if(item.kind==='image')return sendAsset({kind:item.kind,id:item.id,src:info.src,title:info.name,swapFrom:from})
 return present(item.kind,item.id,undefined,item.camera||null,from)
}
function swapSlots(){
 if(!describeSlot(s.slotB))return chooseSlot('b')
 if(stage.busy)return toast('Дождитесь загрузки кадра')
 cueSlot(s.slotB,true)
}
let slotOptions=[]
function chooseSlot(which){
 const entries=which==='b'?s.reserve:s.airHistory
 const pool=[...d.maps.map(v=>({kind:'map',id:v.id})),...mixer.items.filter(v=>['image','video'].includes(v.kind)),
  ...d.people.map(v=>({kind:'face',id:v.id})),...Object.values(d.C).filter(v=>isPublic(d,v.id)).map(v=>({kind:'note',id:v.id}))]
 slotOptions=[]
 function strip12(items){
  return `<div class="strip12">${items.map(item=>{
   const info=describeSlot(item)
   if(!info)return ''
   const i=slotOptions.push(item)-1
   return `<button onclick="selectSlot('${which}',${i})" ${item.kind==='image'?`oncontextmenu="mediaMenu(event,'${item.id}')"`:''}>${item.kind==='video'?svg('film'):`<img loading="lazy" alt="" src="${esc(info.src)}">`}<span>${item.kind==='note'&&!isPublic(d,item.id)?'Личная · ':''}${esc(info.name)}</span></button>`
  }).join('')||'<small>Здесь появятся недавние материалы</small>'}</div>`
 }
 modal('history12',which==='b'?'Подготовить в запасе':'Показать игрокам',`<div class="k">История слота</div>${strip12(entries)}
 <div class="slimLine"><div class="k">Материалы проекта</div>
 <label class="button tiny">＋ Изображение или GIF<input hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onchange="addStill(this,'${which}')"></label></div>
 ${strip12(pool)}`)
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
 $('history12').close()
 if(which==='b'){slotSet('b',copySlot(item));renderConsole()}
 else cueSlot(item)
}
function renderConsole(){
 if(!s?.director)return
 const info=describeSlot(s.slotB)
 fillPart($('standby12'),info?s.slotB.kind==='video'?svg('film'):`<img src="${esc(info.src)}" alt="">`:svg('plus'))
 $('standby12').dataset.tip='Запас · '+(info?.name||'Выбрать материал')
 $('slotTitle12').textContent=stage.paused?'Пауза':stage.live?.camera?'Камера':stage.live?'В эфире':'Эфир'
 $('slotTitle12').classList.toggle('lit',!!stage.live&&!stage.paused)
 $('cam12').classList.toggle('picked',!!stage.live?.camera?.uid)
 const mark=s.bookmark
 $('where12').textContent=mark?d.book[mark.page].title+(mark.block>=0?' · ¶'+(mark.block+1):''):s.resume?'К месту чтения':'Мы здесь'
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
 if(!el.children.length){
  el.innerHTML=Object.entries(channels).map(([k,t])=>`<div class="channel12" data-bus="${k}">
  ${iconBtn('sound','Канал · '+t,`muteChannel('${k}')`)}
  <label for="fader_${k}">${k==='music'?'Фон':t}</label>
  <input id="fader_${k}" type="range" min="0" max="100" aria-label="Уровень · ${t}" oninput="mediaLevel('${k}',this.value)"><output></output></div>`).join('')
 }
 for(const line of el.children){
  const k=line.dataset.bus,muted=mixer.muted||mixer.mutes[k]||k==='video'&&!['mix','track'].includes(mixer.mode)
  const playing=k==='music'?mixer.track&&!mixer.track.paused:k==='video'?mixer.film&&!mixer.film.paused:mixer.effects.size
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
