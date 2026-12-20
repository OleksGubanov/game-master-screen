'use strict'
// Страница сценария задаёт исходную сцену. Состав и представления живут отдельно
// от библиотеки. Никогда не заменяем текущую партию стартовой расстановкой.
const listOf=v=>Array.isArray(v)?v:[]
const lineOf=v=>typeof v==='string'?v.trim().slice(0,120):''
const tagsOf=v=>[...new Set(lineOf(v).split(/[,;]+/).map(t=>t.trim()).filter(Boolean))]
const idList=(v,items)=>[...new Set(listOf(v).filter(id=>safe(id)&&items[id]))]
const effects12={show:'Показать',hide:'Скрыть',pulse:'Мигнуть',sound:'Эффект',music:'Музыка',view:'Открыть вид',broadcast:'Показать карту',swap:'Обменять слоты',video:'Показать ролик',image:'Показать изображение'}
function readPads(items){
 return listOf(items).filter(p=>p&&lineOf(p.title)).map(p=>({
  id:safe(p.id)?p.id:uid('кнопка'),title:lineOf(p.title),panel:lineOf(p.panel)||'Игра',tone:['gold','red','mint','blue'].includes(p.tone)?p.tone:'mint',
  steps:listOf(p.steps).filter(q=>q&&Object.hasOwn(effects12,q.op)).map(q=>({op:q.op,filter:lineOf(q.filter),target:safe(q.target)?q.target:'',except:lineOf(q.except)}))
 })).filter(p=>p.steps.length)
}
function recoverScenes(D,x,y){
 const original=D.a.director||{},raw=x.director||original
 const dir=y.director={pages:dict(),maps:dict()}
 y.cargo=dict();y.tabs=dict()
 for(const p of D.pages){
  const q=raw.pages?.[p.id]||original.pages?.[p.id]||{}
  dir.pages[p.id]={pinned:q.pinned!==false,panel:lineOf(q.panel),pads:readPads(q.pads),playlist:lineOf(q.playlist),
   cast:idList(q.cast,D.h),refs:idList(q.refs,D.book)}
  const tab=x.tabs?.[p.id]
  y.tabs[p.id]={ids:listOf(tab?.ids).filter(safe),active:safe(tab?.active)?tab.active:''}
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
 y.resume=D.book[x.resume?.page]&&safe(x.resume?.id)?{page:x.resume.page,id:x.resume.id}:null
 y.slotB=readSlot(D,x.slotB)
 y.reserve=listOf(x.reserve).map(t=>readSlot(D,t)).filter(Boolean).slice(0,32)
}
// Сохранение расстановки — отдельная команда автора. Случайные ходы партии
// не становятся исходными координатами для следующей группы.
function sceneBlueprint(){return structuredClone(s.director)}
function captureStart(scene=s.page){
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
 if(changed)recallTab()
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
 const rows=hitSet(id,step)
 if(!rows.length)return toast('Нет доступных токенов · '+d.m[id].name)
 if(step.op==='pulse')return pulseRows(id,rows)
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
 if(action==='send')present('map',target)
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
 const r=findToken(id,key)
 if(!r)return
 const t=r.data,to=t.to||r.v.go||''
 modal('arrange','Токен · '+r.name,`<form onsubmit="event.preventDefault();saveToken(this,'${id}','${key}')">
 <label>Папка<input name="folder" maxlength="90" placeholder="Засада / Лучники" value="${esc(r.folder)}"></label>
 <label>Теги через запятую<input name="tags" maxlength="120" placeholder="Внимательность, Драгоценность" value="${esc(t.tags)}"></label>
 <label>Быстрая кнопка токена${option([['','Без команды'],...sceneInfo().pads.map(p=>[p.id,p.title])],t.pad,'','Быстрая кнопка токена').replace('<select','<select name="pad"')}</label>
 <label class="tick12"><input type="checkbox" name="private"  ${t.private?'checked':''}>Только мастеру · исключить из показа</label>
 ${r.actor?'':`<label>Назначение${option(['Предмет','Метка','Переход'].map(v=>[v,v]),r.type,'','Назначение').replace('<select','<select name="kind"')}</label>
 <label>Куда ведёт точка${option([['','Без перехода'],...d.maps.filter(m=>m.id!==id).map(m=>[m.id,m.name])],to,'entryOptions(this.value)','Куда ведёт точка').replace('<select','<select name="to"')}</label>
 <label>Место выхода<select id="entrance12" name="entrance"></select></label>
 <label>Действие по нажатию${option([['look','Открыть вид у мастера'],['selected','Перевести отмеченных'],['party','Перевести отряд'],['send','Перевести отмеченных и показать этаж']],t.action,'','Действие перехода').replace('<select','<select name="action"')}</label>`}
 <div class="bar gap"><button type="submit" class="primary">Готово</button></div></form>`)
 if(!r.actor)entryOptions(to,t.entrance)
}
function entryOptions(id,pick){
 $('entrance12').innerHTML='<option value="">Центр карты</option>'+listOf(d.m[id]?.points).map(p=>`<option value="${p.id}" ${p.id===pick?'selected':''}>${esc(p.title)}</option>`).join('')
}
function saveToken(form,id,key){
 const t=Object.fromEntries(new FormData(form))
 t.private=!!t.private
 if(t.to)t.kind='Переход'
 t.folder=t.folder.split('/').map(v=>v.trim()).filter(Boolean).join('/')
 mapInfo(id).tokens[key]=t
 $('arrange').close();updateStageMap(id)
}
function tokenMenu(e,id,key){
 const r=findToken(id,key)
 if(!r)return
 const jump=tokenDoor(r)
 const pad=sceneInfo().pads.find(v=>v.id===r.data.pad)
 return [
 ...(pad?[[pad.title,()=>runPad(sceneInfo().pads.indexOf(pad)),'play']]:[]),
 ['Теги и свойства токена',()=>editToken(id,key),'controls'],
 ...(!r.data.private&&!r.owner?[[r.visible?'Скрыть у игроков':'Показать игрокам',()=>tokenEye(id,key),'tv'],
 ['Мигнуть',()=>runBatch(id,{op:'pulse',filter:key}),'ping']]:[]),
 ...(r.actor?[[markedMap===id&&markedTokens.has(r.v.id)?'Снять отметку':'Отметить для перехода',()=>selectGroup(id,r.v.id),'check']]:[]),
 ...(jump?[['Осмотреть · '+d.m[jump].name,()=>moveTravelers(r,'look'),'map'],['Перевести отмеченных',()=>moveTravelers(r,'selected'),'people'],['Весь отряд',()=>moveTravelers(r,'party'),'people']]:[]),
 ...(r.type==='Предмет'?[...(r.owner?[['Вернуть на карту',()=>itemOwner(id,key,'')]]:[]),...d.pcs.map(a=>['Передать · '+a.name,()=>itemOwner(id,key,a.id)])]:[]),
 ['На быструю панель',()=>editPad(-1,r.tags[0]||key,r.name),'plus']]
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
function outliner(){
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
 <div class="slimLine"><b>${esc(d.book[scene].title)}</b>${iconBtn('gear','Подготовка сцены',`sceneSetup('${id}')`)}</div>
 <details open><summary>Виды · ${views.length}</summary>
 ${[...views.filter(k=>!views.includes(mapInfo(k).parent)),...views].map(k=>branch(k)).join('')}</details>
 <details><summary>Сценарий и состав · ${p.cast.length}</summary>
 ${[scene,...p.refs].map(v=>btn(d.book[v].title,`story('${v}')`,'tiny')).join('')}
 ${p.cast.map(k=>btn(who(k),`inspectActor('${k}')`,'tiny')).join('')}
 ${btn('Добавить состав на карту',`addCast('${id}')`,'tiny')}</details>
 <div class="slimLine"><span class="k">Токены · ${rows.length}</span>${iconBtn('ping','Проверки и видимость',`filterMenu(event,'${id}')`)}
 ${iconBtn('plus','Добавить точку',`smallEdit('pin','${id}',-1)`)}</div>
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
function filterMenu(e,id){
 const groups=groupNames(id)
 const actions=groups.flatMap(filter=>[
  ['Мигнуть · '+filter,()=>runBatch(id,{op:'pulse',filter}),'ping'],
  ['Показать · '+filter,()=>runBatch(id,{op:'show',filter}),'tv'],
  ['Скрыть · '+filter,()=>runBatch(id,{op:'hide',filter}),'hide'],
  ['На панель · '+filter,()=>editPad(-1,filter,filter),'plus']
 ])
 dockPopup(e,[...actions,['Настроить кнопки',()=>editPad(),'controls']],'Группы · '+d.m[id].name)
 enableChoiceSearch(contextPopup)
}
function padTarget(){return stage.live?.kind==='map'&&panelState()?stage.live.id:s.map}
function activePanel(){
 const p=sceneInfo()
 return p.pads.some(v=>v.panel===p.panel)?p.panel:p.pads[0]?.panel||'Игра'
}
function panelMenu(e){
 const p=sceneInfo()
 dockPopup(e,[...[...new Set(p.pads.map(v=>v.panel))].map(t=>[t,()=>{p.panel=t;paint()},'layers']),['Новая кнопка',()=>editPad(),'plus']],'Панели сцены')
}
function drawPads(){
 const p=sceneInfo(),id=padTarget()
 const buttons=p.pads.map((v,i)=>v.panel===activePanel()?`<button class="pad12 ${v.tone}" data-pad="${i}" data-tip="${esc(v.steps.map(q=>effects12[q.op]+' '+q.filter).join(' → '))}" onclick="runPad(${i})" oncontextmenu="event.preventDefault();editPad(${i})">${esc(v.title)}</button>`:'').join('')
 fillPart($('pad12'),`${iconBtn('layers','Панели сцены','panelMenu(event)')}<button onclick="panelMenu(event)" class="panel12">${esc(activePanel())}</button>
 <div class="padList">${buttons||`<button onclick="filterMenu(event,'${id}')">Группы и теги</button>`}
 ${iconBtn('plus','Настроить быструю кнопку','editPad()')}</div>
 ${lastBatch?iconBtn('back','Отменить видимость','undoBatch()'):''}
 <span class="target12">${stage.live?.kind==='map'?'Эфир':'Карта'} · ${esc(d.m[id].name)}</span>`)
}
function stepUI(q={}){
 const opts=[['','Выберите материал'],...d.maps.map(m=>[m.id,m.name]),...mixer.items.map(m=>[m.id,m.name])]
 return `<div class="padStep">${option(Object.entries(effects12),q.op||'pulse','','Действие')}
 <input aria-label="Группа или теги" placeholder="Тег, группа, *" list="groups12" value="${esc(q.filter)}">
 <input aria-label="Исключить" placeholder="Кроме тега…" value="${esc(q.except)}">
 ${option(opts,q.target,'','Карта или аудио')}
 ${iconBtn('x','Убрать шаг','this.parentNode.remove()')}</div>`
}
function editPad(i=-1,filter='',title=''){
 const pad=sceneInfo().pads[i]||{title,panel:activePanel(),steps:[{filter,op:'pulse'}]}
 modal('arrange','Быстрая кнопка',`<form onsubmit="event.preventDefault();storePad(this,${i})">
 <div class="form12"><label>Подпись<input name="title" maxlength="36" required value="${esc(pad.title)}"></label>
 <label>Панель<input name="panel" list="panels12" maxlength="32" required value="${esc(pad.panel)}"></label></div>
 <datalist id="panels12">${sceneInfo().pads.map(v=>`<option value="${esc(v.panel)}">`).join('')}</datalist>
 <datalist id="groups12">${groupNames(padTarget()).map(v=>`<option value="${esc(v)}">`).join('')}</datalist>
 <label>Цвет${option([['mint','Мята'],['gold','Золото'],['red','Коралл'],['blue','Небо']],pad.tone,'','Цвет кнопки').replace('<select','<select name="tone"')}</label>
 <p class="sub">Шаги идут сверху вниз. Для видимости укажите группу или теги через запятую. Звук и вид выбираются в последнем поле. Кнопки видимости адресованы карте в эфире, без неё — рабочей карте.</p>
 <div id="steps12">${pad.steps.map(stepUI).join('')}</div>
 <div class="bar gap"><button type="button" onclick="$('steps12').insertAdjacentHTML('beforeend',stepUI())">＋ Шаг</button>
 ${i>=0?`<button type="button" onclick="sceneInfo().pads.splice(${i},1);$('arrange').close();paint()">Удалить кнопку</button>`:''}
 <button class="primary" type="submit">Сохранить кнопку</button></div></form>`)
}
function storePad(form,i){
 const f=new FormData(form),steps=[]
 for(const el of form.querySelectorAll('.padStep')){
  const [op,filter,except,target]=[...el.querySelectorAll('select,input')].map(input=>input.value.trim())
  if(['show','hide','pulse'].includes(op)&&!filter)return toast('Укажите тег, группу или * для всех')
  if(['view','broadcast'].includes(op)&&!d.m[target])return toast('Выберите карту')
  if(['music','sound'].includes(op)&&mediaEntry(target)?.kind!==(op==='music'?'music':'effect'))return toast('Выберите подходящий аудиофайл')
  if(['video','image'].includes(op)&&mediaEntry(target)?.kind!==op)return toast('Выберите файл нужного типа')
  steps.push({op,filter,except,target})
 }
 const pad=readPads([{...Object.fromEntries(f),id:sceneInfo().pads[i]?.id,steps}])[0]
 if(!pad)return toast('Нужны название и хотя бы один шаг')
 const scene=sceneInfo()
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
  if(step.op==='broadcast'&&d.m[k])present('map',k)
  if(step.op==='swap')swapSlots()
  if(['video','image'].includes(step.op))cueSlot({kind:step.op,id:k})
  if(['music','sound'].includes(step.op)){
   if(!mediaEntry(k))toast('Аудиофайл отсутствует в профиле')
   else if(step.op==='music'&&mixer.track?.mediaId===k&&!mixer.track.paused)continue
   else playAudio(k)
  }
 }
}
