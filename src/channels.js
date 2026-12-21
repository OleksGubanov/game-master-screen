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
 return Object.hasOwn(mixer.buses,item.bus)?item.bus:item.kind
}
function routingChanged(){
 for(const source of [mixer.track,mixer.film,...mixer.effects.values()]){
  const item=source&&mediaEntry(source.mediaId)
  if(!item||source.channel===fileBus(item))continue
  source.channel=fileBus(item)
  if(source.meterSource){source.meterSource.disconnect();monitorAudio(source)}
 }
 applyLevels();saveMedia();syncMixer()
}
function busPanel(focusId){
 if(!mixer.ready)return toast('Медиатека загружается')
 const items=mixer.items.filter(item=>item.kind!=='image')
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
 <hr><div class="k">Направить звук файла в канал</div>
 <div class="routes15">${items.map(item=>`<label class="flow" data-route="${item.id}"><span>${esc(item.name)}<small>${channels[item.kind]}</small></span>
 ${option(buses,fileBus(item),`mediaEntry('${item.id}').bus=this.value;routingChanged()`,'Канал · '+item.name)}</label>`).join('')||'<small>Добавьте музыку, эффекты или видео в окне «Медиа».</small>'}</div>`)
 if(focusId)$('buses15').querySelector(`[data-route="${focusId}"] select`)?.focus()
}
function validBus(name,id){
 return name&&Object.entries(mixer.buses).every(([k,v])=>k===id||v.toLowerCase()!==name.toLowerCase())
}
function renameBus(input,id){
 const name=input.value.trim()
 if(!validBus(name,id)){input.value=mixer.buses[id];return toast('Укажите уникальное название канала')}
 mixer.buses[id]=name
 for(const option of $('buses15').querySelectorAll(`option[value="${id}"]`))option.textContent=name
 routingChanged()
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
 if(Object.hasOwn(channels,id)||!await ask('Удалить канал? Его файлы вернутся в исходные каналы.')||mixer!==state)return
 for(const item of mixer.items)if(item.bus===id)delete item.bus
 delete mixer.buses[id];delete mixer.volume[id];delete mixer.mutes[id]
 routingChanged();meters.get(id)?.analyser.disconnect();meters.delete(id);busPanel()
}
