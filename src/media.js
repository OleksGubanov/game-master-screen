'use strict'
// Окна управляют одним комплектом проигрывателей. Библиотека отделена от состояния партии.
const channels={music:'Музыка',effect:'Эффекты',video:'Видео'}
const soundModes=[['mix','Дорожка поверх музыки'],['track','Дорожка ролика'],['music','Отдельная музыка'],['silent','Без сопровождения']]
let mixer=null,mediaWrites=Promise.resolve()
function mediaEntry(id){return mixer?.items.find(v=>v.id===id)}
function audioActive(){return !!mixer&&(mixer.layers.size||mixer.tails.size||!!mixer.track&&!mixer.track.paused||mixer.effects.size>0||!!mixer.film)}
async function resetMedia(project){
 if(mixer){
  stopSounds();dropFilm()
  for(const bus of meters.values())bus.analyser.disconnect()
  meters.clear()
  for(const item of mixer.items)URL.revokeObjectURL(item.url)
 }
 const state=mixer={project,buses:{...channels},library:loadLibrary(),layers:new Map(),tails:new Set(),items:[],effects:new Map(),track:null,film:null,muted:false,ready:false,
  volume:{music:.35,effect:.65,video:.6},mutes:{},mode:'mix',draft:null}
 try{
  await mediaWrites
  if(state!==mixer)return
  const saved=await getData('медиа/'+project)
  if(state!==mixer)return
  if(saved){
   state.buses=loadBuses(saved.buses);state.library=loadLibrary(saved.library)
   for(const key of Object.keys(state.buses))state.volume[key]=clamp(saved.volume?.[key]??state.volume[key]??.5,0,1)
   if(soundModes.some(([k])=>k===saved.mode))state.mode=saved.mode
   state.items=saved.items.filter(v=>(Object.hasOwn(channels,v.kind)||v.kind==='image')&&safe(v.id)&&v.file instanceof Blob)
    .map(v=>({...v,url:URL.createObjectURL(v.file)}))
  }else if(d?.a.id===project&&d.a.tavern&&s?.director?.pages?.[d.pages[0].id]?.sounds?.length){
   seedTavernAudio(state)
   if(d.a.lantern18){
    const page=d.pages[0].id
    const tracks=await Promise.all([0,1,2].map(i=>lanternAsset('music'+i+'.ogg')))
    if(state!==mixer)return
    seedLantern(state,tracks,page)
   }
   saveMedia()
  }
 }catch(e){if(mixer===state)toast('Не удалось открыть медиатеку профиля')}
 if(state===mixer){state.ready=true;drawMedia();if(d&&s)renderConsole()}
}
function saveMedia(){
 const state=mixer
 const data={library:structuredClone(state.library),buses:{...state.buses},volume:{...state.volume},mode:state.mode,items:state.items.map(({url,...item})=>item)}
 mediaWrites=mediaWrites.then(()=>writeData([['медиа/'+state.project,data]])).catch(()=>{
  if(mixer===state)toast('Не хватает места для медиатеки. Изменения доступны до закрытия проекта.')
 })
 return mediaWrites
}
function importMedia(input,kind,scene){
 const files=Array.from(input.files);input.value=''
 if(!mixer.ready||!files.length)return
 for(const file of files){
  if(!file.size||!(kind==='video'?/\.(webm|mp4|ogv)$/i:/\.(mp3|wav|ogg|oga|m4a|flac|opus)$/i).test(file.name)){
   toast('Проверь формат файла · '+file.name);continue
  }
  const id=uid('медиа')
  mixer.items.push({id,file,kind,scene,name:file.name,loop:false,url:URL.createObjectURL(file)})
  if(kind==='music'&&scene){sceneInfo(scene).playlist=scene;save()}
 }
 saveMedia();drawMedia()
}
function itemScene(e){return e.target.closest('.area[data-view=media]')?mediaScene():s.page}
function mediaMenu(e,id){
 const item=mediaEntry(id),scene=itemScene(e)
 ctx7(e,[
  ...(item.kind!=='image'?[['Звуковой канал',()=>busPanel(id),'vertical']]:[]),
  ...(['image','video'].includes(item.kind)?[['В запас',()=>{slotSet('b',{kind:item.kind,id});renderConsole()},'tv']]:[]),
  ...(editing&&['music','effect'].includes(item.kind)?[['На панель звуков',()=>pinSound(id),'wave']]:[]),[item.scene?'Во всём проекте':'Только в сцене · '+d.book[scene].title,()=>{
   item.scene=item.scene?'':scene;if(item.scene&&item.kind==='music'){sceneInfo(scene).playlist=scene;save()}saveMedia();drawMedia()
  },'layers'],['Убрать из медиатеки',async()=>{
   const state=mixer
   if(!await ask('Убрать «'+item.name+'» из медиатеки? Исходный файл останется.')||state!==mixer)return
   if(mixer.track?.mediaId===id)stopTrack()
   delete mixer.library.paths[item.kind+'/'+id]
   for(const q of mixer.library.lists)q.tracks=q.tracks.filter(v=>v!==id)
   for(const [path,el] of mixer.layers)if(el.mediaId===id){stopAudio(el);mixer.layers.delete(path)}
   if(stage.layout16&&zoneLeaves(stage.layout16).some(n=>n.asset===id))stopScreen16()
   if(mixer.effects.has(id))stopEffect(id)
   if(mixer.film?.mediaId===id)endFilm()
   if(mixer.draft===id)mixer.draft=null
   if(item.kind==='image'&&stage.live?.id===id)hidePlayer()
   mixer.items=mixer.items.filter(v=>v!==item)
   if(s.slotB?.id===id)s.slotB=null
   if($(slotDialog).open)$(slotDialog).close()
   for(const scene of Object.values(s.director.pages))scene.sounds=scene.sounds.filter(sound=>sound.target!==id)
   URL.revokeObjectURL(item.url);saveMedia();drawMedia();renderConsole();save()
  },'x']])
}
function drawMedia(){
 if(!d||!mixer)return
 for(const area of document.querySelectorAll('.area[data-view=media],.area[data-view=music],.area[data-view=library],.area[data-view=composer],.area[data-view=outline]:has(.library14)')){
  inPane(area,()=>renderArea(area))
 }
 syncMixer()
}
function mediaLevel(key,value){
 mixer.volume[key]=clamp(value/100,0,1)
 applyLevels();saveMedia();syncMixer()
}
function applyLevels(){
 const m=mixer
 for(const el of soundSources(m)){
  if(!el)continue
  el.volume=volumeFor(m,el)
  el.muted=m.muted||!!m.mutes[el.channel]||el===m.film&&(curtained18()||!['mix','track'].includes(m.mode))||!!el.folder&&!!m.film&&!['mix','music'].includes(m.mode)
 }
}
function muteMedia(){mixer.muted=!mixer.muted;applyLevels();syncMixer()}
function stopAudio(el){
 if(!el)return
 el.transition16=null;el.meterSource?.disconnect();el.onended=el.onerror=null;el.pause();el.removeAttribute('src');el.load()
}
function stopTrack(){stopAudio(mixer.track);mixer.track=null}
function stopEffect(id){stopAudio(mixer.effects.get(id));mixer.effects.delete(id);applyLevels()}
function stopSounds(){
 stopLayers()
 stopTrack()
 for(const key of mixer.effects.keys())stopEffect(key)
 syncMixer()
}
function stopMedia(){
 if(stage.busy&&stage.pending?.kind==='video'){
  stage.seq++;stage.busy=false;stage.pending=null;screenView()
 }
 stopSounds()
 if(mixer.film)endFilm()
}
function toggleLoop(id){
 const item=mediaEntry(id)
 item.loop=!item.loop
 for(const el of [mixer.track,mixer.effects.get(id),mixer.film])if(el?.mediaId===id)el.loop=item.loop
 saveMedia();syncMixer()
}
function playAudio(id,asEffect=false,queue=null){
 const item=mediaEntry(id),state=mixer
 if(!item||!['music','effect'].includes(item.kind))return
 const music=!asEffect&&(item.kind==='music'||!!queue)
 if(music&&state.film&&!['mix','music'].includes(state.mode))setSoundMode('music')
 if(music&&!queue&&state.track?.mediaId===id){
  const track=state.track
  if(!track.paused)track.pause()
  else track.play().catch(()=>{if(mixer===state&&state.track===track)audioError(item)})
  syncMixer();return
 }
 if(!music&&state.effects.has(id)){stopEffect(id);syncMixer();return}
 const el=new Audio(item.url)
 el.mediaId=id;el.channel=fileBus(item);el.queue18=queue;el.loop=queue?state.library.repeat18==='single':!asEffect&&item.loop;monitorAudio(el)
 if(music){el.scene=item.scene||state.track?.scene||sceneInfo().playlist||'';if(state.track){state.track.onended=null;fadeSound(state.track,0)}state.track=el;el.fade16=0;fadeSound(el,1)}
 else state.effects.set(id,el)
 applyLevels()
 el.onplay=el.onpause=syncMixer
 el.ontimeupdate=syncTimes
 el.onended=()=>{
  if(music&&state.track===el){
   const list=playlist()
   if(queue&&list.length===1&&state.library.repeat18==='all'){el.currentTime=0;el.play().catch(()=>audioError(item))}
   else if(queue?list.length&&(state.library.repeat18!=='end'||list.at(-1)?.id!==id):list.length>1)nextTrack(1)
   else {stopTrack();syncMixer()}
  }else if(!music&&state.effects.get(id)===el){stopEffect(id);syncMixer()}
 }
 el.play().catch(()=>{
  if(mixer!==state||(music?state.track:state.effects.get(id))!==el)return
  if(music)stopTrack()
  else stopEffect(id)
  audioError(item)
 })
 syncMixer()
}
function audioError(item){toast('Файл недоступен или формат не поддерживается · '+item.name);syncMixer()}
function activeQueue18(){
 return mixer.track?mixer.track.queue18:sceneList18()?.tracks
}
function playlist(){
 const ids=activeQueue18()
 if(ids){
  const entries=new Map(mixer.items.filter(v=>['effect','music'].includes(v.kind)).map(v=>[v.id,v]))
  return ids.map(id=>entries.get(id)).filter(Boolean)
 }
 const page=mixer.track?.scene??sceneInfo().playlist
 return mixer.items.filter(v=>v.kind==='music'&&(!v.scene||v.scene===page))
}
function nextTrack(step=0){
 if(!step&&mixer.track){
  const el=mixer.track
  if(el.paused)el.play().catch(()=>audioError(mediaEntry(el.mediaId)))
  else el.pause()
  syncMixer();return
 }
 const id=mixer.track?.mediaId,list=playlist()
 if(!list.length)return openView('media')
 if(step&&list.length===1&&id){mixer.track.currentTime=0;if(!mixer.track.paused)return}
 const index=list.findIndex(v=>v.id===id)
 playAudio(list[index<0?0:(index+step+list.length)%list.length].id,false,activeQueue18()?.slice())
}
function quickEffects(e){
 const items=mixer.items.filter(v=>v.kind==='effect'&&(!v.scene||v.scene===s.page))
 dockPopup(e,items.length?items.map(v=>[v.name,()=>playAudio(v.id),mixer.effects.has(v.id)?'stop':'play']):
  [['Добавить эффекты',()=>openView('media'),'plus']],'Звуковые эффекты')
}
function setSoundMode(mode){
 mixer.mode=mode
 if(mixer.film&&!['mix','music'].includes(mode))mixer.track?.pause()
 applyLevels();saveMedia();syncMixer()
}
function prepareFilm(id){
 mixer.draft=id
 for(const video of document.querySelectorAll('.previewFilm'))video.pause()
 drawMedia()
}
function dropFilm(){
 const video=mixer?.film
 if(!video)return
 mixer.film=null;mixer.before=null
 video.onended=video.onerror=video.onpause=video.onplay=video.onseeked=null
 if(video.callback)video.cancelVideoFrameCallback(video.callback)
 video.meterSource?.disconnect();video.pause();video.removeAttribute('src');video.load()
 if(panelState()&&video.screen===stage.doc.getElementById('slot')){
  const blank=stage.doc.createElement('img');blank.id='slot';blank.style.visibility='hidden';video.screen.replaceWith(blank)
 }
 applyLevels();syncMixer()
}
function endFilm(){
 const previous=mixer.before
 dropFilm()
 stage.live=null;stage.paused=false;stage.busy=false;stage.seq++
 if(previous&&panelState()){
  const slot=stage.doc.getElementById('slot')
  slot.replaceWith(previous.frame)
  stage.live=previous.item;stage.paused=previous.item.kind==='map'
  slotSet('a',copySlot(stage.live));projectPlayer();screenView()
 }else hidePlayer()
}
async function broadcastFilm(id,button,swapFrom=null,offset=0){
 if(noAir16())return
 const item=mediaEntry(id)
 if(!item||(!panelState()&&!openOutput()))return
 if(stage.button)return toast('Сначала нажмите «Начать показ» у игроков')
 const state=mixer,doc=stage.doc,video=document.createElement('video')
 const preview=button?.closest('.area')?.querySelector('.previewFilm')
 const start=preview&&!preview.ended?preview.currentTime:offset||0
 preview?.pause()
 const seq=++stage.seq
 stage.busy=true;stage.pending={kind:'video',id}
 video.muted=true;video.playsInline=true;video.src=item.url
 video.mediaId=id;video.channel=fileBus(item);video.loop=item.loop;monitorAudio(video)
 video.currentTime=start
 try{await video.play()}catch(e){
  video.meterSource?.disconnect()
  if(seq===stage.seq){stage.busy=false;audioError(item);screenView()}
  return
 }
 if(mixer!==state||!panelState()||doc!==stage.doc||seq!==stage.seq){video.meterSource?.disconnect();video.pause();return}
 const before=mixer.film?mixer.before:stage.live&&(stage.live.kind!=='note'||isPublic(d,stage.live.id))?{item:stage.live,frame:doc.getElementById('slot')}:null
 dropFilm()
 mixer.before=before;mixer.film=video
 // Звук и позиция принадлежат одному проигрывателю в окне мастера.
 // Второй монитор получает только декодированные публичные кадры.
 const screen=video.screen=doc.createElement('canvas')
 screen.id='slot';screen.width=video.videoWidth;screen.height=video.videoHeight
 const ctx=screen.getContext('2d',{alpha:false})
 function frame(){
  if(mixer.film!==video||!panelState()||doc!==stage.doc)return
  ctx.drawImage(video,0,0,screen.width,screen.height)
  for(const panel of document.querySelectorAll('.preview16 [data-player=air] canvas')){
   const k=Math.min(panel.width/screen.width,panel.height/screen.height)
   panel.getContext('2d').drawImage(screen,(panel.width-screen.width*k)/2,(panel.height-screen.height*k)/2,screen.width*k,screen.height*k)
  }
  if(!stage.layout16)for(const copy of document.querySelectorAll('.videoMonitor')){
   if(copy.width!==screen.width||copy.height!==screen.height){copy.width=screen.width;copy.height=screen.height}
   copy.getContext('2d').drawImage(screen,0,0)
  }
  const large=!stage.layout16&&$('screenBox').open&&$('screenBox').querySelector('.live15 canvas')
  if(large){
   const k=Math.min(large.width/screen.width,large.height/screen.height)
   large.getContext('2d').drawImage(video,(large.width-screen.width*k)/2,(large.height-screen.height*k)/2,screen.width*k,screen.height*k)
  }
  const thumb=!stage.layout16&&$('liveThumb').querySelector('canvas')
  if(thumb)thumb.getContext('2d').drawImage(video,0,0,thumb.width,thumb.height)
  video.callback=video.requestVideoFrameCallback(frame)
 }
 frame()
 video.onseeked=()=>{if(video.paused)ctx.drawImage(video,0,0,screen.width,screen.height)}
 clearPulse();doc.getElementById('slot').replaceWith(screen)
 stage.busy=false;stage.paused=false;stage.live={kind:'video',id,title:item.name};slotDone({...stage.live,swapFrom});projectPlayer()
 if(!['mix','music'].includes(mixer.mode))mixer.track?.pause()
 applyLevels()
 video.onended=()=>endFilm()
 video.onerror=()=>{endFilm();audioError(item)}
 video.ontimeupdate=syncTimes
 video.onplay=video.onpause=()=>{if(mixer.film===video){stage.paused=video.paused;applyLevels();syncMixer();screenView()}}
 screenView();syncMixer()
}
function pauseFilm(){
 const v=mixer.film
 if(v.paused)v.play().catch(()=>toast('Не удалось продолжить видео'))
 else v.pause()
}
function timecode(seconds){
 const n=Math.floor(seconds||0)
 return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
}
function syncTimes(){
 for(const input of document.querySelectorAll('[data-timeline]')){
  const el=mixer?.[input.dataset.timeline]
  input.parentElement.hidden=!el
  if(!el)continue
  input.max=Number.isFinite(el.duration)?el.duration:0
  input.value=el.currentTime
  input.nextElementSibling.textContent=timecode(el.currentTime)
 }
}
function seekMedia(input){
 const el=mixer[input.dataset.timeline]
 if(el&&Number.isFinite(el.duration))el.currentTime=Number(input.value)
}
function mediaUI(){
 const node=nodeAt(pane.dataset.path),kind=node.channel||'music'
 const scene=mediaScene(),filter=node.sceneOnly
 const files=mixer.items.filter(v=>v.kind===kind&&(!filter||!v.scene||v.scene===scene))
 const draft=mediaEntry(mixer.draft)
 const tabs=Object.entries(channels).map(([k,title])=>btn(title,`setChannel('${k}')`,kind===k?'on':'')).join('')
 const items=files.map(item=>{
  const cmd=kind==='video'?'prepareFilm':'playAudio'
  return `<div class="mediaRow" ${kind==='effect'&&editing?`draggable="true" ondragstart="startPad(event,'effect','${item.id}')"`:''} oncontextmenu="mediaMenu(event,'${item.id}')">
   <button class="cue" data-cue="${item.id}" onclick="${cmd}('${item.id}')"><span></span><span>${esc(item.name)}<small>${esc(item.scene?d.book[item.scene]?.title||'Сцена недоступна':'Весь проект')}</small></span></button>
   ${iconBtn('repeat','Повтор',`toggleLoop('${item.id}')`).replace('<button ',`<button data-loop="${item.id}" `)}
   ${iconBtn('dots','Действия с файлом',`mediaMenu(event,'${item.id}')`)}</div>`
 }).join('')
 return `<div class="mediaBox">
 <nav>${btn('Фонотека',"openView('music')",'tiny')}${iconBtn('vertical','Каналы микшера','busPanel()')}${iconBtn('folder','Все медиа проекта',"openLibrary('media')")}${tabs}</nav>
 <label class="toggle"><input type="checkbox" ${filter?'checked':''} onchange="scopeMedia(this.checked)">Для сцены · ${esc(d.book[scene].title)}</label>
 <div class="mediaOptions"><label class="button tiny">＋ Добавить<input type="file" hidden multiple accept="${kind==='video'?'video/*':'audio/*'}" onchange="importMedia(this,'${kind}','${filter?scene:''}')" ${mixer.ready?'':'disabled'}></label>
 <input type="range" data-level="${kind}" min="0" max="100" aria-label="Громкость · ${channels[kind]}" oninput="mediaLevel('${kind}',this.value)"></div>
 ${kind==='video'?`<label>Звук при показе${option(soundModes,mixer.mode,'setSoundMode(this.value)','Звук ролика')}</label>`:''}
 ${kind==='video'&&draft?`<video class="previewFilm" muted preload="metadata" src="${draft.url}"></video>
 <div class="bar">${btn('Просмотр', 'previewPlay(this)','tiny')}${btn('Показать всем',`broadcastFilm('${draft.id}',this)`,'primary tiny')}</div>
 <input aria-label="Начало показа" type="range" min="0" max="100" value="0" oninput="previewSeek(this)">`:''}
 <div class="cueList">${items||'<p class="sub">Добавьте файл с компьютера. Он сохранится в профиле для этого проекта.</p>'}</div>
 <div class="playing" data-playing></div>
 <div class="timeline" hidden><input aria-label="Позиция музыки" type="range" data-timeline="track" step=".1" oninput="seekMedia(this)"><output></output></div>
 <div class="timeline" hidden><input aria-label="Позиция ролика" type="range" data-timeline="film" step=".1" oninput="seekMedia(this)"><output></output></div>
 <div class="bar">${btn('Остановить всё','stopMedia()','tiny danger')}<small>Системный выход</small></div></div>`
}
function previewPlay(button){
 const v=button.closest('.area').querySelector('video')
 if(v.paused)v.play().catch(()=>toast('Не удалось открыть видео'))
 else v.pause()
}
function previewSeek(input){
 const v=input.closest('.area').querySelector('video')
 if(Number.isFinite(v.duration))v.currentTime=v.duration*input.value/100
}
function setChannel(kind){nodeAt(pane.dataset.path).channel=kind;persistLayout();drawMedia()}
function scopeMedia(on){nodeAt(pane.dataset.path).sceneOnly=on;persistLayout();drawMedia()}
function mountMedia(){syncMixer()}
function syncMixer(){
 const m=mixer
 if(!m||!$('soundControls'))return
 const music=m.track,film=m.film
 const paused=!music||music.paused
 showLevels();drawSounds();syncTracks18()
 if(meterContext&&!frameMeter&&audioActive())frameMeter=requestAnimationFrame(readMeters)
 const bar=$('soundControls')
 const musicLabel=mediaEntry(music?.mediaId)?.name||'Музыка'
 fillPart(bar,iconBtn('previous','Предыдущая композиция','nextTrack(-1)')+iconBtn(paused?'play':'pause',(paused?'Играть · ':'Пауза · ')+musicLabel,'nextTrack()')+iconBtn('forward','Следующая композиция','nextTrack(1)')+
  iconBtn('wave','Звуковые эффекты','quickEffects(event)',m.effects.size?'picked':'')+
  iconBtn(m.muted?'mute':'sound',m.muted?'Вернуть звук':'Выключить весь звук','muteMedia()',m.muted?'muted':'')+
  iconBtn('music','Медиа',"openView('media')"))
 for(const button of document.querySelectorAll('[data-cue]')){
  const id=button.dataset.cue,song=music?.mediaId===id,effect=m.effects.has(id)
  button.classList.toggle('on',song||effect||m.draft===id)
  fillPart(button.firstElementChild,svg(effect?'stop':song&&!paused?'pause':mediaEntry(id)?.kind==='video'?'film':'play'))
 }
 for(const button of document.querySelectorAll('[data-loop]')){
  const on=!!mediaEntry(button.dataset.loop)?.loop
  button.setAttribute('aria-pressed',on);button.classList.toggle('picked',on)
 }
 for(const level of document.querySelectorAll('[data-level]')){
  const key=level.dataset.level
  level.value=m.volume[key]*100
  if(level.closest('.mediaOptions')){
   level.setAttribute('aria-label','Громкость · '+m.buses[key])
   level.dataset.tip='Громкость канала · '+m.buses[key]
  }
 }
 for(const cue of document.querySelectorAll('[data-cue]')){
  const item=mediaEntry(cue.dataset.cue)
  if(item&&cue.querySelector('small')){
   const name=m.buses[fileBus(item)]
   const scope=item.scene?d.book[item.scene]?.title||'': 'Весь проект'
   cue.querySelector('small').textContent=scope+' · '+name
  }
 }
 for(const mode of document.querySelectorAll('[aria-label="Звук ролика"]'))mode.value=m.mode
 for(const line of document.querySelectorAll('[data-playing]')){
  const label=film?mediaEntry(film.mediaId)?.name:''
  fillPart(line,(music?`<div class="mediaRow">${iconBtn(paused?'play':'pause',paused?'Продолжить музыку':'Пауза музыки','nextTrack()')}<span>${esc(musicLabel)}</span>${iconBtn('stop','Остановить музыку','stopTrack();syncMixer()')}</div>`:'')+
   (film?`<div class="mediaRow">${iconBtn(film.paused?'play':'pause',film.paused?'Продолжить ролик':'Пауза видео','pauseFilm()')}<span>${esc(label)}</span>${iconBtn('stop','Завершить ролик','endFilm()')}</div>`:'')+
   (m.effects.size?`<small>Эффекты · ${m.effects.size}</small>`:''))
 }
 syncTimes()
}

// Профиль переносится по явной команде. В приключении и журнале двоичных файлов нет.
async function packMedia(files,projects){
 await mediaWrites
 const media=[]
 let bytes=Array.from(files.values()).reduce((n,v)=>n+v.size,0)
 for(const project of new Set(projects)){
  const library=await getData('медиа/'+project)
  if(!library?.items.length&&!library?.buses)continue
  const {volume,mode}=library
  const items=library.items.map(({file,...item})=>{
   bytes+=file.size
   must(bytes<512*1024*1024,'Медиатека не помещается в 512 МиБ. Снимите флажок переноса медиа.')
   files.set('Медиа/'+project+'/'+item.id,file)
   return {...item,type:file.type}
  })
  media.push({project,volume,mode,items,library:library.library,buses:library.buses})
 }
 return media
}
async function unpackMedia(files,meta,additions){
 const known=new Set([...meta.drafts,...meta.parties]),seen=new Set()
 let count=0
 must(Array.isArray(meta.media||[]),'Повреждена медиатека')
 for(const group of meta.media||[]){
  const {project,items,volume,mode}=group
  must(known.has(project)&&!seen.has(project)&&Array.isArray(items),'Неизвестный проект медиатеки')
  seen.add(project)
  const key='медиа/'+project
  if(d?.a.id===project||await getData(key))continue
  const ids=new Set()
  const restored=items.map(({id,kind,name,scene,loop,type,bus})=>{
   const blob=files.get('Медиа/'+project+'/'+id)
   must(safe(id)&&!ids.has(id)&&blob?.size&&(Object.hasOwn(channels,kind)||kind==='image')&&typeof name==='string'&&(!scene||safe(scene)),'Повреждён файл медиатеки')
   ids.add(id)
   const mime=/^(audio|video|image)\/[\w.+-]+$/.test(type)?type:''
   return {id,kind,name,bus:safe(bus)?bus:null,scene:scene||'',loop:!!loop,file:blob.slice(0,blob.size,mime)}
  })
  additions.push([key,{items:restored,volume,mode,library:loadLibrary(group.library),buses:loadBuses(group.buses)}]);count+=restored.length
 }
 return count
}

// У каждой дорожки свой измеритель после регулятора HTMLMediaElement.
// Общий узел эффектов складывает одновременно запущенные звуки.
let meterContext,frameMeter
const meters=new Map()
function monitorAudio(el){
 if(!window.AudioContext)return
 try{
  const ac=meterContext??=new AudioContext()
  if(ac.state==='suspended')ac.resume().catch(()=>{})
  let bus=meters.get(el.channel)
  if(!bus){
   const analyser=ac.createAnalyser()
   analyser.fftSize=2048
   analyser.connect(ac.destination)
   bus={analyser,samples:new Float32Array(analyser.fftSize),peak:0}
   meters.set(el.channel,bus)
  }
  const src=el.meterSource||ac.createMediaElementSource(el)
  src.connect(bus.analyser)
  el.meterSource=src
  if(!frameMeter)frameMeter=requestAnimationFrame(readMeters)
 }catch{ /* При отсутствии Web Audio оставляем штатное воспроизведение. */ }
}
function readMeters(){
 let moving=false
 for(const [k,bus] of meters){
  const {samples,analyser}=bus
  analyser.getFloatTimeDomainData(samples)
  let peak=0
  for(const v of samples)peak=Math.max(peak,Math.abs(v))
  const decibels=20*Math.log10(Math.max(peak,.001))
  const level=clamp((decibels+60)/60,0,1)
  bus.peak=Math.max(level,bus.peak-.032)
  const line=$('meter_'+k)
  if(line){
   line.style.setProperty('--value',Math.round(bus.peak*100)+'%')
   line.dataset.db=Math.round(decibels)
   line.title=(mixer.buses[k]||channels[k])+' · '+(level?Math.round(decibels):'−∞')+' дБ'
  }
  moving||=bus.peak>0
 }
 frameMeter=moving||audioActive()?requestAnimationFrame(readMeters):null
}
