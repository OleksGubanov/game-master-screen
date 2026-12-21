'use strict'
// Имена остаются совместимыми с фильтрами старых приключений. Категории — для поиска.
function readCatalog(values){
 const result=new Map()
 for(const v of listOf(values)){
  const name=tagText(v?.name)
  if(name&&!/[,;]/.test(name))result.set(name,{name,group:lineOf(v.group)||'Общее'})
 }
 return [...result.values()]
}
function tagUses(){
 const slots=[]
 for(const meta of Object.values(s.director.maps))for(const t of Object.values(meta.tokens))slots.push([t,'tags'])
 for(const p of Object.values(s.director.pages))for(const pad of p.pads)for(const step of pad.steps)slots.push([step,'filter'],[step,'except'])
 return slots
}
function tagCatalog(){
 const used=tagUses().filter(([,key])=>key==='tags').flatMap(([t])=>tagsOf(t.tags))
 return readCatalog([...used.map(name=>({name,group:'Из приключения'})),...s.director.catalog])
}
function tagField(key,title,value){
 return `<div class="field15"><input type="hidden" name="${key}" value="${esc(value||'')}">
 <button type="button" aria-label="${title}" data-title="${title}" onclick="tagsDialog(this.previousElementSibling)"></button></div>`
}
function initTags(root){
 for(const field of root.querySelectorAll('.field15')){
  const input=field.firstElementChild,b=field.lastElementChild
  b.innerHTML=`<span>${esc(b.dataset.title)}</span>${tagsOf(input.value).map(t=>`<b>${esc(t==='*'?'Все':t)}</b>`).join('')}${svg('plus')}`
 }
}
function tokenFields(t,id,point=false){
 const pads=sceneInfo(mapInfo(id).scene).pads
 return `<div class="token15">
 ${tagField('tags','Теги',t.tags)}
 <div class="form12"><label>Папка<input name="folder" maxlength="90" value="${esc(t.folder||'')}" placeholder="Засада / Лучники"></label>
 <label>Кнопка при нажатии${option([['','Без команды'],...pads.map(p=>[p.id,p.title])],t.pad,'','Быстрая кнопка токена').replace('<select','<select name="pad"')}</label></div>
 ${point?`<label id="pointKind15">Тип${option([['Метка','Метка'],['Предмет','Предмет']],t.kind,'','Тип точки').replace('<select','<select name="kind"')}</label>`:''}
 <label class="tick12"><input type="checkbox" name="private" ${t.private?'checked':''}>Только мастеру</label></div>`
}
function tokenValues(root){
 const get=name=>root.querySelector(`.token15 [name="${name}"]`)
 return {tags:get('tags').value,private:get('private').checked,pad:get('pad').value,
  folder:get('folder').value.split('/').map(v=>v.trim()).filter(Boolean).join('/'),kind:get('kind')?.value||''}
}
function tagsDialog(field){
 if(!canPrepare())return
 const selected=new Set(tagsOf(field?.value)),dialog=$('tags15')
 const filter=field&&field.name!=='tags'
 let editingTag
 modal('tags15',field?'Выбор тегов':'База тегов проекта',`
 <div class="tagBar15"><input type="search" aria-label="Искать теги" placeholder="Найти тег или категорию">
 <button class="tiny add15">＋ Новый тег</button></div>
 <form hidden><label>Категория<input list="categories15" name="group" required maxlength="60"></label><datalist id="categories15"></datalist>
 <label>Тег<input name="tag" required maxlength="60"></label><button class="primary">Сохранить</button>
 <button type="button" class="cancel15">Отмена</button></form>
 <div class="tagTools15" hidden><small></small> <button class="tiny danger">Удалить тег</button></div>
 <div role="alert" class="error15"></div><div class="catalog15"></div>
 <div class="flow gap"><small></small>
 ${field?'<button class="primary apply15">Применить</button>':'<button class="tiny template15">Запомнить в профиле</button><button class="tiny import15">Из профиля</button>'}</div>`)
 const find=sel=>dialog.querySelector(sel),form=find('form'),query=find('[type=search]'),error=find('.error15')
 const tools=find('.tagTools15')
 function closeEdit(){form.hidden=true;tools.hidden=true;error.textContent=''}
 function edit(t){
  tools.hidden=!t
  if(t){
   const uses=tagUses().filter(([v,key])=>tagsOf(v[key]).includes(t.name)).length
   const inForm=[...document.querySelectorAll('dialog[open] .field15 input')].some(v=>tagsOf(v.value).includes(t.name))
   tools.querySelector('small').textContent=uses||inForm?'Используется · '+uses+' в проекте. Снимите тег перед удалением.':'Тег пока не используется.'
   tools.querySelector('button').disabled=!!uses||inForm||selected.has(t.name)
   tools.querySelector('button').onclick=()=>{
    s.director.catalog=tagCatalog().filter(v=>v.name!==t.name)
    save();closeEdit();draw()
   }
  }
  editingTag=t;form.hidden=false
  form.elements.group.value=t?.group||'Общее'
  form.elements.tag.value=t?.name||query.value.trim()
  form.elements.tag.focus();form.elements.tag.select();error.textContent=''
 }
 function draw(){
  const catalog=tagCatalog().sort((a,b)=>a.group.localeCompare(b.group,'ru')),items=new Map()
  const entry=(category,name)=>{
   if(![name,category].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()))return
   if(!items.has(category))items.set(category,new Set())
   items.get(category).add(name)
  }
  const groups=[...new Set(catalog.map(v=>v.group))]
  find('datalist').innerHTML=groups.map(g=>`<option value="${esc(g)}">`).join('')
  if(filter){
   entry('На карте','*')
   for(const value of groupNames(padTarget()))if(!catalog.some(t=>t.name===value))entry('На карте',value)
  }
  for(const t of catalog)entry(t.group,t.name)
  for(const k of selected)if(k!=='*'&&!catalog.some(t=>t.name===k))entry('Выбрано',k)
  const list=find('.catalog15')
  list.replaceChildren()
  for(const [key,set] of items){
   const title=document.createElement('h4')
   title.textContent=key;list.append(title)
   for(const name of [...set].sort((a,b)=>a.localeCompare(b,'ru'))){
    const b=document.createElement('button'),t=catalog.find(row=>row.name===name)
    b.className='tiny'
    b.textContent=name==='*'?'Все доступные':name
    if(field){
     b.setAttribute('aria-pressed',selected.has(name))
     b.onclick=()=>{
      if(selected.has(name))selected.delete(name)
      else{if(name==='*')selected.clear();else selected.delete('*');selected.add(name)}
      b.setAttribute('aria-pressed',selected.has(name))
      if(filter)draw()
      else update()
     }
    }else b.onclick=()=>edit(t)
    if(t)b.oncontextmenu=e=>{e.preventDefault();edit(t)}
    list.append(b)
   }
  }
  if(!items.size)list.textContent='Нет тегов. Добавьте первый тег или выберите другой запрос.'
  update()
 }
 function update(){
  find('.flow.gap small').textContent=field?'Выбрано · '+selected.size:'Тегов · '+tagCatalog().length
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const name=form.elements.tag.value.trim(),group=form.elements.group.value.trim(),old=editingTag?.name
  if(!name||!group||/[,;]/.test(name)||name==='*'||/^[ap]_/.test(name))return error.textContent='Введите отдельный тег без запятых и служебных знаков'
  const catalog=tagCatalog()
  if(catalog.some(t=>t.name!==old&&t.name.toLowerCase()===name.toLowerCase()))return error.textContent='Такой тег уже есть'
  if(old&&old!==name){
   const replace=value=>tagsOf(value).map(v=>v===old?name:v).join(', ')
   for(const [t,key] of tagUses())if(tagsOf(t[key]).includes(old))t[key]=replace(t[key])
   for(const input of document.querySelectorAll('dialog[open] .field15 input'))input.value=replace(input.value)
   if(selected.delete(old))selected.add(name)
  }
  s.director.catalog=[...catalog.filter(v=>v.name!==old),{name,group}]
  if(field&&!old){selected.delete('*');selected.add(name)}
  save();query.value='';closeEdit();initTags(document);draw()
 }
 find('.add15').onclick=()=>edit()
 find('.cancel15').onclick=closeEdit
 query.oninput=draw
 if(field)find('.apply15').onclick=()=>{
  field.value=[...selected].join(', ');initTags(field.parentElement.parentElement)
  field.dispatchEvent(new Event('change',{bubbles:true}));dialog.close()
 }
 else{
  find('.template15').onclick=()=>{dock.tags=tagCatalog();storeDock();find('.flow.gap small').textContent='Сохранено в профиле'}
  find('.import15').onclick=()=>{s.director.catalog=readCatalog([...readCatalog(dock.tags),...tagCatalog()]);save();draw()}
 }
 dialog.onclose=()=>{if(!dialog.open&&d)paint()}
 draw();query.focus()
}
function visibilityEye(id,key){
 const r=findToken(id,key)
 const locked=r.owner||r.data.private,on=!locked&&r.visible&&(r.actor||s.boards[id].rings!==false)
 const hint=locked?'Скрыто · '+(r.owner?'у персонажа':'только мастеру'):on?'Скрыть у игроков':'Показать игрокам'
 return `<button type="button" class="eye15" data-tip="${hint}" aria-label="Видимость у игроков · ${esc(r.name)}" aria-pressed="${!!on}" ${locked?'disabled':''} onclick="tokenEye('${id}','${key}')">${svg(on?'eye15':'closed15')}</button>`
}
// Координаты меняются отдельно от формы. Пишем только после отпускания мыши.
async function movePoint15(id,index,x,y){
 if(!editing||loading)return
 if(saving7)return toast('Дождитесь сохранения предыдущей правки')
 const point=d.m[id].points[index],file=editorDocument(),before={x:point.x,y:point.y}
 saving7=true
 try{
  Object.assign(point,{x:+x.toFixed(2),y:+y.toFixed(2)})
  const files=new Map(currentFiles),root=[...files.keys()].find(k=>k===rootFile||k.endsWith('/'+rootFile))
  const key=[...files.keys()].find(k=>k.startsWith(parent(root))&&clean(k.slice(parent(root).length))===clean(d.a.maps))
  must(key,'Нет файла карты')
  files.set(key,jsonBlob(d.maps.map(v=>copyObject(v))))
  files.set(root,jsonBlob({...JSON.parse(await files.get(root).text()),director:sceneBlueprint()}))
  updateStageMap(id)
  if(file){
   const saved=await writeDocument(files,file.key)
   must(saved,'Запись отменена');srcHandle=saved
  }else await archiveProject(d,files,null,'local')
  currentFiles=files
  if(!file){srcHandle=null;mode='local'}
 }catch(e){Object.assign(point,before);updateStageMap(id);toast('Точка возвращена · '+e.message)}
 finally{saving7=false}
}

let masterMode=false
async function masterFull(off){
 try{
  if(window.desktop?.masterFull)masterMode=await window.desktop.masterFull(off)
  else{
   if(document.fullscreenElement)await document.exitFullscreen()
   else if(off!==false)await document.documentElement.requestFullscreen()
   masterMode=!!document.fullscreenElement
  }
  $('full15').setAttribute('aria-pressed',masterMode)
  fillPart($('full15'),svg(masterMode?'compact':'expand'))
 }catch{toast('Не удалось изменить размер окна мастера')}
}
window.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.key==='F11'&&e.shiftKey||e.key==='Escape'&&masterMode&&!document.querySelector('dialog[open]')&&contextPopup.hidden){
  e.preventDefault();e.stopImmediatePropagation();masterFull(e.key==='Escape'?false:undefined)
 }
},true)


// Пульт сохраняется у раскладки независимо от того, какая сцена сейчас в работе.
const deskKeys=['picture','moment','actions','pads','levels','sound']
function moduleTypes(space){
 const all={
  picture:['.imageControls',302,1.1,'Эфир и запас'],
  moment:['.sceneControls',dock.hideMoment?68:178,dock.hideMoment?0:.7,'Место чтения и показ'],
  actions:['.ribbon12',174,.7,'Действия сцены'],
  pads:['#soundPads',188,.6,'Звуки и настройки'],
  levels:['#levels12',dock.vertical?148:184,dock.vertical ? .45 : 1,'Микшер'],
  sound:['#soundControls',93,.04,'Воспроизведение'],
  clocks:['#clocks15',112,.12,'Таймер и секундомер'],
  roll:['#roll15',108,.14,'Быстрые броски'],
  stage:['#stage15',110,.12,'Управление экраном']
 }
 for(const [i,n] of (space.panels||[]).entries())all['q'+i]=['#extra15_'+i,205,1,editors[n.type].title]
 return all
}
function partsFor(space){
 const all=moduleTypes(space)
 return [...new Set(listOf(space.order).filter(k=>typeof k==='string'&&Object.hasOwn(all,k)))]
}
function modulesDialog(index=spaces.active){
 const space=spaces.items[index],all=moduleTypes(space),custom=partsFor(space)
 const active=custom.length?custom:[...deskKeys]
 const others=Object.keys(all).filter(k=>!active.includes(k))
 modal('modules15','Пульт · '+space.name,`<p class="sub">${custom.length?'Слева направо':'Стандартная раскладка · выберите состав и порядок для своей полосы'}</p>
 <div class="order15">${active.map((k,i)=>`<div class="flow" data-module="${k}"><span>${i+1} · ${all[k][3]}</span><div class="bar">
 ${i?iconBtn('left','Левее · '+all[k][3],`reorder15(${i},-1)`):''}
 ${i<active.length-1?iconBtn('right','Правее · '+all[k][3],`reorder15(${i},1)`):''}
 ${active.length>1?iconBtn('x','Убрать · '+all[k][3],`reorder15(${i},0)`):''}</div></div>`).join('')}</div>
 <div class="bar gap">${others.map(k=>btn('＋ '+all[k][3],`reorder15('${k}')`,'tiny')).join('')}</div>
 <hr><div class="bar">${option(views,'notes','','Тип окна на пульте')}
 ${btn('Добавить окно',"reorder15('window')",'primary tiny')}</div>
 <small>Потяните разделители для изменения ширины. ПКМ на разделителе откроет состав пульта.</small>
 <div class="bar gap">${btn('Для боя',"reorder15('combat')",'tiny')}${btn('Для показа',"reorder15('cast')",'tiny')}${btn('Вернуть стандартный пульт',"reorder15('default')",'tiny')}</div>`)
 $('modules15').reorder=(key,dir)=>{
  if(key==='default'){delete space.order;delete space.panels}
  else if(key==='combat')space.order=['picture','actions','roll','clocks','pads','levels']
  else if(key==='cast')space.order=['picture','stage','levels','pads','sound']
  else{
   if(key==='window'){
    const panels=space.panels??=[]
    active.push('q'+panels.length)
    panels.push(leaf($('modules15').querySelector('select').value))
   }else if(typeof key==='string')active.push(key)
   else if(dir)[active[key],active[key+dir]]=[active[key+dir],active[key]]
   else active.splice(key,1)
   space.order=active
  }
  delete space.widths
  persistLayout();paint();modulesDialog(index)
 }
}
function reorder15(key,dir){$('modules15').reorder(key,dir)}
function mountStrip(bar){
 bar.insertAdjacentHTML('beforeend',`<div class="small15" id="clocks15" hidden><button onclick="showTimer()"></button><button onclick="watchAction()"></button></div>
 <div class="small15" id="roll15" hidden>${diceSizes.map(n=>btn('d'+n,`rollDice(${n})`,'tiny')).join('')}</div>
 <div class="small15" id="stage15" hidden>${iconBtn('tv','Экран игроков','screenMenu()')}${iconBtn('expand','Полный экран игроков','togglePlayerFull()')}
 ${iconBtn('ping','Управление группами','filterMenu(event,padTarget())')}${iconBtn('controls','Состав пульта','modulesDialog()')}</div>`)
 bar.addEventListener('click',e=>{if(e.target.closest('.area'))selectFromArea(e)})
 bar.addEventListener('contextmenu',e=>{
  if(e.target===bar||e.target.closest('.grip14,#height12')){e.preventDefault();modulesDialog()}
 })
}
function renderStrip(bar,space,order){
 for(const node of bar.querySelectorAll('.area')){
  const path=node.dataset.path
  if(!order.includes(path)||node.dataset.uid!==nodeAt(path)?.id)node.remove()
 }
 for(const key of order){
  if(!/^q\d+$/.test(key)||$('extra15_'+key.slice(1)))continue
  const n=nodeAt(key)
  bar.insertAdjacentHTML('beforeend',`<section class="area" id="extra15_${key.slice(1)}" data-path="${key}" data-uid="${n.id}"><div class="areaHead"></div><div class="areaBody"></div></section>`)
 }
 for(const [k,[sel]] of Object.entries(moduleTypes(space))){
  if(k.startsWith('q'))continue
  const el=bar.querySelector(sel)
  el.hidden=!(order.length?order:deskKeys).includes(k)
  if(!order.length&&k==='pads')el.style.gridColumn=el.style.gridRow=''
 }
 if(order.includes('clocks')&&s)tickWatch(Date.now())
}
