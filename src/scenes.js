'use strict'
// Страница сценария задаёт исходную сцену. Состав и представления живут отдельно
// от библиотеки. Никогда не заменяем текущую партию стартовой расстановкой.
const listOf=v=>Array.isArray(v)?v:[]
const lineOf=v=>typeof v==='string'?v.trim().slice(0,120):''
const tagsOf=v=>[...new Set(lineOf(v).split(/[,;]+/).map(t=>t.trim()).filter(Boolean))]
const idList=(v,items)=>[...new Set(listOf(v).filter(id=>safe(id)&&items[id]))]
const effects12={show:'Показать',hide:'Скрыть',pulse:'Подсветить',sound:'Эффект',music:'Музыка',view:'Открыть вид',broadcast:'Показать карту',swap:'Обменять слоты',video:'Показать ролик',image:'Показать изображение'}
function readPads(items){
 return listOf(items).filter(p=>p&&lineOf(p.title)).map(p=>({
  id:safe(p.id)?p.id:uid('кнопка'),title:lineOf(p.title),panel:lineOf(p.panel)||'Игра',...readLooks(p),
  steps:listOf(p.steps).filter(q=>q&&Object.hasOwn(effects12,q.op)).map(q=>({op:q.op,duration:Object.hasOwn(flashes,q.duration)?q.duration:'',filter:lineOf(q.filter),target:safe(q.target)?q.target:'',except:lineOf(q.except)}))
 })).filter(p=>p.steps.length)
}
function recoverScenes(D,x,y){
 const original=D.a.director||{},raw=x.director||original
 const dir=y.director={pages:dict(),maps:dict()}
 y.cargo=dict();y.workspaceTabs=listOf(x.workspaceTabs??x.tabs?.[y.page]?.ids).filter(safe)
 for(const p of D.pages){
  const q=raw.pages?.[p.id]||original.pages?.[p.id]||{}
  dir.pages[p.id]={pinned:q.pinned!==false,panel:lineOf(q.panel),pads:readPads(q.pads),
   sounds:listOf(q.sounds).filter(v=>v&&safe(v.target)&&lineOf(v.title)).map(v=>({...readLooks(v),title:lineOf(v.title),target:v.target})),
   playlist:lineOf(q.playlist),
   cast:idList(q.cast,D.h),refs:idList(q.refs,D.book)}
 }
 for(const m of D.maps){
  const q=raw.maps?.[m.id]||original.maps?.[m.id]||{}
  const meta=dir.maps[m.id]={parent:safe(q.parent)&&D.m[q.parent]&&q.parent!==m.id?q.parent:'',style:lineOf(q.style),tokens:dict()}
  const owner=D.pages.find(p=>p.map===m.id)
  meta.scene=owner?.id||((safe(q.scene)&&D.book[q.scene])?q.scene:m.page)
  const b=y.boards[m.id]
  if(!x.boards?.[m.id]&&q.start){
   const start=q.start
   b.tokens=listOf(start.tokens).filter(t=>D.h[t?.id]&&safe(t.id)).map(t=>({id:t.id,key:uid('жетон'),hidden:!!t.hidden,x:coord(t.x),y:coord(t.y),angle:clamp(t.angle,-360,360),size:clamp(t.size||1,.4,3)}))
   b.roster=[...new Set([...idList(start.roster,D.h),...b.tokens.map(t=>t.id)])]
   b.shown=listOf(start.shown).filter(safe)
  }
  if(q.start)meta.start=structuredClone(q.start)
  for(const [key,t] of Object.entries(q.tokens||{})){
   if(!/^[ap]_/.test(key)||!safe(key.slice(2))||!t)continue
   meta.tokens[key]={folder:lineOf(t.folder),tags:lineOf(t.tags),private:!!t.private,kind:lineOf(t.kind),
    pad:safe(t.pad)?t.pad:'',to:safe(t.to)&&D.m[t.to]?t.to:'',entrance:safe(t.entrance)?t.entrance:'',action:['selected','party','send'].includes(t.action)?t.action:'look'}
  }
  for(const p of m.points){
   const key=m.id+'/'+p.id,owner=x.cargo?.[key]
   if(safe(owner)&&D.h[owner])y.cargo[key]=owner
  }
 }
 for(const p of D.pages){
  const last=x.lastMaps?.[p.id]
  if(dir.maps[last]?.scene===p.id)y.lastMaps[p.id]=last
 }
 if(!x.page)y.map=D.book[y.page].map
 if(D.a.tavern&&!x.v)for(const r of Object.values(y.roles))r.active=true
 if(Number.isFinite(x.alarm?.until))y.alarm={until:x.alarm.until,title:lineOf(x.alarm.title),done:!!x.alarm.done,chime:!!x.alarm.chime}
 y.resume=D.book[x.resume?.page]&&safe(x.resume?.id)?{page:x.resume.page,id:x.resume.id}:null
 if(Number.isFinite(x.watch?.elapsed))y.watch={elapsed:Math.max(0,x.watch.elapsed),start:Number.isFinite(x.watch.start)?x.watch.start:0}
 y.slotB=readSlot(D,x.slotB)
 y.reserve=listOf(x.reserve).map(t=>readSlot(D,t)).filter(Boolean)
}
// Сохранение расстановки — отдельная команда автора. Случайные ходы партии
// не становятся исходными координатами для следующей группы.
function sceneBlueprint(){return structuredClone(s.director)}
function captureStart(scene=s.page){
 if(!canPrepare())return
 const dir=s.director
 for(const id of sceneMaps(scene)){
  const {tokens,shown,roster}=s.boards[id]
  dir.maps[id].start=structuredClone({tokens,shown,roster})
 }
 save()
 toast('Расстановка подготовлена. Ctrl+S запишет её в файл приключения.')
}
const sceneInfo=(id=s.page)=>s.director.pages[id]
const mapInfo=(id=s.map)=>s.director.maps[id]
function sceneMaps(id){
 return [...new Set([d.book[id].map,...d.maps.filter(m=>mapInfo(m.id).scene===id).map(m=>m.id)])]
}
let markedTokens=new Set(),markedMap='',lastBatch=null
function enterView(id,page=mapInfo(id).scene){
 if(!d.m[id]||!d.book[page])return
 const changed=s.page!==page
 s.page=page;s.map=id;s.lastMaps[page]=id
 if(changed)s.reading=page
 selected=null;pinIndex=-1;markedTokens.clear()
 chooseObject('map',id,'',false)
 paint()
}
function tokenRows(id){
 const m=d.m[id],b=s.boards[id],meta=mapInfo(id)
 const rows=[]
 function add(key,name,folder,v,index){
  const data=meta.tokens[key]||{},actor=index===undefined
  const type=actor?'Персонаж':data.kind||(v.go?'Переход':v.open?'Предмет':'Метка')
  const owner=actor?'':s.cargo[id+'/'+v.id]
  rows.push({key,name,folder:data.folder||folder,tags:tagsOf(data.tags),type,data,actor,id,v,index,owner,
   visible:!owner&&!data.private&&(actor?!v.hidden:revealed(v,index,b)),x:actor?v.x:v.x/100,y:actor?v.y:v.y/100})
 }
 for(const t of b.tokens)add('a_'+t.id,who(t.id),d.h[t.id].player?'Герои':'Существа',t)
 m.points.forEach((p,i)=>add('p_'+p.id,p.title,p.go?'Переходы':p.open?'Предметы':'Точки',p,i))
 return rows
}
function findToken(id,key){return tokenRows(id).find(r=>r.key===key)}
function secret(id,key){return !!mapInfo(id).tokens[key]?.private}
function toggleToken(row,visible){
 if(!row||row.data.private||row.owner)return
 if(row.actor)row.v.hidden=!visible
 else{
  const b=s.boards[row.id],shown=new Set(b.shown)
  if(visible)shown.add(row.v.id);else shown.delete(row.v.id)
  b.shown=[...shown]
 }
}
function updateStageMap(id){
 paint()
 const target=stage.busy?stage.pending:stage.live
 if(!stage.paused&&target?.kind==='map'&&target.id===id&&panelState())present('map',id)
}
function matchesRow(r,filter){
 const has=f=>f==='*'||f===r.key||f===r.type||r.folder===f||r.folder.startsWith(f+'/')||r.tags.includes(f)
 return !r.owner&&!r.data.private&&!!filter&&tagsOf(filter).length>0&&tagsOf(filter).every(has)
}
function hitSet(id,step){
 return tokenRows(id).filter(r=>matchesRow(r,step.filter)&&(!step.except||!matchesRow(r,step.except)))
}
function runBatch(id,step){
 return batchRows(id,step,hitSet(id,step))
}
function batchRows(id,step,rows){
 if(!rows.length)return toast('Нет доступных токенов · '+d.m[id].name)
 if(step.op==='pulse')return pulseRows(id,rows,step.duration)
 lastBatch={id,items:rows.map(r=>[r.key,r.visible])}
 for(const r of rows)toggleToken(r,step.op==='show')
 updateStageMap(id)
}
function undoBatch(){
 if(!lastBatch)return
 const {id,items}=lastBatch;lastBatch=null
 for(const [key,on] of items)toggleToken(findToken(id,key),on)
 updateStageMap(id)
}
function tokenEye(id,key){
 const r=findToken(id,key)
 if(!r||r.data.private||r.owner)return
 runBatch(id,{op:r.visible?'hide':'show',filter:key})
}
function selectGroup(id,person){
 if(markedMap!==id){markedMap=id;markedTokens.clear()}
 if(markedTokens.has(person))markedTokens.delete(person);else markedTokens.add(person)
 paint()
}
function tokenDoor(row){
 return row.data.to||(row.data.kind==='Переход'||!row.data.kind?row.v.go:'')
}
function moveTravelers(row,action){
 const target=tokenDoor(row)
 if(!d.m[target]||target===row.id)return toast('Выберите другой вид назначения')
 const source=s.boards[row.id],dest=s.boards[target]
 const travelers=source.tokens.filter(z=>action==='party'?s.roles[z.id]?.active:markedMap===row.id&&markedTokens.has(z.id))
 if(action!=='look'&&!travelers.length)return toast('Выберите участников флажками в дереве или Shift + щелчок на карте')
 if(action!=='look'){
  if(travelers.some(t=>dest.tokens.some(z=>z.id===t.id)))return toast('Герой уже есть на целевой карте. Снимите дубликат перед переходом.')
  const landing=d.m[target].points.find(p=>p.id===row.data.entrance)
  const spots=[],n=dest.cols,h=Math.min(500,rows(dest,d.m[target].pic))
  for(let j=0;j<h*n;j++){
   const x=(j%n+.5)/n,y=(Math.floor(j/n)+.5)/h
   if(dest.tokens.some(t=>Math.hypot((x-t.x)*n,(y-t.y)*h)<.7))continue
   spots.push({x,y,dist:Math.hypot(x-(landing?.x??50)/100,y-(landing?.y??50)/100)})
  }
  if(spots.length<travelers.length)return toast('Недостаточно свободных клеток у выхода')
  spots.sort((a,b)=>a.dist-b.dist)
  for(const t of travelers){
   source.tokens.splice(source.tokens.indexOf(t),1)
   source.roster=source.roster.filter(v=>v!==t.id)
   const {x,y}=spots.shift()
   dest.tokens.push({...t,x,y})
   if(!dest.roster.includes(t.id))dest.roster.push(t.id)
   const key='a_'+t.id
   const sourceInfo=mapInfo(row.id).tokens[key],targetInfo=mapInfo(target).tokens[key]
   if(sourceInfo)mapInfo(target).tokens[key]={...sourceInfo,private:!!(sourceInfo.private||targetInfo?.private)}
   for(const ref of Object.values(s.links))if(ref.kind==='token'&&ref.source===row.id&&ref.id===t.key)ref.source=target
  }
 }
 enterView(target)
 if(action==='send')present('map',target,undefined,null)
 else if(action!=='look')updateStageMap(row.id)
}
function itemOwner(id,key,actor){
 const r=findToken(id,key)
 if(!r||r.actor)return
 const cargo=id+'/'+r.v.id
 if(actor)s.cargo[cargo]=actor;else delete s.cargo[cargo]
 updateStageMap(id)
}
function itemList(actor){
 const items=[]
 for(const m of d.maps)for(const p of m.points)if(s.cargo[m.id+'/'+p.id]===actor){
  items.push(`<div class="slimLine">${esc(p.title)} ${btn('Вернуть на карту',`itemOwner('${m.id}','p_${p.id}','')`,'tiny')}</div>`)
 }
 return items.length?'<div class="k">При себе</div>'+items.join(''):''
}
function sceneSetup(id=s.map){
 if(!canPrepare())return
 const meta=mapInfo(id),scene=id===s.map?s.page:meta.scene,p=sceneInfo(scene),owner=d.pages.find(q=>q.map===id)
 const opts=d.maps.map(m=>[m.id,m.name])
 const checks=(items,selected,kind)=>items.map(t=>`<label class="tick12"><input name="${kind}" type="checkbox" value="${t.id}" ${selected.includes(t.id)?'checked':''}>${esc(t.title||t.name)}</label>`).join('')
 modal('arrange','Подготовка сцены',`<form id="sceneForm" data-page="${scene}" onsubmit="event.preventDefault();applyScene(this,'${id}')">
 <div class="k">${esc(d.book[scene].title)} · основная карта</div>
 <p>${esc(d.m[d.book[scene].map].name)} · <button type="button" class="tiny" onclick="$('arrange').close();smallEdit('page','${scene}')">Изменить сцену</button></p>
 <div class="form12"><label>Вид · ${esc(d.m[id].name)}${option(d.pages.map(t=>[t.id,t.title]),meta.scene,'','Принадлежность вида').replace('<select','<select name="scene" '+(owner?'disabled':''))}</label>
 <label>Родительский вид${option([['','Без родителя'],...opts.filter(([k])=>k!==id)],meta.parent,'','Родительский вид').replace('<select','<select name="parent"')}</label>
 <label>Назначение вида${option(['Обзор','Этаж','Деталь','Иллюстрация','Состояние'].map(v=>[v,v]),meta.style,'','Назначение вида').replace('<select','<select name="style"')}</label>
 <label>Плейлист${option([['','Общий фон'],[scene,'Музыка сцены и общий фон']],p.playlist,'','Плейлист сцены').replace('<select','<select name="playlist"')}</label></div>
 <label class="tick12"><input name="pinned" type="checkbox" ${p.pinned?'checked':''}>Закрепить сцену на панели</label>
 <details open><summary>Состав сцены</summary><div class="form12">${checks(d.people,p.cast,'cast')}</div></details>
 <details><summary>Дополнительные фрагменты сценария</summary>${checks(d.pages.filter(t=>t.id!==scene),p.refs,'refs')}</details>
 <p class="sub">Основную карту задаёт страница сценария. Для дополнительных видов доступны собственные переходы. Треки добавляются в «Медиа».</p>
 <div class="bar"><button class="primary" type="submit">Применить</button><button type="button" onclick="captureStart('${scene}')">Запомнить расстановку</button></div></form>`)
}
function applyScene(form,id){
 if(!canPrepare())return
 const f=new FormData(form),n=mapInfo(id)
 let up=f.get('parent')
 const seen=new Set([id])
 while(up){
  if(seen.has(up))return toast('Вид не может быть собственным родителем')
  seen.add(up);up=mapInfo(up)?.parent
 }
 Object.assign(n,{parent:f.get('parent'),style:f.get('style'),scene:f.get('scene')||n.scene})
 Object.assign(sceneInfo(form.dataset.page),{pinned:f.has('pinned'),cast:f.getAll('cast'),refs:f.getAll('refs'),playlist:f.get('playlist')})
 $('arrange').close();paint()
}


function editToken(id,key){
 if(!canPrepare())return
 const r=findToken(id,key)
 if(!r)return
 const t=r.data
 modal('arrange','Токен · '+r.name,`<form onsubmit="event.preventDefault();saveToken(this,'${id}','${key}')">
 <label>Папка<input name="folder" maxlength="90" placeholder="Засада / Лучники" value="${esc(r.folder)}"></label>
 <label>Теги через запятую<input name="tags" maxlength="120" placeholder="Внимательность, Драгоценность" value="${esc(t.tags)}"></label>
 <label>Быстрая кнопка токена${option([['','Без команды'],...sceneInfo().pads.map(p=>[p.id,p.title])],t.pad,'','Быстрая кнопка токена').replace('<select','<select name="pad"')}</label>
 <label class="tick12"><input type="checkbox" name="private"  ${t.private?'checked':''}>Только мастеру · исключить из показа</label>
 ${r.actor?'':tokenDoor(r)?`<small>Переход · ${esc(d.m[tokenDoor(r)].name)}. Изменить выход можно в меню «Точка · координаты и открытие».</small>`:
 `<label>Назначение${option(['Предмет','Метка'].map(v=>[v,v]),r.type,'','Назначение').replace('<select','<select name="kind"')}</label>`}
 <div class="bar gap"><button type="submit" class="primary">Готово</button></div></form>`)
}
function pointExit(value,pick){
 const id=value.startsWith('m')?value.slice(1):''
 $('pointExit14').hidden=!id
 $('entrance12').innerHTML='<option value="">Центр карты</option>'+listOf(d.m[id]?.points).map(p=>`<option value="${p.id}" ${p.id===pick?'selected':''}>${esc(p.title)}</option>`).join('')
}
function saveToken(form,id,key){
 if(!canPrepare())return
 const t=Object.fromEntries(new FormData(form))
 t.private=!!t.private
 t.folder=t.folder.split('/').map(v=>v.trim()).filter(Boolean).join('/')
 mapInfo(id).tokens[key]={...mapInfo(id).tokens[key],...t}
 $('arrange').close();updateStageMap(id)
}
function tokenMenu(e,id,key){
 const r=findToken(id,key)
 if(!r)return
 const jump=tokenDoor(r)
 const pad=sceneInfo().pads.find(v=>v.id===r.data.pad)
 return [
 ...(pad?[[pad.title,()=>runPad(sceneInfo().pads.indexOf(pad)),'play']]:[]),
 ['Приблизить на карте',()=>focusToken13(id,key),'fit'],
 ...(editing&&!r.actor?[['Точка · координаты и открытие',()=>smallEdit('pin',id,r.index),'marker']]:[]),
 ...(editing?[['Теги и свойства токена',()=>editToken(id,key),'controls']]:[]),
 ...(!r.data.private&&!r.owner?[[r.visible?'Скрыть у игроков':'Показать игрокам',()=>tokenEye(id,key),'tv'],
 ['Подсветить',()=>runBatch(id,{op:'pulse',filter:key}),'ping']]:[]),
 ...(r.actor?[[markedMap===id&&markedTokens.has(r.v.id)?'Снять отметку':'Отметить для перехода',()=>selectGroup(id,r.v.id),'check']]:[]),
 ...(jump?[['Осмотреть · '+d.m[jump].name,()=>moveTravelers(r,'look'),'map'],['Перевести отмеченных',()=>moveTravelers(r,'selected'),'people'],['Весь отряд',()=>moveTravelers(r,'party'),'people']]:[]),
 ...(r.type==='Предмет'?[...(r.owner?[['Вернуть на карту',()=>itemOwner(id,key,'')]]:[]),...d.pcs.map(a=>['Передать · '+a.name,()=>itemOwner(id,key,a.id)])]:[]),
 ...(editing?[['На быструю панель',()=>editPad(-1,r.tags[0]||key,r.name),'plus']]:[])]
}
function runPoint(id,index){
 const p=d.m[id].points[index],r=findToken(id,'p_'+p.id)
 const i=sceneInfo().pads.findIndex(pad=>pad.id===r.data.pad)
 if(i>=0)return runPad(i)
 if(tokenDoor(r)&&r.data.action){
  const action=r.data.action||'look'
  return moveTravelers(r,action==='selected'&&(!markedTokens.size||markedMap!==id)?'look':action)
 }
 tapPoint(index)
}
function sceneTree(viewOnly){
 const id=mapId(),scene=bound()?mapInfo(id).scene:s.page,p=sceneInfo(scene),views=sceneMaps(scene),rows=tokenRows(id)
 const visited=new Set()
 function branch(k,depth=0){
  if(visited.has(k))return ''
  visited.add(k)
  const meta=mapInfo(k)
  return `<button class="viewLink ${k===id?'current':''}" style="padding-left:${Math.min(depth,5)*13+5}px" onclick="enterView('${k}','${scene}')" oncontextmenu="mapEntryMenu(event,'${k}')">
  ${svg(k===d.book[scene].map?'pin':'map')}<span>${esc(d.m[k].name)}</span><small>${esc(meta.style)}</small></button>`+
  views.filter(v=>mapInfo(v).parent===k).map(v=>branch(v,depth+1)).join('')
 }
 const folders=[...new Set(rows.map(r=>r.folder))]
 return `<div class="outline12">
 <div class="slimLine"><b>${esc(d.book[scene].title)}</b>${editing?iconBtn('gear','Подготовка сцены',`sceneSetup('${id}')`):''}</div>
 ${viewOnly?`<button class="viewLink current" onclick="mapTo('${id}')">${svg('map')}${esc(d.m[id].name)}</button>`:`<details open><summary>Виды · ${views.length}</summary>
 ${[...views.filter(k=>!views.includes(mapInfo(k).parent)),...views].map(k=>branch(k)).join('')}</details>
 <details><summary>Сценарий и состав · ${p.cast.length}</summary>
 ${[scene,...p.refs].map(v=>btn(d.book[v].title,`story('${v}')`,'tiny')).join('')}
 ${p.cast.map(k=>btn(who(k),`inspectActor('${k}')`,'tiny')).join('')}
 ${btn('Добавить состав на карту',`addCast('${id}')`,'tiny')}</details>`}
 <div class="slimLine"><span class="k">Токены · ${rows.length}</span>${iconBtn('ping','Подсветка и видимость',`filterMenu(event,'${id}')`)}
 ${editing?iconBtn('plus','Добавить точку',`smallEdit('pin','${id}',-1)`):''}</div>
 <input type="search" placeholder="Имя, группа или тег" aria-label="Поиск токенов" oninput="filterTree(this)">
 ${folders.map(f=>`<details open><summary>${esc(f)}</summary>${rows.filter(r=>r.folder===f).map(r=>`<div class="treeToken" data-match="${esc([r.name,r.tags,r.folder].join(' '))}" oncontextmenu="ctx7(event,tokenMenu(event,'${id}','${r.key}'))">
 ${r.actor?`<input aria-label="Отметить · ${esc(r.name)}" type="checkbox" ${markedMap===id&&markedTokens.has(r.v.id)?'checked':''} onchange="selectGroup('${id}','${r.v.id}')">`:svg(tokenDoor(r)?'forward':'pin')}
 <button onclick="pickTreeToken('${id}','${r.key}')">${esc(r.name)}<small>${esc(r.owner?'У '+who(r.owner):r.tags.join(' · '))}</small></button>
 ${r.owner||r.data.private?svg('lock'):iconBtn(r.visible?'tv':'hide',r.visible?'Скрыть у игроков':'Показать игрокам',`tokenEye('${id}','${r.key}')`,r.visible?'activeEye':'')}
 ${iconBtn('dots','Действия токена',`ctx7(event,tokenMenu(event,'${id}','${r.key}'))`)}</div>`).join('')}</details>`).join('')}
 <details><summary>Карточки и медиа</summary>${d.sections.filter(g=>!g.map||g.map===id).map(g=>btn(g.title,`openDeck('${g.id}')`,'tiny')).join('')}${btn('Медиа',"openView('media')",'tiny')}</details></div>`
}
function pickTreeToken(id,key){
 const r=findToken(id,key)
 if(r.actor)chooseToken(r.v.id)
 else if(tokenDoor(r))return moveTravelers(r,'look')
 else chooseObject('pin',r.v.id,id,false)
 paint()
}
function addCast(id){
 const b=s.boards[id]
 b.roster=[...new Set([...b.roster,...sceneInfo(mapInfo(id).scene).cast])]
 paint()
}
function filterTree(el){
 for(const row of el.parentElement.querySelectorAll('[data-match]'))row.hidden=!row.dataset.match.toLowerCase().includes(el.value.toLowerCase())
}
function groupNames(id){
 return [...new Set(tokenRows(id).flatMap(r=>[...r.tags,...r.folder.split('/').map((_,i)=>r.folder.split('/').slice(0,i+1).join('/'))]))]
}
// Кнопки действия и звуковой ряд имеют отдельные наборы клавиш.
const palette={mint:'#88e1bc',gold:'#ffd378',red:'#ff968a',blue:'#9acfff',lime:'#ceea78',amber:'#ffb57c',rose:'#ffacd1',violet:'#c7abff',aqua:'#77e7ed',snow:'#eeeee1',clay:'#dcb497',fog:'#b6c9d2'}
const padIcons={ping:'Кольцо',gem:'Камень',bolt:'Молния',hide:'Скрыть',tv:'Показ',people:'Группа',map:'Карта',flag:'Флаг',flame:'Огонь',wave:'Волна',music:'Музыка',bell:'Колокол',film:'Видео',die:'Кубик',marker:'Метка',play:'Запуск',swap:'Обмен'}
function readLooks(v){
 return {tone:Object.hasOwn(palette,v.tone)?v.tone:'mint',symbol:Object.hasOwn(padIcons,v.symbol)?v.symbol:'',key:/^[1-9]$/.test(v.key)?String(v.key):''}
}
function fallbackIcon(v){
 return v.symbol||({show:'tv',hide:'hide',pulse:'ping',view:'map',broadcast:'map',music:'music',sound:'wave',swap:'swap',video:'film'}[v.steps?.[0]?.op]||'wave')
}
function appearance(p,sound){
 return `<div class="looks13"><div class="swatch13">${Object.entries(palette).map(([k,color])=>`<label style="--pad:${color}"><input type="radio" name="tone" value="${k}" ${(p.tone||'mint')===k?'checked':''} aria-label="${color}"><span></span></label>`).join('')}</div>
 <div class="icons13">${Object.entries(padIcons).map(([k,name])=>`<label data-tip="${name}"><input type="radio" name="symbol" value="${k}" ${fallbackIcon(p)===k?'checked':''} aria-label="${name}"><span>${svg(k)}</span></label>`).join('')}</div>
 <label>Горячая клавиша ${option([['','По порядку'],...A(9).map(i=>[String(i+1),'Alt+'+(sound?'Shift+':'')+(i+1)])],p.key,'','Назначить клавишу').replace('<select','<select name="key"')}</label></div>`
}
function padButtons(kind){
 const sound=kind==='sounds',scene=sceneInfo()
 const refs=scene[kind].map((v,i)=>({v,i})).filter(({v})=>sound||v.panel===activePanel())
 const reserved=new Set(refs.map(({v})=>v.key).filter(Boolean))
 let next=1
 return refs.map(({v,i})=>{
  while(reserved.has(String(next)))next++
  const key=v.key||(next<=9?String(next++):'')
  const hint=sound?(mediaEntry(v.target)?.name||'Файл отсутствует'):v.steps.map(q=>effects12[q.op]+' '+q.filter).join(' → ')
  const active=sound&&mixer?.effects.has(v.target)
  return `<button class="pad12${active?' activeSound':''}" style="--pad:${palette[v.tone]}" data-${sound?'sound':'pad'}="${i}" data-key="${key}"
  aria-label="${esc(v.title)}" data-tip="${esc(v.title+' · '+hint+(key?' · Alt+'+(sound?'Shift+':'')+key:''))}"
  ${editing?`draggable="true" ondragstart="startPad(event,'${kind}',${i})" oncontextmenu="event.preventDefault();${sound?'editSound':'editPad'}(${i})"`:''}
  onclick="${sound?'triggerSound':'runPad'}(${i})">${svg(active?'stop':fallbackIcon(v))}<span>${esc(v.title)}</span>${key?`<kbd>${key}</kbd>`:''}</button>`
 }).join('')
}
function startPad(e,kind,i){
 e.dataTransfer.setData('application/x-gms-'+kind,String(i))
}
function dragOverPad(e,kind){
 if(!editing)return
 if(e.dataTransfer.types.includes('application/x-gms-'+kind)||(kind==='sounds'&&e.dataTransfer.types.includes('application/x-gms-effect')))e.preventDefault()
}
function dropPad(e,kind){
 if(!editing)return
 e.preventDefault()
 const transfer=e.dataTransfer
 const file=transfer.getData('application/x-gms-effect')
 if(file&&kind==='sounds')return pinSound(file)
 const src=transfer.getData('application/x-gms-'+kind)
 const list=sceneInfo()[kind],item=list[+src]
 if(!src||!item)return
 const sound=kind==='sounds'
 const to=e.target.closest(sound?'[data-sound]':'[data-pad]')
 const index=to?Number(to.dataset[sound?'sound':'pad']):list.length
 list.splice(+src,1);list.splice(index,0,item)
 drawPads();save()
}
function freeShortcut(kind,p,i){
 if(!p.key)return true
 if(sceneInfo()[kind].some((v,n)=>n!==i&&v.key===p.key&&(kind==='sounds'||v.panel===p.panel))){
  toast('Эта клавиша уже назначена');return false
 }
 return true
}
function triggerSound(i){
 const v=sceneInfo().sounds[i]
 if(!mediaEntry(v?.target))return toast('Эффект отсутствует в медиатеке')
 playAudio(v.target)
}
function pinSound(id){
 if(!canPrepare())return
 const item=mediaEntry(id)
 if(item?.kind!=='effect')return
 const list=sceneInfo().sounds
 if(list.some(v=>v.target===id))return toast('Звук уже закреплён')
 list.push({...readLooks({tone:'gold'}),title:lineOf(item.name.replace(/\.[^.]+$/,'')),target:id})
 drawPads();save()
}
function editSound(i=-1){
 if(!canPrepare())return
 const sound=sceneInfo().sounds[i]||{tone:'gold'}
 const items=mixer.items.filter(v=>v.kind==='effect')
 modal('arrange','Быстрый звук · '+d.book[s.page].title,`<form onsubmit="event.preventDefault();saveSound(this,${i})">
 <div class="form12"><label>Подпись<input name="title" maxlength="32" placeholder="Имя звука" value="${esc(sound.title||'')}"></label>
 <label>Эффект${option(items.map(v=>[v.id,v.name]),sound.target,'','Выбрать эффект').replace('<select','<select name="target"')}</label></div>
 <label class="button tiny">＋ Добавить аудиофайлы<input type="file" accept="audio/*" multiple hidden onchange="importMedia(this,'effect',s.page);editSound(${i})"></label>
 ${appearance(sound,true)}
 <div class="bar">${i<0?'':`<button type="button" onclick="sceneInfo().sounds.splice(${i},1);$('arrange').close();paint()">Открепить</button>`}
 <button type="submit" class="primary" ${items.length?'':'disabled'}>Закрепить звук</button></div></form>`)
}
function saveSound(form,i){
 if(!canPrepare())return
 const p=Object.fromEntries(new FormData(form)),item=mediaEntry(p.target)
 if(item?.kind!=='effect'||!freeShortcut('sounds',p,i))return
 const sounds=sceneInfo().sounds
 sounds[i<0?sounds.length:i]={title:lineOf(p.title)||lineOf(item.name),target:item.id,...readLooks(p)}
 $('arrange').close();paint()
}
function drawSounds(){
 if(!s?.director||!mixer)return
 const buttons=padButtons('sounds')
 fillPart($('soundPads'),`<div class="padList">${buttons||`<button onclick="${editing?'editSound()':"openView('media')"}" data-tip="В режиме редактирования перетащите сюда эффект">${svg('wave')}Быстрые звуки</button>`}</div>
 ${editing?iconBtn('plus','Закрепить эффект','editSound()'):''}
 <button id="bottomTime14" onclick="showTimer()" ${dock.bottomClock?'':'hidden'}>Таймер</button>
 ${iconBtn('gear','Настройки пульта',"appSettings('desk')")}
 ${iconBtn('vertical',dock.vertical?'Горизонтальный микшер':'Вертикальный микшер','toggleMixerAxis()',dock.vertical?'picked':'')}`)
 if(dock.bottomClock)tickWatch(Date.now())
}
function toggleMixerAxis(){
 dock.vertical=!dock.vertical
 storeDock();renderSessionMode();drawSounds()
}
function filterMenu(e,id){
 e?.preventDefault()
 const groups=groupNames(id)
 modal('groups13','Подсветка и видимость · '+d.m[id].name,`<div class="filter13">
 <input type="search" placeholder="Группа или тег" oninput="matchGroups(this)">
 ${durationChoice(durationKey(),'')}
 ${activePulse?btn('Снять подсветку','clearPulse()','tiny'):''}</div>
 <div class="groups13">${groups.map((g,i)=>{
  const rows=hitSet(id,{filter:g})
  if(!rows.length)return ''
  return `<section data-index="${i}"><b>${esc(g)}</b><small>Видно ${rows.filter(r=>r.visible).length} / ${rows.length}</small>
   <div class="bar">${[['pulse','ping','Подсветить'],['show','tv','Показать'],['hide','hide','Скрыть']].map(([op,icon,title])=>`<button data-op="${op}">${svg(icon)}${title}</button>`).join('')}
    ${editing?`<button data-op="pad" data-tip="На быструю панель">${svg('plus')}</button>`:''}</div></section>`
 }).join('')||'<p>На карте нет доступных групп</p>'}</div>`)
 const root=$('groups13')
 root.querySelector('.groups13').onclick=ev=>{
  const op=ev.target.closest('button')?.dataset.op
  if(!op)return
  const filter=groups[+ev.target.closest('section').dataset.index],duration=root.querySelector('select').value
  root.close()
  if(op==='pad')editPad(-1,filter,filter)
  else runBatch(id,{op,filter,duration})
 }
 root.querySelector('input').focus()
}
function matchGroups(input){
 for(const cell of $('groups13').querySelectorAll('[data-index]'))cell.hidden=!cell.querySelector('b').textContent.toLowerCase().includes(input.value.toLowerCase())
}

function padTarget(){return stage.live?.kind==='map'&&panelState()?stage.live.id:s.map}
function activePanel(){
 const p=sceneInfo()
 return p.pads.some(v=>v.panel===p.panel)?p.panel:p.pads[0]?.panel||'Игра'
}
function panelMenu(e){
 const p=sceneInfo()
 dockPopup(e,[...[...new Set(p.pads.map(v=>v.panel))].map(t=>[t,()=>{p.panel=t;paint()},'layers']),...(editing?[['Новая кнопка',()=>editPad(),'plus']]:[])],'Панели сцены')
}
function drawPads(){
 const p=sceneInfo(),id=padTarget()
 const buttons=padButtons('pads')
 fillPart($('pad12'),`<button onclick="panelMenu(event)" class="panel12" data-tip="Панели сцены">${svg('layers')}${esc(activePanel())}${svg('down')}</button>
 <div class="padList">${buttons}
 ${editing?iconBtn('plus','Настроить быструю кнопку','editPad()'):''}</div>
 ${activePulse?iconBtn('x','Снять подсветку','clearPulse()','picked'):''}
 ${lastBatch?iconBtn('back','Отменить видимость','undoBatch()'):''}
 <button class="target13" onclick="filterMenu(event,'${id}')" data-tip="Видимость и подсветка · ${esc(d.m[id].name)}">${svg('ping')}<span>${stage.live?.kind==='map'?'Эфир':'Карта'} · ${esc(d.m[id].name)}</span></button>`)
 drawSounds()
}
function stepUI(q={}){
 const opts=[['','Выберите материал'],...d.maps.map(m=>[m.id,m.name]),...mixer.items.map(m=>[m.id,m.name])]
 return `<div class="padStep">${option(Object.entries(effects12),q.op||'pulse','stepFields(this.parentNode)','Действие')}
 <input aria-label="Группа или теги" placeholder="Тег, группа, *" list="groups12" value="${esc(q.filter)}">
 <input aria-label="Исключить" placeholder="Кроме тега…" value="${esc(q.except)}">
 ${option(opts,q.target,'','Карта или аудио')}
 ${durationChoice(q.duration||'','',true)}
 ${iconBtn('x','Убрать шаг','this.parentNode.remove()')}</div>`
}
function editPad(i=-1,filter='',title=''){
 if(!canPrepare())return
 const pad=sceneInfo().pads[i]||{title,panel:activePanel(),steps:[{filter,op:'pulse'}]}
 modal('arrange','Быстрая кнопка',`<form onsubmit="event.preventDefault();storePad(this,${i})">
 <div class="form12"><label>Подпись<input name="title" maxlength="36" required value="${esc(pad.title)}"></label>
 <label>Панель<input name="panel" list="panels12" maxlength="32" required value="${esc(pad.panel)}"></label></div>
 <datalist id="panels12">${sceneInfo().pads.map(v=>`<option value="${esc(v.panel)}">`).join('')}</datalist>
 <datalist id="groups12">${groupNames(padTarget()).map(v=>`<option value="${esc(v)}">`).join('')}</datalist>
 ${appearance(pad,false)}
 <small>Группы через запятую задают пересечение. * выбирает всех доступных. Цель сейчас — ${esc(d.m[padTarget()].name)}.</small>
 <div id="steps12">${pad.steps.map(stepUI).join('')}</div>
 <div class="bar gap"><button type="button" onclick="$('steps12').insertAdjacentHTML('beforeend',stepUI());stepFields($('steps12').lastElementChild)">＋ Шаг</button>
 ${i>=0?`<button type="button" onclick="sceneInfo().pads.splice(${i},1);$('arrange').close();paint()">Удалить кнопку</button>`:''}
 <button class="primary" type="submit">Сохранить кнопку</button></div></form>`)
 for(const el of $('steps12').children)stepFields(el)
}
function stepFields(el){
 const [op,filter,except,target,duration]=el.querySelectorAll('input,select')
 const tag=['pulse','show','hide'].includes(op.value)
 filter.hidden=except.hidden=!tag;duration.hidden=op.value!=='pulse'
 target.hidden=tag||op.value==='swap'
 if(!target.hidden){
  const kind=({sound:'effect',music:'music',image:'image',video:'video'})[op.value]
  for(const opt of target.options)opt.hidden=!!opt.value&&(kind?mediaEntry(opt.value)?.kind!==kind:!d.m[opt.value])
  if(target.selectedOptions[0]?.hidden)target.value=''
 }
}
function storePad(form,i){
 if(!canPrepare())return
 const f=new FormData(form),steps=[]
 for(const el of form.querySelectorAll('.padStep')){
  const [op,filter,except,target,duration]=[...el.querySelectorAll('select,input')].map(input=>input.value.trim())
  if(['show','hide','pulse'].includes(op)&&!filter)return toast('Укажите тег, группу или * для всех')
  if(['view','broadcast'].includes(op)&&!d.m[target])return toast('Выберите карту')
  if(['music','sound'].includes(op)&&mediaEntry(target)?.kind!==(op==='music'?'music':'effect'))return toast('Выберите подходящий аудиофайл')
  if(['video','image'].includes(op)&&mediaEntry(target)?.kind!==op)return toast('Выберите файл нужного типа')
  steps.push({op,filter,except,target,duration})
 }
 const pad=readPads([{...Object.fromEntries(f),id:sceneInfo().pads[i]?.id,steps}])[0]
 if(!pad)return toast('Нужны название и хотя бы один шаг')
 const scene=sceneInfo()
 if(!freeShortcut('pads',pad,i))return
 scene.pads[i<0?scene.pads.length:i]=pad;scene.panel=pad.panel
 $('arrange').close();paint()
}
function runPad(i){
 const id=padTarget(),pad=sceneInfo().pads[i]
 if(!pad)return
 for(const step of pad.steps){
  const k=step.target
  if(['show','hide','pulse'].includes(step.op))runBatch(id,step)
  if(step.op==='view'&&d.m[k])enterView(k)
  if(step.op==='broadcast'&&d.m[k])present('map',k,undefined,null)
  if(step.op==='swap')swapSlots()
  if(['video','image'].includes(step.op))cueSlot({kind:step.op,id:k})
  if(['music','sound'].includes(step.op)){
   if(!mediaEntry(k))toast('Аудиофайл отсутствует в профиле')
   else if(step.op==='music'&&mixer.track?.mediaId===k&&!mixer.track.paused)continue
   else playAudio(k)
  }
 }
}
