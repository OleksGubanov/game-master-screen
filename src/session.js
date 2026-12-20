'use strict'
// Мастер может менять состояние партии в обоих режимах.
// Изменение заготовок требует явного переключения в верхней строке.
function canPrepare(){
 if(editing)return true
 toast('Переключите «Ведение» на «Редактирование» · F2')
 return false
}
function renderSessionMode(){
 const b=$('editBtn')
 b.hidden=false
 b.setAttribute('aria-pressed',editing)
 b.setAttribute('aria-label',editing?'Завершить правку':'Включить редактирование')
 b.dataset.tip=editing?'Перейти к ведению · F2':'Редактировать приключение · F2'
 fillPart(b,svg(editing?'pen':'play')+'<span>'+(editing?'Редактирование':'Ведение')+'</span>')
 $('setup12').hidden=!editing
 $('outline12').hidden=dock.hideOutline===true
 document.body.classList.toggle('quietMap',!editing&&!dock.allTools)
 document.body.classList.toggle('noMoment',!!dock.hideMoment)
 document.body.classList.toggle('noSounds',!!dock.hideSounds)
 document.body.classList.toggle('verticalMix',!!dock.vertical)
}
function sessionSettings(){
 const toggle=(k,title)=>`<label class="toggle"><input type="checkbox" ${dock[k]?'checked':''} onchange="dock['${k}']=this.checked;storeDock();paint()">${title}</label>`
 return `<div class="k">Пульт и карта</div>
 ${toggle('vertical','Вертикальный микшер')}
 ${toggle('hideMoment','Свернуть текст отметки «Мы здесь»')}
 ${toggle('hideSounds','Скрыть панель быстрых звуков')}
 ${toggle('hideOutline','Скрыть ярлык дерева сцены')}
 ${toggle('allTools','Все инструменты карты при ведении')}
 ${toggle('zoomWheel','Колесо приближает карту без Alt')}
 <label>Подсветка по умолчанию${durationChoice(durationKey(),'dock.flash=this.value;storeDock()')}</label>`
}
function tickAlarm(now){
 const count=$('count13')
 const alarm=s?.alarm
 count.hidden=!alarm
 if(!alarm)return
 const left=Math.max(0,Math.ceil((alarm.until-now)/1000))
 const text=left?timecode(left):'Время!'
 if(count.textContent!==text)count.textContent=text
 count.classList.toggle('expired',!left)
 if($('alarmRemaining'))$('alarmRemaining').textContent=text
 if(!left&&!alarm.done){
  alarm.done=true;toast('Время вышло · '+alarm.title);save()
  if(alarm.chime)ringBell()
 }
}
function ringBell(){
 try{
  const ac=new AudioContext(),gain=ac.createGain(),osc=ac.createOscillator()
  osc.frequency.value=740;gain.gain.value=.09
  gain.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.8)
  osc.connect(gain);gain.connect(ac.destination)
  osc.onended=()=>ac.close();osc.start();osc.stop(ac.currentTime+.8)
 }catch{}
}
function showTimer(){
 modal('timer13','Время за столом',`
 ${s.alarm?`<div class="bar"><b>${esc(s.alarm.title)}</b><output id="alarmRemaining"></output>${btn('Снять',"setAlarm(0)",'tiny')}</div><hr>`:''}
 <label>Название<input id="alarmTitle" maxlength="48" placeholder="Проверка на время"></label>
 <div class="bar gap">${[30,60,180,300,600].map(v=>btn(v<60?v+' с':v/60+' мин','setAlarm('+v+')','tiny')).join('')}</div>
 <form class="timerForm" onsubmit="event.preventDefault();setAlarm(+this.minutes.value*60 + +this.seconds.value)">
 <label>Минуты<input name="minutes" type="number" min="0" max="1440" value="1"></label>
 <label>Секунды<input name="seconds" type="number" min="0" max="59" value="0"></label>
 <button class="primary">Запустить</button></form>
 <form class="bar gap" onsubmit="event.preventDefault();setAlarm(null,this.when.value)">
 <label>По местному времени<input name="when" type="time" required></label><button>Завести будильник</button></form>
 <label class="tick12"><input type="checkbox" id="chime13">Звуковой сигнал в комнате</label>`)
 tickAlarm(Date.now())
}
function setAlarm(sec,at){
 let until=Date.now()+sec*1000
 if(at){
  const t=new Date(),[h,m]=at.split(':').map(Number)
  t.setHours(h,m,0,0)
  if(t<=Date.now())t.setDate(t.getDate()+1)
  until=+t
 }
 if(!at&&!sec&&!s.alarm)return toast('Задайте длительность')
 s.alarm=at||sec?{until,title:$('alarmTitle').value.trim()||(at?'Будильник':'Таймер'),chime:$('chime13').checked}:null
 $('timer13').close();tickAlarm(Date.now());save()
}
function playerKey(e){
 if(e.repeat||e.isComposing||e.metaKey||e.ctrlKey||e.shiftKey)return
 if(e.key!=='F11'&&!(e.altKey&&e.key==='Enter'))return
 if(!d||ed)return
 e.preventDefault();e.stopImmediatePropagation()
 togglePlayerFull()
}
async function togglePlayerFull(){
 if(!panelState()){
  if(stage.target&&window.desktop){
   if(stage.details.screens.length>2&&stage.assigned!==stage.target.id)return screenMenu()
   beginScreen(false);return
  }
  if(!newScreen(null))return
 }
 try{
  if(window.desktop?.playerFull)await window.desktop.playerFull()
  else if(stage.doc.fullscreenElement)await stage.doc.exitFullscreen()
  else await stage.doc.documentElement.requestFullscreen({navigationUI:'hide'})
 }catch{toast('Нажмите F11 или дважды щёлкните внутри окна игроков')}
 screenView()
}
window.addEventListener('keydown',playerKey,true)
window.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!e.target.matches('input[type=search]'))return
 const quick=e.target.closest('#quick,#history12,#groups13')
 if(quick){e.preventDefault();e.stopImmediatePropagation();quick.close()}
},true)
window.addEventListener('keydown',e=>{
 if(!d||ed||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||pendingMove||drag||
  e.target.closest('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]')||!contextPopup.hidden)return
 if(e.code==='F2'&&!e.shiftKey){e.preventDefault();toggleEdit()}
},true)

// Выбор рамкой касается только фигурок открытого вида. Рамка остаётся у мастера.
function boxSelect(e,area,id){
 const canvas=area.querySelector('[data-local=board]'),rect=canvas.getBoundingClientRect()
 const box=document.createElement('div')
 box.className='box13';document.body.append(box)
 canvas.setPointerCapture(e.pointerId)
 const tokenSet=new Set(markedMap===id?markedTokens:[])
 const rectAt=v=>({x:Math.min(e.clientX,v.clientX),y:Math.min(e.clientY,v.clientY),w:Math.abs(e.clientX-v.clientX),h:Math.abs(e.clientY-v.clientY)})
 const move=v=>{
  const r=rectAt(v)
  box.style.cssText=`left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`
 }
 function finish(v){
  box.remove();cancelResize=null
  canvas.removeEventListener('pointermove',move)
  canvas.removeEventListener('pointerup',finish)
  canvas.removeEventListener('lostpointercapture',cancel)
  if(!v||!canvas.isConnected)return
  const r=rectAt(v)
  markedMap=id;markedTokens=r.w+r.h<7?new Set():tokenSet
  for(const token of s.boards[id].tokens){
   const x=rect.left+rect.width*token.x,y=rect.top+rect.height*token.y
   if(r.x<=x&&x<=r.x+r.w&&r.y<=y&&y<=r.y+r.h)markedTokens.add(token.id)
  }
  paint()
 }
 const cancel=()=>finish(null)
 canvas.addEventListener('pointermove',move)
 canvas.addEventListener('pointerup',finish)
 canvas.addEventListener('lostpointercapture',cancel)
 cancelResize=cancel
}
function markedAction(id,op){
 if(op==='clear'){markedTokens.clear();paint();return}
 const rows=tokenRows(id).filter(r=>r.actor&&markedTokens.has(r.v.id)&&!r.data.private)
 batchRows(id,{op},rows)
}
function selectionTools(id){
 if(markedMap!==id||!markedTokens.size)return ''
 return `<div class="selected13"><b>Выбрано · ${markedTokens.size}</b>
 ${[['ping','Подсветить','pulse'],['tv','Показать','show'],['hide','Скрыть','hide'],['x','Снять выделение','clear']].map(([icon,title,op])=>iconBtn(icon,title,`markedAction('${id}','${op}')`)).join('')}</div>`
}
function mapViews13(e,id){
 const rows=sceneMaps(mapInfo(id).scene)
 dockPopup(e,rows.map(v=>[d.m[v].name,()=>enterView(v),id===v?'check':'map']),'Осмотреть вид · без переноса отряда')
}
function mapMore(e,id){
 dockPopup(e,[
  ['Сетка',()=>gridEdit('visible',!board().visible),'grid'],
  [board().noPins?'Показать метки у мастера':'Скрыть метки у мастера',()=>gridEdit('noPins',!board().noPins),'marker'],
  [board().rail?'Скрыть список игроков':'Показать список игроков',()=>gridEdit('rail',!board().rail),'people'],
  ['Закрепить для возврата',pinCurrent,'pin'],
  ['Настройки карты',mapPreferences,'gear']
 ],d.m[id].name)
}
function aimCamera(area,id,x,y){
 inPane(area,()=>{
  const v=area.querySelector('[data-local=viewport]'),board=area.querySelector('[data-local=board]')
  if(!board||mapId()!==id)return
  const b=board.getBoundingClientRect()
  magnify(0,{clientX:b.left+b.width*x,clientY:b.top+b.height*y},Math.max(1.6,view().zoom))
  v.scrollLeft=board.clientWidth*x-v.clientWidth/2;v.scrollTop=board.clientHeight*y-v.clientHeight/2
  cameraTick(area)
 })
}
function focusToken13(id,key){
 const area=[...document.querySelectorAll('[data-view=map]')].find(a=>mapId(a)===id)
 if(!area)return toast('Откройте этот вид карты')
 const r=findToken(id,key)
 if(r)aimCamera(area,id,r.x,r.y)
}
function dragDialogHandles(){
 for(const dialog of document.querySelectorAll('dialog[open]')){
  const header=dialog.querySelector(':scope > .dhead,:scope > .flow,:scope > h2,:scope > h3,:scope > .bar')
  if(header&&!header.onpointerdown){
   header.classList.add('floatingHandle')
   header.onpointerdown=beginFloat
  }
 }
}
new MutationObserver(dragDialogHandles).observe(document.body,{attributes:true,attributeFilter:['open'],subtree:true})
document.addEventListener('pointerdown',e=>{
 const el=e.target.closest('.float13')
 if(el)for(const other of document.querySelectorAll('.float13'))other.style.zIndex=el===other?78:75
},true)
window.addEventListener('resize',()=>{
 if(!d)return
 for(const el of document.querySelectorAll('.float13'))constrainFloat(el,nodeAt(el.dataset.path))
 consoleHeight(dock.footer)
})
