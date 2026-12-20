'use strict'
// Ссылки принадлежат партии. Узлы раскладки хранят только тип окна и геометрию.
const objectKinds={scene:'Сцена',map:'Карта',person:'Персонаж',token:'Жетон',pin:'Точка',block:'Абзац',card:'Карточка',event:'Событие'}
const linkedTypes={map:'map',mini:'map',people:'map',pins:'map',sheet:'person',book:'scene',properties:'*',media:'scene'}
function localIds(items,prefix,identity){
 const used=new Set()
 for(const item of items){
  let id=item.id
  if(!safe(id)||used.has(id)){
   // В старых файлах ключи могут отсутствовать. Одинаковое содержимое
   // получает тот же ключ при повторном чтении исходного файла.
   let hash=0
   for(const ch of JSON.stringify(identity(item)))hash=(Math.imul(31,hash)+ch.codePointAt(0))>>>0
   id=prefix+'_'+hash.toString(36)
   const base=id
   for(let i=2;used.has(id);i++)id=base+'_'+i
   item.id=id
  }
  used.add(id)
 }
}
function prepareObjects(D){
 for(const page of D.pages)localIds(page.blocks,'текст',b=>[b.text,b.type,b.open])
 for(const map of D.maps)localIds(map.points,'точка',p=>[p.title,p.x,p.y,p.open,p.go])
}
function restoreLinks(D,x,y){
 localIds(y.events,'событие',e=>[e.time,e.who,e.text,e.card])
 for(const map of D.maps){
  const board=y.boards[map.id]
  // Старые выпуски сохраняли открытые точки без ID через координаты и номер.
  const old=new Map(map.points.map((point,j)=>[pointKey({x:point.x,y:point.y},j),point.id]))
  board.shown=board.shown.map(id=>old.get(id)||id)
 }
 y.reading=D.book[x.reading]?x.reading:y.page
 y.lastMaps=dict()
 for(const p of D.pages){
  const m=D.m[x.lastMaps?.[p.id]]
  if(m&&(m.page===p.id||p.map===m.id))y.lastMaps[p.id]=m.id
 }
 function decode(o){
  if(o?.project!==D.a.id||!Object.hasOwn(objectKinds,o.kind)||!safe(o.id))return null
  return {project:D.a.id,kind:o.kind,id:o.id,source:safe(o.source)?o.source:'',label:String(o.label||'').slice(0,160)}
 }
 y.active=decode(x.active)||{project:D.a.id,kind:'scene',id:y.page}
 y.links=dict();y.receivers=dict()
 for(const node of spaces.items.flatMap(item=>leaves(item.tree))){
  if(y.roles[x.receivers?.[node.id]])y.receivers[node.id]=x.receivers[node.id]
  const ref=decode(x.links?.[node.id]),type=linkedTypes[node.type]
  if(ref&&(type==='*'||type===ref.kind))y.links[node.id]=ref
 }
}
function resolveObject(o){
 if(!o||o.project!==d.a.id)return
 const {kind,id,source}=o
 switch(kind){
  case 'scene':return d.book[id]
  case 'map':return d.m[id]
  case 'person':return d.h[id]
  case 'pin':return d.m[source]?.points.find(p=>p.id===id)
  case 'token':return s.boards[source]?.tokens.find(t=>t.key===id)
  case 'card':return d.C[id]
  case 'block':return d.book[source]?.blocks.find(b=>b.id===id)
  case 'event':return s.events.find(e=>e.id===id)
 }
}
function objectName(ref,obj=resolveObject(ref)){
 if(!obj)return ref.label||ref.id
 if(ref.kind==='token')return who(obj.id)
 if(ref.kind==='event')return logTitle(obj)||stamp(obj)
 return obj.name||obj.title||obj.text||ref.id
}
function reference(kind,id,source=''){
 const ref={project:d.a.id,kind,id,source}
 ref.label=String(objectName(ref)).slice(0,160)
 return ref
}
function chooseObject(kind,id,source='',update=true){
 const ref=reference(kind,id,source),obj=resolveObject(ref)
 if(!obj)return
 s.active=ref
 if(kind==='person'||kind==='token')s.current=kind==='person'?id:obj.id
 if(update)paint()
}
function chooseToken(id){
 const token=board().tokens.find(t=>t.id===id)
 token.key??=uid('жетон')
 chooseObject('token',token.key,mapId(),false)
}
function bound(area=pane){
 if(!area?.isConnected)return null
 const ref=s.links[area.dataset.uid],type=linkedTypes[area.dataset.view]
 return ref&&(type==='*'||type===ref.kind)?ref:null
}
function mapId(area=pane){
 const ref=bound(area)
 if(ref?.kind==='map')return ref.id
 if(area?.dataset.view==='properties'){
  const obj=ref||s.active
  if(obj.kind==='map')return obj.id
  if(['pin','token'].includes(obj.kind))return obj.source
 }
 return s.map
}
function sheetId(){return bound()?.id||s.current}
function readId(){return bound()?.id||s.reading}
function mediaScene(){return bound()?.id||s.page}
function paneRef(type){
 switch(type){
  case 'sheet':return reference('person',s.current)
  case 'book':return reference('scene',s.reading)
  case 'media':return reference('scene',s.page)
  case 'properties':return s.active
  default:return reference('map',s.map)
 }
}
function toggleLink(){
 const key=pane.dataset.uid
 if(bound())delete s.links[key]
 else s.links[key]=paneRef(pane.dataset.view)
 paint()
}
function linkButton(type){
 if(!linkedTypes[type])return ''
 const ref=bound()
 const hint=ref?'Следовать за выбором':'Закрепить объект'
 return iconBtn(ref?'lock':'link',hint,'toggleLink()',ref?'picked objectLock':'objectLock')
  .replace('<button ',`<button aria-pressed="${!!ref}" `)
}
function focusScene(id,map=s.lastMaps[id]||d.book[id].map){
 s.page=id;s.reading=id;s.map=map;s.lastMaps[id]=map
 selected=null;pinIndex=-1
 chooseObject('scene',id,'',false)
 paint()
}
function activePoint(){
 const ref=s.active
 return ref.kind==='pin'&&ref.source===mapId()?d.m[ref.source].points.findIndex(p=>p.id===ref.id):-1
}
function propChoices(kind){
 const rows=[]
 const add=(id,source='')=>{
  const ref=reference(kind,id,source)
  const from=kind==='block'?d.book[source]:d.m[source]
  rows.push({ref,label:(from?(from.title||from.name)+' · ':'')+objectName(ref)})
 }
 if(kind==='pin'||kind==='token'){
  for(const m of d.maps){
   if(kind==='pin')for(const p of m.points)add(p.id,m.id)
   else for(const t of s.boards[m.id].tokens)add(t.key,m.id)
  }
 }else if(kind==='block'){
  for(const p of d.pages)for(const b of p.blocks)add(b.id,p.id)
 }else for(const item of ({scene:d.pages,map:d.maps,person:d.people,card:Object.values(d.C),event:s.events})[kind])add(item.id)
 return rows
}
function listObjects(el){
 const box=el.closest('details'),list=box.querySelector('.objectList'),query=box.querySelector('input').value.toLowerCase()
 list.replaceChildren()
 for(const {ref,label} of propChoices(box.querySelector('select').value)){
  if(!label.toLowerCase().includes(query))continue
  const b=document.createElement('button')
  b.textContent=label;b.className='tile'
  b.onclick=()=>{
   box.open=false
   if(bound()){s.links[pane.dataset.uid]=ref;paint()}
   else chooseObject(ref.kind,ref.id,ref.source)
  }
  list.append(b)
 }
 if(!list.childElementCount)list.textContent='Нет объектов'
}
function propertiesUI(){
 const ref=bound()||s.active, obj=resolveObject(ref),{kind,id,source}=ref
 const search=`<details class="objectSearch" ontoggle="if(this.open)listObjects(this)"><summary>Выбрать объект</summary>
 ${option(Object.entries(objectKinds),kind,'listObjects(this)','Тип объекта')}
 <input type="search" placeholder="Поиск" aria-label="Поиск объекта" oninput="listObjects(this)"><div class="objectList"></div></details>`
 if(!obj)return search+missingObject(ref)
 const parent=kind==='block'?d.book[source]:d.m[source]
 let html=search+`<div class="k">${objectKinds[kind]}${parent?' · '+esc(parent.title||parent.name):''}</div><h3>${esc(String(objectName(ref,obj)).slice(0,100))}</h3>`
 const edit=(type,key=id,index=-1)=>btn('Изменить в приключении',`smallEdit('${type}','${key}',${index})`,'tiny')
 switch(kind){
  case 'scene':
   html+=`<small>Основная карта · ${esc(d.m[obj.map].name)}</small><div class="bar">${btn('В работу',`focusScene('${id}')`,'primary tiny')}${btn('Читать',`story('${id}')`,'tiny')}</div>`+edit('page')
   break
  case 'map':{
   const b=s.boards[id]
   html+=`<small>${esc(d.book[obj.page].title)} · На поле ${b.tokens.length} из ${b.roster.length}</small>
    <label class="toggle"><input type="checkbox" ${b.visible?'checked':''} onchange="gridEdit('visible',this.checked)">Сетка в партии</label>
    <label>Столбцов<input type="number" min="4" max="80" value="${b.cols}" onchange="gridEdit('cols',Math.round(clamp(this.value,4,80)))"></label>`
   html+=btn('К карте',`mapTo('${id}')`,'tiny')+edit('map')
   break
  }
  case 'token':{
   const b=s.boards[source]
   html+=`<small>Клетка · ${esc(cell(obj,b,parent.pic))}</small>
    <div class="vital7">${['x','y'].map(k=>`<label>${k.toUpperCase()} %<input type="number" min="0" max="100" value="${+(100*obj[k]).toFixed(2)}" onchange="shiftToken('${k}',this.value)"></label>`).join('')}</div>
    <label class="toggle"><input type="checkbox" ${obj.hidden?'':'checked'} onchange="tokenVisible(this.checked)">Виден игрокам</label>`
   html+=btn('К персонажу',`chooseObject('person','${obj.id}')`,'tiny')+btn('Открыть лист',`inspectActor('${obj.id}')`,'tiny')
   break
  }
  case 'person':{
   const r=s.roles[id]
   html+=`<div class="propFace"><img src="${obj.pic.url}" alt=""><div>${esc(obj.tag||'')}<small>${r?'Игрок · партия':'NPC'}</small></div></div>`
   if(r)html+='<div class="vital7">'+roleField(id,'hp','Хиты',true)+roleField(id,'max','Макс.',true)+roleField(id,'ac','КД',true)+'</div>'+roleField(id,'status','Состояние')
   else html+=`<small>Хиты ${esc(obj.hp??'—')} · КД ${esc(obj.ac??'—')}</small>`
   html+=btn('Открыть лист',`inspectActor('${id}')`,'tiny')+edit('person')
   break
  }
  case 'pin':{
   const n=parent.points.indexOf(obj)
   html+=`<p>${esc(d.groups[obj.open]?.title||d.m[obj.go]?.name||'Метка')}</p><label class="toggle"><input type="checkbox" ${revealed(obj,n)?'checked':''} onchange="reveal(${n},this.checked)">Обводка для игроков</label>`+edit('pin',source,n)
   break
  }
  case 'block':
   html+=`<p>${esc(obj.text)}</p>`+edit('block',source,parent.blocks.indexOf(obj))
   break
  case 'card':
   html+=`<img class="propCard" src="${obj.pic.url}" alt=""><small>${isPublic(d,id)?'Общая':'Личная'}</small><p>${esc(obj.text||'')}</p>`+btn('Открыть',`viewCard('${id}')`,'tiny')
   if(obj.group)html+=edit('card')
   break
  case 'event':
   html+=`<small>${esc(stamp(obj))} · ${esc(obj.place||'')}</small><p>${esc(eventHeroes(obj).map(who).join(', '))}</p>`
   if(!obj.card)html+=`<label>Текст записи<textarea rows="5" data-event="${id}" oninput="updateRecord(this)" onchange="paint()">${esc(obj.text||'')}</textarea></label>`
   break
 }
 return '<div class="inspector">'+html+'</div>'
}
function missingObject(ref){
 return `<div class="hint">Объект недоступен · ${esc(ref.label||ref.id)}${bound()?btn('Снять закрепление','toggleLink()','tiny'):''}</div>`
}
function updateRecord(el){
 const row=s.events.find(e=>e.id===el.dataset.event)
 if(!row)return
 row.text=el.value
 for(const field of document.querySelectorAll('[data-event="'+row.id+'"]'))if(field!==el)field.value=row.text
 save()
}
function tokenVisible(visible){
 const t=resolveObject(bound()||s.active)
 t.hidden=!visible;commit()
}
function shiftToken(axis,percent){
 const t=resolveObject(bound()||s.active),b=board(),next={...t}
 next[axis]=clamp(percent,0,100)/100
 position(next,next.x,next.y)
 if(b.tokens.some(z=>z!==t&&cell(z,b,d.m[mapId()].pic)===cell(next,b,d.m[mapId()].pic))){
  toast('Место занято');pane.querySelector('.areaBody').markup=null;paint();return
 }
 Object.assign(t,next);commit()
}

function recipient(area=pane){
 if(!$('drawer').open&&area?.dataset.view==='cards')return s.receivers[area.dataset.uid]||s.target
 return s.target
}
function setRecipient(id){
 if(!s.roles[id])return
 if(!$('drawer').open&&pane?.dataset.view==='cards')s.receivers[pane.dataset.uid]=id
 else s.target=id
}
function selectFromArea(e){
 if(e.target.closest('button,select,input,textarea,a,summary,[contenteditable]'))return
 const row=e.target.closest('[data-card],[data-block],[data-scene],[data-record]')
 if(!row)return
 const {card,block,scene,record}=row.dataset
 if(card)chooseObject('card',card)
 if(block)chooseObject('block',block,row.closest('[data-scene]').dataset.scene)
 if(scene)chooseObject('scene',scene)
 if(record)chooseObject('event',record)
}
function objectActions(e){
 if(e.defaultPrevented||e.target.closest('input,textarea,select,[contenteditable]'))return
 const row=e.target.closest('[data-record],[data-block]')
 if(!row)return
 const {record,block}=row.dataset
 const props=()=>openView('properties')
 if(record){
  const item=s.events.find(v=>v.id===record)
  ctx7(e,[['Свойства записи',()=>{chooseObject('event',record);props()},'controls'],
   ...(d.h[item.who]?[['Лист героя',()=>inspectActor(item.who),'sheet']]:[]),
   ...(item.card&&d.C[item.card]?[['Открыть карточку',()=>viewCard(item.card),'cards']]:[]),
   ['Удалить запись',()=>undo(s.events.indexOf(item)),'x']])
 }else if(block){
  const id=row.closest('[data-scene]').dataset.scene,n=d.book[id].blocks.findIndex(t=>t.id===block)
  ctx7(e,[['Свойства абзаца',()=>{chooseObject('block',block,id);props()},'controls'],
   ['Мы здесь',()=>bookmark(id,n),'flag'],['Взять сцену в работу',()=>focusScene(id),'layers'],
   ['Править абзац',()=>smallEdit('block',id,n),'pen']])
 }
}
// Временная область не изменяет дерево и закрывается без отмены правок.
let peek=null
function mapEntryMenu(e,id){
 ctx7(e,[['Карта в работу',()=>focusScene(d.m[id].page,id),'layers'],
  ['Свойства карты',()=>{chooseObject('map',id);openView('properties')},'controls'],
  ['Закрепить для возврата',()=>{s.pinned=id;s.follow=false;paint()},'pin'],
  ['Показать карту игрокам',()=>present('map',id),'tv']])
}
function closePeek(){
 if(!peek)return
 delete s.links[peek.id];delete s.receivers[peek.id];delete paneDecks[peek.id]
 peek=null;paint()
}
function peekView(type){
 peek={type,id:'quick_'+type,pins:[]}
 paint()
}
function openView(type,select,after){
 const free=n=>n.type===type&&!s.links[n.id]
 const find=()=>Array.from(document.querySelectorAll('.area')).find(a=>a.dataset.view===type&&!bound(a))
 function show(){
  const area=find()
  if(!area)return
  inPane(area,()=>select?.())
  const tab=['map','book','sheet'].indexOf(type)
  if(tab!==-1)s.tab=tab
  paint()
  const current=find()
  if(!current)return
  current.classList.add('focusArea')
  setTimeout(()=>current.classList.remove('focusArea'),600)
  inPane(current,()=>after?.(current))
 }
 if(find())return show()
 const origin=pane?.isConnected&&pane.dataset.path!=='p'?pane:document.querySelector('#main .area')
 const choices=[]
 for(const [i,item] of spaces.items.entries()){
  if(leaves(item.tree).some(free))choices.push([item.name,()=>switchSpace(i)])
 }
 const count=choices.length
 const path=origin.dataset.path
 const method=dock['open_'+type]||(['sheet','cards','properties','media'].includes(type)?'peek':'space')
 if(method!=='ask'){
  if(method==='space'&&count)choices[0][1]()
  else if(method==='new')createSpace(type)
  else if(['right','below'].includes(method)&&maximized===null){
   if(!splitArea(path,method==='right'?'x':'y',.5,false,type))peekView(type)
  }else peekView(type)
  return show()
 }
 if(maximized===null){
  choices.push(['Справа',()=>splitArea(path,'x',.5,false,type)],['Снизу',()=>splitArea(path,'y',.5,false,type)])
 }
 choices.push(['Временно',()=>peekView(type)],['Новое пространство',()=>createSpace(type)])
 modal('spacesDialog','Открыть · '+editors[type].title,'<div class="spaceList destinations"></div>')
 const list=$('spacesDialog').querySelector('.spaceList')
 for(const [label,run] of choices){
  const button=document.createElement('button')
  button.textContent=label
  button.onclick=()=>{$('spacesDialog').close();run();show()}
  list.append(button)
 }
}
function destinationSettings(){
 const choices=[['peek','Временно справа'],['space','Готовая раскладка'],['right','Разделить справа'],['below','Разделить снизу'],['new','Новое пространство'],['ask','Спрашивать']]
 return '<div class="k">Если свободного окна нет</div><div class="destinationGrid">'+['sheet','cards','book','map','properties','media','notes','toc'].map(type=>{
  const name=editors[type].title
  return `<label>${name}${option(choices,dock['open_'+type]||(['sheet','cards','properties','media'].includes(type)?'peek':'space'),"dock.open_"+type+"=this.value;storeDock()","Открытие · "+name)}</label>`
 }).join('')+'</div>'
}
function quickScenes(e){
 dockPopup(e,d.pages.map(p=>[p.title,()=>focusScene(p.id),p.id===s.page?'check':'book']),'Взять сцену в работу')
}
function quickSpace(e){
 dockPopup(e,[['Копия текущей',()=>duplicateSpace(spaces.active),'copy'],
  ...Object.entries(presets).map(([key,[title]])=>[title,()=>createSpace(key),'split']),
  ...views.map(([key,title])=>[title,()=>createSpace(key),editors[key].icon])],'Создать рабочее пространство')
}
function spaceContext(e,index){
 const item=spaces.items[index]
 const move=step=>{
  const active=spaces.items[spaces.active]
  spaces.items.splice(index,1);spaces.items.splice(index+step,0,item)
  spaces.active=spaces.items.indexOf(active);persistLayout();spaceBar()
 }
 ctx7(e,[['Создать копию',()=>duplicateSpace(index),'copy'],
  ['Переименовать',()=>{switchSpace(index);manageSpaces();$('spaceName').select()},'pen'],
  ...(index?[['Переместить влево',()=>move(-1),'left']]:[]),
  ...(index<spaces.items.length-1?[['Переместить вправо',()=>move(1),'right']]:[]),
  ['Управление пространствами',manageSpaces,'gear']])
}
function duplicateSpace(index,name){
 const item=spaces.items[index],tree=structuredClone(item.tree)
 for(const n of leaves(tree)){
  const id=n.id;n.id=uid('pane');copyPaneState(id,n.id)
 }
 const i=spaces.items.push({name:name||uniqueName(item.name.slice(0,24)+' · копия'),tree})-1
 $('spacesDialog').close();switchSpace(i)
}
function spaceDiagram(tree){
 if(!tree.axis)return `<span data-tip="${editors[tree.type].title}">${svg(editors[tree.type].icon)}</span>`
 return `<div style="flex-direction:${tree.axis==='x'?'row':'column'}"><div style="flex:${tree.ratio}">${spaceDiagram(tree.a)}</div><div style="flex:${1-tree.ratio}">${spaceDiagram(tree.b)}</div></div>`
}
function manageSpaces(){
 const name=spaces.items[spaces.active].name
 modal('spacesDialog','Рабочие пространства',`<div class="spaceGrid">
 <section><div class="k">На панели</div><div class="spaceList">${spaceList()}</div></section>
 <section><div class="diagram">${spaceDiagram(layout)}</div>
 <form onsubmit="event.preventDefault();saveSpace(false)">
 <div class="spaceLine"><input id="spaceName" aria-label="Название" value="${esc(name)}" required maxlength="32">
 <button id="moveLeft" type="button" aria-label="Переместить раскладку влево" onclick="moveSpace(-1)" ${spaces.active===0?'disabled':''}>${svg('left')}</button>
 <button id="moveRight" type="button" aria-label="Переместить раскладку вправо" onclick="moveSpace(1)" ${spaces.active===spaces.items.length-1?'disabled':''}>${svg('right')}</button></div>
 <p id="spaceError" role="alert"></p>
 <div class="bar"><button class="tiny" type="submit">Переименовать</button><button class="tiny" type="button" onclick="saveSpace(true)">Создать копию</button>
 ${spaces.items.length>1?iconBtn('x','Удалить раскладку','removeSpace()','danger push'):''}</div></form>
 <hr><div class="k">Создать из шаблона или окна</div>
 <div class="spaceLine"><select id="spacePreset" aria-label="Основа пространства" onchange="previewSpace(this)">
 <optgroup label="Три створки">${Object.entries(presets).map(([key,[name]])=>`<option value="${key}">${name}</option>`).join('')}</optgroup>
 <optgroup label="Одно окно">${views.map(([key,title])=>`<option value="${key}">${title}</option>`).join('')}</optgroup></select>
 ${btn('Создать пространство',"createSpace($('spacePreset').value)",'tiny primary')}</div></section></div>`)
}
function previewSpace(select){
 $('spacesDialog').querySelector('.diagram').innerHTML=spaceDiagram(newSpace(select.value).tree)
}


// Быстрый выбор меняет ровно одно значение. ПКМ открывает команды предмета.
function enableChoiceSearch(menu){
 const rows=[...menu.querySelectorAll('button')]
 if(rows.length<9)return
 const input=document.createElement('input')
 input.type='search';input.placeholder='Поиск…';input.className='menuSearch'
 input.setAttribute('aria-label','Поиск в меню')
 input.oninput=()=>{
  for(const b of rows)b.hidden=!b.textContent.toLowerCase().includes(input.value.trim().toLowerCase())
 }
 input.onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();rows.find(b=>!b.hidden)?.click()}
 }
 menu.insertBefore(input,rows[0]);input.focus({preventScroll:true})
}
function navigatePopup(e){
 if(!['ArrowDown','ArrowUp'].includes(e.key))return
 e.preventDefault();e.stopPropagation()
 const rows=[...e.currentTarget.querySelectorAll('button:not([hidden])')]
 if(!rows.length)return
 const i=rows.indexOf(e.target)
 const offset=e.key==='ArrowDown'?1:-1
 rows[(i<0?(offset===1?0:rows.length-1):(i+offset+rows.length)%rows.length)].focus()
}

function syncRole(input){
 const {role,key}=input.dataset
 for(const other of document.querySelectorAll(`[data-role="${role}"][data-key="${key}"]`)){
  if(other!==input)other.value=s.roles[role][key]
 }
}
