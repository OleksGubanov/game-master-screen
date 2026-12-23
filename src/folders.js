'use strict'
// Папки проекта виртуальные. Перемещение меняет запись каталога и сохраняет id материала.
function loadLibrary(raw){
 const folders=[...new Set(listOf(raw?.folders).filter(v=>typeof v==='string'&&v&&v.length<=240&&!v.includes('//')))]
 const clean=(v,ok)=>Object.fromEntries(Object.entries(v||{}).filter(([k,entry])=>ok(entry,k)))
 return {...readLists(raw),folders,paths:clean(raw?.paths,v=>folders.includes(v)),
  routes:clean(raw?.routes,(v,k)=>safe(v)&&folders.includes(k)),types:clean(raw?.types,v=>safe(v)),
  sets:clean(raw?.sets,v=>Array.isArray(v)&&v.every(key=>folders.includes(key))),
  fade:clamp(raw?.fade??.65,0,5),duck:!!raw?.duck}
}
const pathOf=(key,lib=mixer.library)=>lib.paths[key]||''
const parentPath=path=>path.split('/').slice(0,-1).join('/')
const inFolder=(name,path)=>path===name||path.startsWith(name+'/')
function resolveBus(item,inherit=false){
 const lib=mixer.library,valid=id=>Object.hasOwn(mixer.buses,id)
 if(!inherit&&valid(item.bus))return [item.bus,'Файл']
 for(let path=pathOf(item.kind+'/'+item.id);path;path=parentPath(path)){
  if(Object.hasOwn(lib.routes,path)&&valid(lib.routes[path]))return [lib.routes[path],path]
 }
 if(valid(lib.types[item.kind]))return [lib.types[item.kind],'Категория']
 return [item.kind,'По умолчанию']
}
function libraryItems(){
 const all=[]
 const add=(kind,id,name,src)=>all.push({kind,id,name,src,key:kind+'/'+id})
 for(const m of d.maps)add('map',m.id,m.name,m.pic.url)
 for(const p of d.pages)add('page',p.id,p.title)
 for(const p of d.people)add(p.player?'hero':'npc',p.id,who(p.id),p.pic.url)
 for(const c of Object.values(d.C))add('card',c.id,c.title,c.pic.url)
 for(const m of mixer.items)add(m.kind,m.id,m.name,m.kind==='image'?m.url:null)
 return all
}
function libraryUI(){return '<div class="files16"></div>'}
function mountLibrary(panel){
 const root=panel.querySelector('.files16')
 const state=nodeAt(pane.dataset.path)
 if(root.lib!==mixer.library||root.location16!==state){root.replaceChildren();root.lib=mixer.library;root.location16=state;fileBrowser(root,state)}
 root.draw()
}
function fileBrowser(root,state={},soundOnly=false,focusId){
 const m=mixer,lib=m.library,tunes=root.classList.contains('tunes18')
 const sel=selector=>root.querySelector(selector)
 let checked=new Set(),page=0,shown=[],anchor
 const typeList=Object.entries(soundOnly?channels:resourceKinds).filter(([k])=>!tunes||['music','effect'].includes(k)).map(([k,v])=>[k,soundOnly?v:v[0]])
 const focus=mediaEntry(focusId)
 if(focus)checked.add(focus.kind+'/'+focusId)
 root.innerHTML=`<div class="filesTop16">
  <input type="search" placeholder="Поиск по имени и папке" aria-label="Поиск в файлах">
  ${option([['','Все категории'],...typeList],state.type16,'','Категория файлов')}
  ${option([['name','А → Я'],['reverse','Я → А'],['kind','Тип'],['folder','Папка']],state.sort16,'','Порядок файлов')}
  ${iconBtn('folder','Создать папку','','mk16')}
  ${soundOnly?'':iconBtn('plus','Импортировать папку с медиа','','import16')+'<input type="file" multiple webkitdirectory hidden>'}
 </div><div class="browser16"><nav></nav><section>
 <div class="crumb16"></div><div class="entries16"></div><div class="foot16"></div></section></div>
 <div class="fileOps16"></div>`
 const [type,sort]=root.querySelectorAll('select'),query=sel('[type=search]')
 if(focus)query.value=focus.name
 const action=(host,title,fn,cls='tiny')=>{
  const b=document.createElement('button');b.className=cls;b.type='button';b.textContent=title;b.onclick=fn;host.append(b);return b
 }
 const select=(host,values,title,val='')=>{
  const el=document.createElement('select');el.setAttribute('aria-label',title)
  for(const [v,label] of values)el.add(new Option(label,v,false,v===val))
  host.append(el);return el
 }
 const music=tunes?musicTools18({root,action,select,state,reset,refresh,query,type,sort}):null
 if(!tunes&&!soundOnly){
  const bar=sel('.filesTop16')
  const gallery=action(bar,'Эскизы',()=>{state.gallery18=!state.gallery18;persistLayout();draw()})
  gallery.classList.add('galleryToggle18')
  action(bar,'Фонотека',()=>openView('music'))
 }
 function reset(){
  checked.clear();anchor=null;page=0
  state.type16=type.value;state.sort16=sort.value
  if(!soundOnly)persistLayout()
  draw()
 }
 function go(path){
  state.list18='';state.folder16=path;query.value='';reset()
 }
 function refresh(){
  routingChanged()
  for(const other of document.querySelectorAll('dialog .files16'))other.draw?.()
 }
 function tree(){
  const nav=sel('nav')
  nav.replaceChildren();music?.tree(nav)
  for(const [path,label] of [['*','Все файлы'],['','Без папки'],...lib.folders.slice().sort((a,b)=>a.localeCompare(b,'ru')).map(path=>[path,path.split('/').at(-1)])]){
   const b=action(nav,label,()=>go(path),!music?.current()&&path===state.folder16?'tiny on':'tiny')
   b.title=path||label
   b.style.paddingLeft=Math.min(70,6+Math.max(0,path.split('/').length-1)*13)+'px'
   b.insertAdjacentHTML('afterbegin',svg(path==='*'?'layers':'folder'))
   if(path!=='*'){
    b.ondragover=e=>e.preventDefault()
    b.ondrop=e=>{
     e.preventDefault()
     const key=e.dataTransfer.getData('text/x-project-file')
     if(key&&libraryItems().some(r=>r.key===key))moveTo(path,checked.has(key)?checked:[key])
    }
   }
  }
 }
 function folderEditor(rename=false){
  const path=state.folder16
  const parent=rename?parentPath(path):path==='*'?'':path
  modal('asset16',rename?'Переименовать папку':'Новая папка',`<form><small>${esc(parent||'Корень проекта')}</small>
  <input aria-label="Имя папки" maxlength="55" required><button class="primary">Сохранить</button><div role="alert"></div></form>`)
  const f=$('asset16').querySelector('form'),input=f.querySelector('input')
  input.value=rename?path.split('/').at(-1):'';input.select()
  f.onsubmit=e=>{
   e.preventDefault()
   const value=input.value.trim(),next=[parent,value].filter(Boolean).join('/')
   const convert=v=>inFolder(path,v)?next+v.slice(path.length):v
   if(!value||value.includes('/')||next==='*'||lib.folders.includes(next)||next.length>240||rename&&lib.folders.some(v=>convert(v).length>240)){
    f.lastElementChild.textContent='Проверьте имя, длину и совпадения';return
   }
   if(rename){
    lib.folders=lib.folders.map(convert)
    lib.paths=Object.fromEntries(Object.entries(lib.paths).map(([key,p])=>[key,convert(p)]))
    lib.routes=Object.fromEntries(Object.entries(lib.routes).map(([p,value])=>[convert(p),value]))
    for(const key of Object.keys(lib.sets))lib.sets[key]=lib.sets[key].map(convert)
    for(const group of [...m.layers.values()])if(inFolder(path,group.folder)){m.layers.delete(group.folder);group.folder=convert(group.folder);m.layers.set(group.folder,group)}
   }else lib.folders.push(next)
   $('asset16').close();go(next);refresh()
  }
 }
 function moveTo(target,items=checked){
  for(const k of items){if(target)lib.paths[k]=target;else delete lib.paths[k]}
  checked.clear();refresh()
 }
 function ops(){
  const op=sel('.fileOps16'),path=state.folder16
  op.replaceChildren()
  const hasFolder=!!path&&path!=='*'
  if(checked.size){
   action(op,'Выбрано · '+checked.size+' ×',()=>{checked.clear();draw()})
   const to=select(op,[['','Без папки'],...lib.folders.map(v=>[v,v])],'Папка назначения')
   action(op,'Переместить',()=>moveTo(to.value))
  }
  const audio=shown.filter(v=>Object.hasOwn(channels,v.kind))
  const scope=[]
  if(audio.some(v=>checked.has(v.key)))scope.push(['picked','Выбранные файлы'])
  if(hasFolder)scope.push(['folder','Папка с подпапками'])
  if(Object.hasOwn(channels,type.value))scope.push(['kind','Категория · '+channels[type.value]])
  if(scope.length){
   const target=select(op,scope,'Назначить для')
   const route=select(op,[['','Наследовать'],...Object.entries(m.buses)],'Назначить канал')
   target.onchange=()=>{
    const ids=audio.filter(v=>checked.has(v.key)).map(v=>mediaEntry(v.id).bus)
    route.value=(target.value==='folder'?lib.routes[path]:target.value==='kind'?lib.types[type.value]:new Set(ids).size===1?ids[0]:'')||''
   }
   target.onchange()
   action(op,'Назначить канал',()=>{
    const bus=route.value
    if(target.value==='picked'){
     for(const r of audio)if(checked.has(r.key))mediaEntry(r.id).bus=bus
    }else{
     const [record,key]=target.value==='folder'?[lib.routes,path]:[lib.types,type.value]
     if(bus)Object.defineProperty(record,key,{value:bus,enumerable:true,configurable:true,writable:true})
     else delete record[key]
    }
    refresh();toast('Назначения обновлены')
   },'primary tiny')
  }else if(soundOnly)op.textContent='Выберите папку, категорию или отметьте файлы.'
  if(hasFolder&&audio.some(r=>r.kind!=='video'))action(op,m.layers.has(path)?'Остановить папку':'Слушать папку',()=>{playFolder(path);ops()})
  if(Object.values(lib.sets).length||m.layers.size){
   action(op,'Запомнить для сцены',()=>{lib.sets[s.page]=[...m.layers.keys()];saveMedia();toast('Сохранено · '+d.book[s.page].title)})
  }
  if(lib.sets[s.page]?.length)action(op,'Атмосфера сцены',()=>{playSet();ops()})
  if(m.layers.size)action(op,'Остановить папки',()=>{stopLayers();ops()})
 }
 function draw(){
  if(mixer!==m)return
  if(state.folder16!==''&&!lib.folders.includes(state.folder16))state.folder16='*'
  const path=state.folder16,term=query.value.trim().toLowerCase()
  const items=libraryItems().filter(v=>!soundOnly||Object.hasOwn(channels,v.kind))
  shown=(music?music.filter(items):items).filter(v=>{
   const p=pathOf(v.key)
   return (path==='*'||(path?inFolder(path,p):!p))&&(!type.value||v.kind===type.value)&&[v.name,p].join(' ').toLowerCase().includes(term)
  })
  const key=v=>sort.value==='kind'?v.kind:sort.value==='folder'?pathOf(v.key):v.name
  if(!music?.current())shown.sort((a,b)=>key(a).localeCompare(key(b),'ru',{numeric:true})*(sort.value==='reverse'?-1:1))
  checked=new Set(shown.map(v=>v.key).filter(k=>checked.has(k)))
  page=clamp(page,0,Math.max(0,Math.ceil(shown.length/60)-1))
  tree()
  const top=sel('.crumb16'),rows=sel('.entries16'),foot=sel('.foot16')
  top.replaceChildren();rows.replaceChildren();foot.replaceChildren()
  const all=document.createElement('input')
  all.type='checkbox';all.setAttribute('aria-label','Выделить все найденные');all.checked=shown.length&&checked.size===shown.length;all.indeterminate=checked.size>0&&!all.checked
  all.onchange=()=>{checked=new Set(all.checked?shown.map(v=>v.key):[]);draw()}
  top.append(all,document.createTextNode((music?.current()?.name||(path==='*'?'Все файлы':path||'Без папки'))+' · '+shown.length))
  if(path&&path!=='*'){
   action(top,'Изменить',()=>folderEditor(true))
   action(top,'Вверх',()=>go(parentPath(path)||'*'))
   if(!lib.folders.some(f=>parentPath(f)===path)&&!Object.values(lib.paths).includes(path)){
    action(top,'Удалить пустую',async()=>{
     if(!await ask('Удалить пустую папку «'+path+'»?')||mixer!==m)return
     lib.folders=lib.folders.filter(f=>f!==path)
     delete lib.routes[path]
     for(const key of Object.keys(lib.sets))lib.sets[key]=lib.sets[key].filter(v=>v!==path)
     go(parentPath(path)||'*');refresh()
    })
   }
  }
  music?.actions(shown,checked)
  rows.classList.toggle('gallery18',!!state.gallery18)
  sel('.galleryToggle18')?.setAttribute('aria-pressed',!!state.gallery18)
  for(const r of shown.slice(page*60,page*60+60)){
   const row=document.createElement('div'),[kind,icon]=resourceKinds[r.kind],item=Object.hasOwn(channels,r.kind)&&mediaEntry(r.id)
   row.className='file16';row.dataset.file=r.key;row.draggable=true
   const [bus,from]=item?resolveBus(item):[]
   row.innerHTML=`<input type="checkbox" aria-label="Выбрать · ${esc(r.name)}" ${checked.has(r.key)?'checked':''}>
    <button class="resource16">${r.src?`<img src="${esc(r.src)}" alt="">`:svg(icon)}<span>${esc(r.name)}<small>${esc(kind+' · '+(pathOf(r.key)||'Без папки'))}</small></span></button>
    ${item?`<small data-tip="Канал · ${esc(from)}">${esc(m.buses[bus])}</small>`:''}`
   row.querySelector('input').onclick=e=>{
    const yes=e.target.checked
    const index=shown.indexOf(r)
    const range=e.shiftKey&&anchor!=null?shown.slice(Math.min(anchor,index),Math.max(anchor,index)+1):[r]
    for(const v of range)if(yes)checked.add(v.key);else checked.delete(v.key)
    anchor=index;draw()
   }
   const button=row.querySelector('button')
   button.onclick=()=>item&&item.kind!=='video'?playAudio(r.id):soundOnly?null:useResource(r.kind,r.id)
   row.oncontextmenu=e=>{
    if(soundOnly){e.preventDefault();checked=new Set([r.key]);draw()}
    else resourceMenu(e,r.kind,r.id)
   }
   music?.rowActions(row,r,shown)
   row.ondragstart=e=>{
    e.dataTransfer.setData('text/x-project-file',r.key)
    if(['music','effect'].includes(r.kind))e.dataTransfer.setData('application/x-gms-effect',r.id)
   }
   rows.append(row)
  }
  if(!shown.length)rows.textContent='Здесь пока нет файлов'
  if(page)action(foot,'←',()=>{page--;draw();rows.scrollTop=0})
  if(shown.length>60)foot.append(document.createTextNode((page+1)+' / '+Math.ceil(shown.length/60)))
  if((page+1)*60<shown.length)action(foot,'→',()=>{page++;draw();rows.scrollTop=0})
  ops()
  if(music)syncTracks18()
 }
 root.draw=draw
 query.oninput=type.onchange=sort.onchange=reset
 sel('.mk16').onclick=()=>folderEditor()
 if(!soundOnly){
  const file=sel('[type=file]')
  sel('.import16').onclick=()=>file.click()
  file.onchange=()=>{
   if(!canPrepare()||!m.ready||m!==mixer)return
   const type=sel('select').value,base=state.folder16==='*'?'':state.folder16
   for(const blob of file.files){
    const kind=blob.type.startsWith('audio/')?type==='effect'?'effect':'music':blob.type.startsWith('video/')?'video':/^image\/(gif|png|jpeg|webp)$/.test(blob.type)?'image':''
    if(!kind||!blob.size||tunes&&!['music','effect'].includes(kind))continue
    let path=base
    for(const name of blob.webkitRelativePath.split('/').slice(0,-1)){
     const next=[path,name].filter(Boolean).join('/')
     if(next.length>240)break
     path=next
     if(!lib.folders.includes(path))lib.folders.push(path)
    }
    const id=uid('asset')
    m.items.push({id,file:blob,url:URL.createObjectURL(blob),name:blob.name,kind,scene:''})
    lib.paths[kind+'/'+id]=path
   }
   file.value='';saveMedia();drawMedia();draw()
  }
 }
 draw()
}

function soundSources(m=mixer){return [m.track,...m.effects.values(),m.film,...m.layers.values(),...m.tails].filter(Boolean)}
function volumeFor(m,el){
 const bed=el===m.track||el.folder||m.tails.has(el)
 const effects=[...m.effects.values()].some(sound=>!m.mutes[sound.channel]&&m.volume[sound.channel]>0)
 const film=m.film&&!m.film.paused&&['mix','track'].includes(m.mode)&&!m.mutes[m.film.channel]&&m.volume[m.film.channel]>0
 const duck=m.library.duck&&bed&&(effects||film)
 return clamp(m.volume[el.channel]*(el.fade16??1)*(duck ? .32 : 1),0,1)
}
function fadeSound(el,end){
 const m=mixer,initial=el.fade16??1,start=performance.now(),duration=m.library.fade*1000
 if(!end)m.tails.add(el)
 const signal=el.transition16=Symbol()
 function frame(t){
  if(m!==mixer||el.transition16!==signal)return
  const progress=duration?clamp((t-start)/duration,0,1):1
  el.fade16=initial+(end-initial)*progress
  el.volume=volumeFor(m,el)
  if(progress<1)requestAnimationFrame(frame)
  else if(!end){m.tails.delete(el);stopAudio(el);syncMixer()}
 }
 frame(start)
}
function stopLayers(){
 for(const el of mixer.layers.values())stopAudio(el)
 for(const el of mixer.tails)stopAudio(el)
 mixer.layers.clear();mixer.tails.clear();syncMixer()
}
function playSet(){
 const targets=mixer.library.sets[s.page]||[]
 for(const path of [...mixer.layers.keys()])if(!targets.includes(path))playFolder(path)
 for(const path of targets)if(!mixer.layers.has(path))playFolder(path)
}
function playFolder(folder,previous){
 const m=mixer
 const old=m.layers.get(folder)
 if(old){m.layers.delete(folder);fadeSound(old,0);if(!previous){syncMixer();return}}
 const list=m.items.filter(item=>['music','effect'].includes(item.kind)&&inFolder(folder,pathOf(item.kind+'/'+item.id)))
 if(!list.length)return toast('В папке нет звука')
 const item=list[(list.findIndex(v=>v.id===previous)+1)%list.length]
 const el=new Audio(item.url)
 el.folder=folder;el.mediaId=item.id;el.channel=fileBus(item);el.fade16=0
 m.layers.set(folder,el);monitorAudio(el);applyLevels()
 el.onended=()=>{if(mixer===m&&m.layers.get(el.folder)===el)playFolder(el.folder,item.id)}
 el.play().then(()=>{if(mixer===m&&m.layers.get(el.folder)===el){fadeSound(el,1);syncMixer()}}).catch(()=>{
  if(mixer===m&&m.layers.get(el.folder)===el){m.layers.delete(el.folder);stopAudio(el);audioError(item)}
 })
}
