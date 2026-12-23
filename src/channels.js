'use strict'
// Тип файла определяет способ воспроизведения. Канал определяет громкость и измеритель.
function loadBuses(raw){
 const result={...channels}
 for(const [id,name] of Object.entries(raw||{})){
  if(safe(id)&&(Object.hasOwn(channels,id)||id.startsWith('bus_'))&&lineOf(name))result[id]=lineOf(name).slice(0,28)
 }
 return result
}
function fileBus(item){
 return resolveBus(item)[0]
}
function routingChanged(){
 for(const source of soundSources()){
  const item=source&&mediaEntry(source.mediaId)
  if(!item||source.channel===fileBus(item))continue
  source.channel=fileBus(item)
  if(source.meterSource){source.meterSource.disconnect();monitorAudio(source)}
 }
 applyLevels();saveMedia();syncMixer()
 for(const browser of document.querySelectorAll('#main .files16'))browser.draw?.()
}
function busPanel(focusId){
 if(!mixer.ready)return toast('Медиатека загружается')
 const buses=Object.entries(mixer.buses)
 modal('buses15','Каналы микшера',`<div class="busList15">
 ${buses.map(([id,name])=>`<div class="line15" data-channel="${id}">
 <input maxlength="28" aria-label="Название канала · ${esc(name)}" value="${esc(name)}" onchange="renameBus(this,'${id}')">
 <input type="range" min="0" max="100" aria-label="Громкость канала · ${esc(name)}" data-level="${id}" value="${Math.round(mixer.volume[id]*100)}" oninput="mediaLevel('${id}',this.value);this.nextElementSibling.textContent=this.value+'%'">
 <output>${Math.round(mixer.volume[id]*100)}%</output>
 ${Object.hasOwn(channels,id)?svg('lock'):iconBtn('x','Удалить канал','removeBus(\''+id+'\')')}</div>`).join('')}</div>
 <form class="bar gap" onsubmit="event.preventDefault();newBus(this)">
 <input name="name15" required maxlength="28" placeholder="Например, погода" aria-label="Новый канал">
 <button class="primary">Добавить канал</button></form>
 <div class="audioPrefs16"><label>Переход, с <input type="number" min="0" max="5" step=".1" value="${mixer.library.fade}" onchange="mixer.library.fade=clamp(+this.value,0,5);saveMedia()"></label>
 <label><input type="checkbox" ${mixer.library.duck?'checked':''} onchange="mixer.library.duck=this.checked;applyLevels();saveMedia()"> Приглушать фон при эффектах и видео</label></div>
 <div class="files16"></div><small>Файл → ближайшая папка → категория → исходный канал. «Наследовать» снимает назначение.</small>`)
 fileBrowser($('buses15').querySelector('.files16'),{},true,focusId)
}
function validBus(name,id){
 return name&&Object.entries(mixer.buses).every(([k,v])=>k===id||v.toLowerCase()!==name.toLowerCase())
}
function renameBus(input,id){
 const name=input.value.trim()
 if(!validBus(name,id)){input.value=mixer.buses[id];return toast('Укажите уникальное название канала')}
 mixer.buses[id]=name
 for(const option of $('buses15').querySelectorAll(`option[value="${id}"]`))option.textContent=name
 routingChanged();$('buses15').querySelector('.files16').draw()
}
function newBus(form){
 const name=form.elements.name15.value.trim()
 if(!validBus(name))return toast('Укажите уникальное название канала')
 const id='bus_'+uid('mix')
 mixer.buses[id]=name;mixer.volume[id]=.5
 routingChanged();busPanel()
}
async function removeBus(id){
 const state=mixer
 if(Object.hasOwn(channels,id)||!await ask('Удалить канал? Его назначения для файлов, папок и категорий будут сняты.')||mixer!==state)return
 for(const item of mixer.items)if(item.bus===id)delete item.bus
 for(const map of [mixer.library.routes,mixer.library.types])for(const k of Object.keys(map))if(map[k]===id)delete map[k]
 delete mixer.buses[id];delete mixer.volume[id];delete mixer.mutes[id]
 routingChanged();meters.get(id)?.analyser.disconnect();meters.delete(id);busPanel()
}
