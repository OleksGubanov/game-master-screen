'use strict'
// Один каталог читает материалы действующего проекта. Настройки отбора локальны для области.
const resourceKinds={
 map:['Карты','map'],page:['Сценарий','book'],hero:['Герои','sheet'],npc:['Бестиарий','paw'],
 card:['Карточки','cards'],image:['Изображения и GIF','layers'],video:['Видео','film'],
 music:['Музыка','music'],effect:['Звуки','wave']
}
function openLibrary(filter='all'){
 openView('outline',()=>{
  const n=nodeAt(pane.dataset.path)
  n.scope='project';n.category=filter;persistLayout()
 })
}
function treeOption(key,value){
 nodeAt(pane.dataset.path)[key]=value
 persistLayout();paint()
}
function outliner(){
 const n=nodeAt(pane.dataset.path),scope=n.scope||'scene'
 return `<input type="file" class="upload14" hidden multiple><input type="file" class="pictures14" multiple hidden accept="image/png,image/jpeg,image/webp,image/gif" onchange="loadPictures(this)"><div class="treeBar14">
 ${[['scene','Сцена'],['view','Вид'],['project','Проект']].map(([k,name])=>btn(name,`treeOption('scope','${k}')`,scope===k?'tiny on':'tiny')).join('')}
 ${editing?`${iconBtn('tags15','База тегов','tagsDialog()')}<button class="tiny primary" onclick="treeAdd(event)">${svg('plus')}Добавить</button>`:''}</div>
 ${scope==='project'?projectTree(n):sceneTree(scope==='view')}`
}
function treeAdd(e){
 if(!canPrepare())return
 const id=mapId(),area=e.currentTarget.closest(".area")
 dockPopup(e,[
  ['Точка',()=>smallEdit('pin',id),'marker'],
  ['Переход',()=>d.maps.length>1?smallEdit('pin',id,-1,50,50,true):toast('Сначала добавьте вторую карту'),'forward'],
  ['Участник из проекта',pickRoster,'people'],
  ['Абзац сцены',()=>smallEdit('block',mapInfo(id).scene),'pen'],
  ...[['maps','Карта','map'],['pages','Сцена','book'],['people','Существо','paw'],['decks','Набор карточек','cards']].map(([tab,title,icon])=>[title,()=>editHere(tab,true),icon]),
  ...Object.entries(channels).map(([kind,title])=>[title,()=>{
   const input=area.querySelector('.upload14')
   input.accept=kind==='video'?'video/*':'audio/*'
   input.onchange=()=>{if(canPrepare()){importMedia(input,kind,'');openLibrary(kind)}}
   input.click()
  },resourceKinds[kind][1]]),
  ['Изображения и GIF',()=>area.querySelector('.pictures14').click(),'layers']
 ],'Добавить · '+d.m[id].name)
}
function loadPictures(input){
 if(!canPrepare()||!mixer.ready)return
 for(const file of input.files){
  if(!file.size||!/^image\/(png|jpeg|webp|gif)$/.test(file.type))continue
  mixer.items.push({id:uid('кадр'),file,url:URL.createObjectURL(file),scene:'',kind:'image',name:file.name})
 }
 input.value='';saveMedia();openLibrary('image')
}
function projectTree(n){
 const groups=Object.fromEntries(Object.keys(resourceKinds).map(k=>[k,[]]))
 const put=(k,v,name,description,pic)=>groups[k].push({id:v.id,name,description,pic})
 for(const v of d.maps)put('map',v,v.name,d.book[mapInfo(v.id).scene].title,v.pic.url)
 for(const v of d.pages)put('page',v,v.title,d.m[v.map].name)
 for(const v of d.people)put(v.player?'hero':'npc',v,who(v.id),[v.group,v.tag,board().roster.includes(v.id)?'В составе карты':'В библиотеке'].filter(Boolean).join(' · '),v.pic.url)
 for(const v of Object.values(d.C)){
  const g=d.groups[v.group]
  put('card',v,v.title,(g?d.decks[g.batch].title+' / '+g.title:'Архив')+(isPublic(d,v.id)?'':' · Личное'),v.pic.url)
 }
 for(const v of mixer.items)if(groups[v.kind])put(v.kind,v,v.name,d.book[v.scene]?.title||'Весь проект',v.kind==='image'?v.url:null)
 const types=[['all','Все ресурсы'],['media','Все медиа'],...Object.entries(resourceKinds).map(([k,[t]])=>[k,t])]
 const category=types.some(([k])=>k===n.category)?n.category:'all'
 return `<div class="library14">
 <input type="search" placeholder="Имя, набор или сцена" aria-label="Искать в проекте" oninput="searchLibrary(this)">
 <div class="bar">${option(types,category,"treeOption('category',this.value)",'Ресурсы')}
 ${option([['normal','Порядок проекта'],['name','А → Я'],['reverse','Я → А']],n.sort,"treeOption('sort',this.value)",'Сортировка ресурсов')}</div>
 ${Object.entries(resourceKinds).map(([kind,[label,icon]])=>{
  if(category!=='all'&&category!==kind&&!(category==='media'&&['image','video','music','effect'].includes(kind)))return ''
  const rows=groups[kind]
  if(['name','reverse'].includes(n.sort))rows.sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true})*(n.sort==='reverse'?-1:1))
  return `<details open><summary>${svg(icon)} ${label} · ${rows.length}</summary>
  ${rows.map(({id,name,description,pic})=>`<div class="resource14" oncontextmenu="resourceMenu(event,'${kind}','${id}')">
  <button onclick="useResource('${kind}','${id}')">${pic?`<img loading="lazy" alt="" src="${esc(pic)}">`:svg(icon)}
  <span>${esc(name)}<small>${esc(description)}</small></span></button>
  ${iconBtn('dots','Действия · '+name,`resourceMenu(event,'${kind}','${id}')`)}</div>`).join('')}</details>`
 }).join('')}
 <small hidden>Совпадений нет</small></div>`
}
function searchLibrary(input){
 const root=input.closest('.library14')
 for(const row of root.querySelectorAll('.resource14'))row.hidden=!row.textContent.toLowerCase().includes(input.value.trim().toLowerCase())
 for(const group of root.querySelectorAll('details')){
  group.hidden=!!input.value&&!group.querySelector('.resource14:not([hidden])')
  if(input.value)group.open=true
 }
 root.lastElementChild.hidden=!!root.querySelector('details:not([hidden])')
}
function useResource(kind,id){
 if(kind==='map')return mapTo(id)
 if(kind==='page')return story(id)
 if(kind==='card')return viewCard(id)
 if(kind==='npc'||kind==='hero')return inspectActor(id)
 if(kind==='video')return openView('media',()=>{
  const n=nodeAt(pane.dataset.path)
  n.channel='video';n.sceneOnly=false;persistLayout();prepareFilm(id)
 })
 if(kind==='image'){
  const item=mediaEntry(id)
  return modal('detail',item.name,`<img style="width:100%" alt="" src="${esc(item.url)}">`,btn('В запас',`slotSet('b',{kind:'image',id:'${id}'});renderConsole();$('detail').close()`))
 }
 playAudio(id)
}
function resourceMenu(e,kind,id){
 if(mediaEntry(id)&&['music','effect','video','image'].includes(kind))return mediaMenu(e,id)
 const actor=kind==='hero'||kind==='npc'
 ctx7(e,[
  ['Открыть',()=>useResource(kind,id),resourceKinds[kind][1]],
  ...(kind!=='card'||d.C[id].group?[['Изменить',()=>smallEdit(actor?'person':kind,id),'author']]:[]),
  ...(actor&&!board().roster.includes(id)?[['В состав карты',()=>includeActor(id),'people']]:[]),
  ...(kind==='card'&&d.C[id].group?[['Весь раздел',()=>openDeck(d.groups[d.C[id].group].id),'cards']]:[]),
  ...(kind==='page'?[['Взять сцену в работу',()=>focusScene(id),'layers']]:[]),
  ...(kind==='map'?[['Свойства',()=>{chooseObject('map',id);openView('properties')},'controls']]:[]),
  ...(kind==='map'||actor||kind==='card'&&isPublic(d,id)?[['В запас',()=>{slotSet('b',{kind:actor?'face':kind==='card'?'note':'map',id});renderConsole()},'tv']]:[])
 ])
}
// Перетаскивание даёт предварительную позицию. При отпускании записываются только координаты.
function dragPoint(e,index){
 const el=e.currentTarget,id=mapId(),origin=[el.style.left,el.style.top]
 let next
 delete el.dataset.hit
 el.setPointerCapture(e.pointerId)
 el.onpointermove=ev=>{
  if(!next&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<4)return
  next=cursor(ev).map(v=>coord(v)*100)
  el.style.left=next[0]+'%';el.style.top=next[1]+'%';el.dataset.hit='1'
 }
 el.onpointerup=el.onpointercancel=ev=>{
  el.onpointermove=el.onpointerup=el.onpointercancel=null
  el.style.left=origin[0];el.style.top=origin[1]
  if(next&&ev.type==='pointerup')movePoint15(id,index,...next)
 }
}


// Выбор инструмента в окне и в схеме использует одинаковые группы.
const toolGroups=[
 ['Карты',['map','scene','mini','pins']],
 ['Текст',['book','toc','notes','log']],
 ['Существа и карточки',['people','creatures','sheet','cards','dice']],
 ['Показ и проект',['show','media','outline','properties']]
]
function groupPicker(e){
 const menu=contextPopup,rows=[...menu.querySelectorAll('button')].slice(-views.length)
 const anchor=e.currentTarget.getBoundingClientRect()
 menu.classList.add('groups14')
 const columns=document.createElement('div')
 columns.className='tools14'
 for(const [name,types] of toolGroups){
  const col=document.createElement('section')
  col.innerHTML=`<b>${name}</b>`
  for(const key of types)col.append(rows[views.findIndex(([type])=>type===key)])
  columns.append(col)
 }
 menu.append(columns)
 menu.style.left=clamp(anchor.left,6,innerWidth-menu.offsetWidth-6)+'px'
 menu.style.top=clamp(anchor.bottom+3,6,innerHeight-menu.offsetHeight-6)+'px'
}
function offerPin(e,path,k){
 e.preventDefault();e.stopPropagation()
 const n=nodeAt(path),pinned=n.pins.includes(k),row=e.currentTarget
 const menu=contextPopup,caption=menu.querySelector('.menuCaption')
 caption.innerHTML=`<strong>${editors[k].title}</strong> ${btn(pinned?'Открепить от окна':'Закрепить в этом окне','','tiny primary')}`
 caption.querySelector('button').onclick=()=>{
  rememberLayout()
  n.pins=pinned?n.pins.filter(v=>v!==k):[...n.pins,k]
  if(pinned)row.lastElementChild.remove()
  else row.insertAdjacentHTML('beforeend',svg('pin'))
  caption.textContent=editors[k].title+(pinned?' · откреплено':' · закреплено в этом окне')
  persistLayout();paint()
  row.focus({preventScroll:true})
 }
}
const patterns14=[
 ['Два столбца','x',.5,0,1],['Два ряда','y',.5,0,1],
 ['Ширма','x',.23,0,['','x',.7,1,2]],
 ['Справа два окна','x',.66,0,['','y',.5,1,2]],
 ['Два сверху','y',.64,['','x',.5,0,1],2],
 ['Четыре окна','x',.5,['','y',.5,0,1],['','y',.5,2,3]]
]
function patternGallery(){
 function diagram(p){
  if(!Array.isArray(p))return '<i></i>'
  return `<span style="flex-direction:${p[1]==='x'?'row':'column'}"><span style="flex:${p[2]}">${diagram(p[3])}</span><span style="flex:${1-p[2]}">${diagram(p[4])}</span></span>`
 }
 return `<div class="patterns14">${patterns14.map((p,i)=>`<button aria-label="${p[0]}" data-tip="Новая раскладка · ${p[0]}" onclick="createPattern(${i})">${diagram(p)}</button>`).join('')}</div>`
}
function createPattern(i){
 const pattern=patterns14[i]
 const types=leaves(spaces.items[inspected].tree).map(n=>n.type)
 function build(p){
  if(!Array.isArray(p))return leaf(types[p]||['map','book','outline','media'][p])
  return {axis:p[1],ratio:p[2],a:build(p[3]),b:build(p[4])}
 }
 spaces.items.push({key:uid('space'),name:uniqueName(pattern[0]),tree:build(pattern),floating:[]})
 persistLayout();paint();manageSpaces(spaces.items.length-1)
}
function readingPreview(page=s.resume?.page||s.bookmark?.page||s.page,block){
 const scene=d.book[page],index=d.pages.indexOf(scene)
 const ref=s.resume||s.bookmark
 const found=scene.blocks.findIndex(b=>b.id===ref?.id)
 const current=clamp(block??(found>=0?found:ref?.block||0),0,Math.max(0,scene.blocks.length-1))
 const leaf=scene.blocks[current],position=`'${page}',${current}`
 const link=step=>{
  const next=current+step
  const other=d.pages[index+step]
  if(scene.blocks[next])return `readingPreview('${page}',${next})`
  if(other)return `readingPreview('${other.id}',${step<0?other.blocks.length-1:0})`
 }
 const back=link(-1),forward=link(1)
 modal('reading14','Место чтения',`<div class="flow"><b>${esc(scene.title)}</b><small>${current+1} / ${scene.blocks.length}</small></div>
 <p class="readText14">${esc(leaf?.text||leaf?.title||leaf?.button||'Начало сцены')}</p>
 <div class="bar">${back?iconBtn('left','Предыдущий абзац',back):''}${forward?iconBtn('right','Следующий абзац',forward):''}
 ${btn('Мы здесь',`bookmark(${position});$('reading14').close()`,'tiny')}
 ${btn('Открыть в сценарии',`$('reading14').close();jumpLine({page:'${page}',block:${current}})`,'tiny primary push')}</div>`)
}
function watchText(now){
 const timer=s?.watch
 return timecode(((timer?.elapsed||0)+(timer?.start?Math.max(0,now-timer.start):0))/1000)
}
function watchAction(reset=false){
 const now=Date.now(),{start,elapsed}=s.watch||{elapsed:0}
 s.watch=reset?null:start?{elapsed:elapsed+Math.max(0,now-start)}:{elapsed,start:now}
 save();tickAlarm(now)
 if($('timer13').open)$('watchToggle14').textContent=s.watch?.start?'Остановить':s.watch?'Продолжить':'Старт'
}
function tickWatch(now){
 const active=!!s?.watch?.start,value=watchText(now)
 const label=active?'Остановить секундомер':s?.watch?'Продолжить секундомер':'Начать секундомер'
 const button=$('watch14')
 button.setAttribute('aria-label',label);button.dataset.tip=label
 fillPart(button,svg(active?'stop':'play')+(s?.watch?`<span>${value}</span>`:''))
 const out=$('elapsed14')
 if(out)out.textContent=value
 const timers=$('clocks15')
 if(timers&&!timers.hidden){
  fillPart(timers.firstElementChild,svg('watch14')+(s?.alarm?$('count13').textContent:'Таймер'))
  fillPart(timers.lastElementChild,svg(active?'stop':'play')+value)
  timers.lastElementChild.dataset.tip=label
 }
 const bottom=$('bottomTime14')
 if(bottom&&!bottom.hidden)bottom.textContent=[s?.alarm?$('count13').textContent:'',s?.watch?value:''].filter(Boolean).join(' / ')||'Таймер'
}

// Размеры — доли свободного пространства, отдельно для ленты и сетки.
function deskParts(){
 const space=spaces.items[spaces.active],order=partsFor(space)
 if(order.length){
  const types=moduleTypes(space)
  return {key:'widths',parts:order.map(k=>types[k]),owner:space,order}
 }
 const grid=dock.padGrid&&innerWidth>=950
 return {
  key:grid?'tilesWidth':'barWidth',owner:dock,order:[],
  parts:[
   ['.imageControls',246,1.1,'Изображение'],
   ['.sceneControls',dock.hideMoment?68:116,dock.hideMoment?0:.7,'Сценарий'],
   ...(grid?[['.ribbon12',164,.7,'Действия']]:[]),
   ['#levels12',dock.vertical?148:184,dock.vertical ? .45 : 1,'Микшер'],
   ['#soundControls',93,.04,'Воспроизведение']
  ]
 }
}
function layoutDesk(){
 const bar=$('playBar')
 if(!bar.clientWidth)return
 const {key,parts,owner,order}=deskParts(),grid=key==='tilesWidth',custom=!!order.length
 renderStrip(bar,spaces.items[spaces.active],order)
 bar.classList.toggle('custom15',custom)
 for(let i=1;i<parts.length;i++)if(!$('grip14_'+i))addGrip(i)
 bar.querySelectorAll('.grip14').forEach((h,i)=>h.hidden=i+1>=parts.length)
 bar.classList.toggle('tiles14',grid)
 if(!grid){
  const ribbon=bar.querySelector('.ribbon12')
  ribbon.style.gridColumn='';ribbon.style.gridRow=''
 }
 bar.dataset.labels=dock.padLabels||'both'
 if($('bottomTime14'))$('bottomTime14').hidden=!dock.bottomClock
 const available=bar.clientWidth-16-(parts.length-1)*10-parts.reduce((total,p)=>total+p[1],0)
 let weights=owner[key]
 if(!Array.isArray(weights)||weights.length!==parts.length||weights.some(w=>!Number.isFinite(w)||w<0)||!weights.some(Boolean))weights=parts.map(p=>p[2])
 const total=weights.reduce((a,b)=>a+b,0)
 const widths=parts.map((p,i)=>p[1]+Math.max(0,available)*weights[i]/total)
 bar.style.gridTemplateColumns=widths.map(v=>v+'px').join(' ')
 for(let i=0;i<parts.length;i++){
  const [sel,,,name]=parts[i],node=bar.querySelector(sel)
  node.style.gridColumn=String(i+1)
  node.style.gridRow=custom?'1':grid&&sel==='.ribbon12'?'1/3':'2'
  if(!i)continue
  const handle=$('grip14_'+i)
  handle.hidden=false
  handle.style.gridColumn=String(i+1)
  handle.setAttribute('aria-label',parts[i-1][3]+' / '+name)
  handle.setAttribute('aria-valuemin',parts[i-1][1])
  handle.setAttribute('aria-valuemax',Math.round(widths[i-1]+widths[i]-parts[i][1]))
  handle.setAttribute('aria-valuenow',Math.round(widths[i-1]))
 }

}
function changeWidth(i,delta,widths){
 const {key,parts,owner}=deskParts()
 const extra=widths.map((v,j)=>Math.max(0,v-parts[j][1]))
 const shift=clamp(delta,-extra[i-1],extra[i])
 extra[i-1]+=shift;extra[i]-=shift
 owner[key]=extra;layoutDesk()
}
function resetDesk(){
 delete spaces.items[spaces.active].widths;persistLayout()
 delete dock.barWidth;delete dock.tilesWidth;storeDock();layoutDesk()
}
function storeWidths(){
 if(deskParts().owner===dock)storeDock()
 else persistLayout()
}
function addGrip(i){
 const bar=$('playBar')
 const widths=()=>deskParts().parts.map(([sel])=>bar.querySelector(sel).getBoundingClientRect().width)

 const handle=document.createElement('span')
 handle.id='grip14_'+i;handle.className='grip14';handle.tabIndex=0
 handle.role='separator';handle.setAttribute('aria-orientation','vertical')
 handle.title='Изменить ширину · двойной щелчок сбрасывает пропорции'
 handle.ondblclick=resetDesk
 handle.onpointerdown=e=>{
  if(e.button)return
  e.preventDefault()
  const start=widths()
  handle.setPointerCapture(e.pointerId)
  handle.onpointermove=v=>changeWidth(i,v.clientX-e.clientX,start)
  handle.onlostpointercapture=()=>{handle.onpointermove=null;storeWidths()}
 }
 handle.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  changeWidth(i,e.key==='ArrowLeft'?-12:12,widths());storeWidths()
 }
 bar.append(handle)
}
function initDesk(){
 const bar=$('playBar')
 mountStrip(bar)
 for(let i=1;i<=4;i++)addGrip(i)
 new ResizeObserver(layoutDesk).observe(bar)
}
window.addEventListener('DOMContentLoaded',initDesk)
function deskSettings(){
 return `<div class="bar">${btn('Состав пульта','modulesDialog()','tiny primary')}${btn('Каналы микшера','busPanel()','tiny')}</div>
 <label>Высота пульта<input type="range" min="106" max="220" value="${dock.footer}" oninput="consoleHeight(+this.value);storeDock()"></label>
 <label>Закреплённые кнопки${option([['both','Значки и имена'],['icons','Только значки'],['names','Только имена']],dock.padLabels||'both','dock.padLabels=this.value;storeDock();layoutDesk()','Подписи кнопок')}</label>
 ${settingCheck('padGrid','Действия сеткой при ширине от 950 пикселей')}
 ${settingCheck('vertical','Вертикальный микшер')}
 ${settingCheck('bottomClock','Показывать таймер и секундомер на пульте')}
 ${settingCheck('hideMoment','Свернуть текст отметки «Мы здесь»')}
 ${settingCheck('hideSounds','Скрыть панель быстрых звуков')}
 <small>Потяните за разделитель между областями. Двойной щелчок вернёт исходные пропорции.</small>
 ${btn('Сбросить ширину областей','resetDesk()','tiny')}`
}
function settingCheck(key,title){
 return `<label class="toggle"><input type="checkbox" ${dock[key]?'checked':''} onchange="dock['${key}']=this.checked;storeDock();paint();updateClock()">${title}</label>`
}
