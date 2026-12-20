'use strict'
// Вкладки принадлежат профилю. В партии хранятся ссылки на избранные вкладки сцены.
let inspected=0
function spaceKey(item){return item.key??=uid('space')}
function tabForScene(){return s.tabs[s.page]}
function recallTab(){
 const tab=tabForScene()
 if(!tab.ids.length)return
 const i=spaces.items.findIndex(v=>spaceKey(v)===tab.active)
 const next=i>=0?i:spaces.items.findIndex(v=>tab.ids.includes(spaceKey(v)))
 if(next>=0){
  spaces.active=next;layout=spaces.items[next].tree;maximized=null;peek=null;pane=null
  persistLayout()
 }
}
function pinTab(i,yes){
 const tab=tabForScene(),key=spaceKey(spaces.items[i])
 tab.ids=tab.ids.filter(id=>id!==key)
 if(yes)tab.ids.push(key)
 if(!tab.ids.includes(tab.active))tab.active=tab.ids[0]||''
 persistLayout();spaceBar();save()
}
function headerScenes(){
 fillPart($('sceneTabs'),d.pages.filter(p=>sceneInfo(p.id).pinned||s.page===p.id).map(p=>`<button aria-pressed="${s.page===p.id}" onclick="focusScene('${p.id}')" data-tip="В работу · ${esc(p.title)}">${esc(p.title)}</button>`).join(''))
 $('sceneTabs').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function spaceList(){
 return spaces.items.map((v,i)=>btn(v.name,`manageSpaces(${i})`,i===inspected?'on':'')).join('')
}
function moveSpace(step){
 const to=inspected+step,active=spaces.items[spaces.active]
 if(!spaces.items[to])return
 spaces.items.splice(to,0,spaces.items.splice(inspected,1)[0])
 spaces.active=spaces.items.indexOf(active)
 persistLayout();spaceBar();manageSpaces(to)
}
function createSpace(key){
 const item=newSpace(key)
 item.name=uniqueName(item.name)
 const i=spaces.items.push(item)-1
 $('spacesDialog').close();switchSpace(i)
}
function saveSpace(copy){
 let name=$('spaceName').value.trim()
 if(copy&&name===spaces.items[inspected].name)name=uniqueName(name.slice(0,24)+' · копия')
 if(!name||spaces.items.some((v,i)=>v.name===name&&(copy||i!==inspected))){
  $('spaceError').textContent='Введите другое непустое название';return
 }
 if(copy)return duplicateSpace(inspected,name)
 spaces.items[inspected].name=name
 persistLayout();spaceBar();$('spacesDialog').close()
}
async function removeSpace(){
 if(spaces.items.length<2||!await ask('Удалить раскладку «'+spaces.items[inspected].name+'»? Партия останется.'))return
 const active=spaces.items[spaces.active]
 spaces.items.splice(inspected,1)
 $('spacesDialog').close()
 switchSpace(Math.max(0,spaces.items.indexOf(active)))
}
function manageSpaces(index=spaces.active){
 inspected=index
 const item=spaces.items[index]
 modal('spacesDialog','Рабочие пространства',`<div class="spaceGrid">
 <section><div class="k">Раскладки профиля</div><div class="spaceList">${spaceList()}</div></section>
 <section><div class="diagram">${spaceDiagram(item.tree)}</div>
 <small>Нажмите окно на схеме для замены инструмента или разделения.</small>
 <form onsubmit="event.preventDefault();saveSpace(false)">
 <div class="spaceLine gap"><input id="spaceName" aria-label="Название" value="${esc(item.name)}" required maxlength="32">
 <button id="moveLeft" type="button" aria-label="Переместить раскладку влево" onclick="moveSpace(-1)" ${index===0?'disabled':''}>${svg('left')}</button>
 <button id="moveRight" type="button" aria-label="Переместить раскладку вправо" onclick="moveSpace(1)" ${index===spaces.items.length-1?'disabled':''}>${svg('right')}</button></div>
 <p id="spaceError" role="alert"></p>
 <div class="bar"><button class="tiny" type="submit">Переименовать</button><button class="tiny" type="button" onclick="saveSpace(true)">Создать копию</button>
 ${spaces.items.length>1?iconBtn('x','Удалить раскладку','removeSpace()','danger push'):''}</div></form>
 <label class="tick12"><input type="checkbox" onchange="pinTab(${index},this.checked)" ${tabForScene().ids.includes(spaceKey(item))?'checked':''}>Вкладка сцены · ${esc(d.book[s.page].title)}</label>
 ${index===spaces.active?'<small>Текущая раскладка</small>':btn('Перейти в раскладку',`$('spacesDialog').close();switchSpace(${index})`,'primary tiny')}
 <hr><div class="k">Новая вкладка из шаблона или окна</div>
 <div class="spaceLine"><select id="spacePreset" aria-label="Основа пространства">
 <optgroup label="Три створки">${Object.entries(presets).map(([key,[title]])=>`<option value="${key}">${title}</option>`).join('')}</optgroup>
 <optgroup label="Одно окно">${views.map(([key,title])=>`<option value="${key}">${title}</option>`).join('')}</optgroup></select>
 ${btn('Создать пространство',"createSpace($('spacePreset').value)",'tiny primary')}</div></section></div>`)
}
function spaceDiagram(tree,path=''){
 if(!tree.axis)return `<button type="button" class="planLeaf" data-tip="${editors[tree.type].title}" onclick="editPlan(event,'${path}')">${svg(editors[tree.type].icon)}<small>${editors[tree.type].title}</small></button>`
 return `<div style="flex-direction:${tree.axis==='x'?'row':'column'}"><div style="flex:${tree.ratio}">${spaceDiagram(tree.a,path+'a')}</div><div style="flex:${1-tree.ratio}">${spaceDiagram(tree.b,path+'b')}</div></div>`
}
function editPlan(e,path){
 const item=spaces.items[inspected],at=p=>[...p].reduce((n,k)=>n[k],item.tree)
 const node=at(path)
 const replace=(p,next)=>{
  if(inspected===spaces.active)rememberLayout()
  if(p)at(p.slice(0,-1))[p.at(-1)]=next;else item.tree=next
  if(inspected===spaces.active){maximized=null;layout=item.tree}
  persistLayout();paint();manageSpaces(inspected)
 }
 const split=axis=>{
  if(path.length>=20)return toast('Достигнут предел вложенности')
  replace(path,{axis,ratio:.5,a:node,b:leaf('notes')})
 }
 dockPopup(e,[['Разделить справа',()=>split('x'),'split'],['Разделить снизу',()=>split('y'),'split'],
 ...(path?[['Объединить с соседним',()=>replace(path.slice(0,-1),at(path.slice(0,-1))[path.endsWith('a')?'b':'a']),'return']]:[]),
 ...views.map(([key,title])=>[title,()=>{if(node.type!==key)replace(path,leaf(key))},editors[key].icon])],'Область · '+editors[node.type].title)
}
function beginFloat(e){
 if(e.button||e.target.closest('button,input,select'))return
 const header=e.currentTarget,el=header.closest('dialog,.area'),r=el.getBoundingClientRect()
 header.setPointerCapture(e.pointerId)
 el.style.cssText+=`;margin:0;inset:${r.top}px auto auto ${r.left}px;width:${r.width}px;height:${r.height}px;`
 header.onpointermove=v=>{
  el.style.left=clamp(r.left+v.clientX-e.clientX,0,innerWidth-r.width)+'px'
  el.style.top=clamp(r.top+v.clientY-e.clientY,0,innerHeight-r.height)+'px'
 }
 header.onlostpointercapture=()=>{header.onpointermove=null}
}
function dockTemp(e){
 const areas=[...document.querySelectorAll('#main .area:not([data-path=p])')]
 const list=areas.flatMap((a,i)=>['x','y'].map(axis=>[(axis==='x'?'Справа от ':'Под ')+(i+1)+' · '+editors[a.dataset.view].title,()=>{
  const temp=peek
  peek=null
  if(!splitArea(a.dataset.path,axis,.5,false,temp.type)){peek=temp;paint();return}
  const node=nodeAt(a.dataset.path+'b')
  copyPaneState(temp.id,node.id)
  if(s.links[temp.id])s.links[node.id]=s.links[temp.id]
  if(s.receivers[temp.id])s.receivers[node.id]=s.receivers[temp.id]
  if(temp.channel)node.channel=temp.channel
  persistLayout();paint()
 },'split']))
 dockPopup(e,list,'Встроить в раскладку')
}
function floatArea(path){
 const n=nodeAt(path)
 if(path&&maximized===null)closeArea(path)
 peek={...structuredClone(n),id:'quick_'+n.type}
 copyPaneState(n.id,peek.id)
 if(s.links[n.id])s.links[peek.id]=s.links[n.id]
 paint()
}
function rememberLine(area){
 if(!area?.isConnected||bound(area)||area.dataset.view!=='book')return
 const body=area.querySelector('.areaBody'),top=body.getBoundingClientRect().top
 const line=[...area.querySelectorAll('[data-block]')].find(el=>el.getBoundingClientRect().bottom>top+8)
 if(line)s.resume={page:line.closest('[data-scene]').dataset.scene,id:line.dataset.block}
}
function jumpLine(ref){
 if(!ref)return story(s.page)
 const page=d.book[ref.page]
 if(!page)return
 openView('book',()=>{
  s.reading=page.id;chooseObject('scene',page.id,'',false)
 },area=>{
  const panel=area.querySelector('.areaBody')
  const block=ref.id?page.blocks.find(b=>b.id===ref.id):page.blocks[ref.block]
  const root=area.querySelector('[data-scene="'+page.id+'"]')||area
  const line=block&&root.querySelector('[data-block="'+block.id+'"]')
  panel.scrollTop=0
  if(line){
   line.scrollIntoView({block:'center'})
   line.animate([{background:'#ffe09a'},{background:'transparent'}],{duration:1550})
  }else{
   root.scrollIntoView({block:'start'})
   if(ref.id)toast('Абзац удалён. Открыта страница сценария.')
  }
 })
}
let pendingMove
function transformToken(code){
 const ref=s.active,z=resolveObject(ref)
 if(!z||ref.kind!=='token')return
 const area=[...document.querySelectorAll('.area[data-view=map]')].find(a=>mapId(a)===ref.source)
 if(!area)return
 const board=area.querySelector('canvas'),before={...z},r=board.getBoundingClientRect()
 if(code==='KeyH'){tokenEye(ref.source,'a_'+z.id);return}
 const cx=r.x+r.width*z.x,cy=r.y+r.height*z.y
 function preview(e){
  if(code==='KeyG')inPane(area,()=>position(z,(e.clientX-r.x)/r.width,(e.clientY-r.y)/r.height))
  if(code==='KeyS')z.size=clamp(Math.hypot(cx-e.clientX,cy-e.clientY)/(r.width/s.boards[ref.source].cols*.5),.4,3)
  if(code==='KeyR')z.angle=Math.round(Math.atan2(e.clientY-cy,e.clientX-cx)*180/Math.PI+90)
  drawGM()
 }
 function finish(cancel){
  if(!cancel&&code==='KeyG'){
   const b=s.boards[ref.source],h=rows(b,d.m[ref.source].pic)
   if(b.tokens.some(t=>t!==z&&Math.hypot((z.x-t.x)*b.cols,(z.y-t.y)*h)<.65)){
    cancel=true;toast('Клетка занята')
   }
  }
  if(cancel){delete z.size;delete z.angle;Object.assign(z,before)}
  window.removeEventListener('pointermove',preview,true)
  window.removeEventListener('pointerdown',accept,true)
  pendingMove=null;updateStageMap(ref.source)
 }
 function accept(e){e.preventDefault();e.stopImmediatePropagation();finish(e.button!==0)}
 pendingMove=finish
 window.addEventListener('pointermove',preview,true)
 window.addEventListener('pointerdown',accept,true)
 toast('ЛКМ или Enter — применить · Esc — отмена')
}
window.addEventListener('keydown',e=>{
 if(pendingMove){
  e.preventDefault();e.stopImmediatePropagation()
  if(e.key==='Escape'||e.key==='Enter')pendingMove(e.key==='Escape')
  return
 }
 if(!d||ed||drag||e.repeat||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]')||!contextPopup.hidden||e.target.closest('input,select,textarea,[contenteditable]'))return
 let run=null
 if(e.altKey){
  if(e.code==='KeyJ')run=e.shiftKey?()=>jumpLine(s.resume):goBookmark
  if(e.code==='KeyX')run=swapSlots
  if(e.code==='KeyT')run=()=>openView('outline')
  if(/^Digit[1-9]$/.test(e.code))run=()=>$('pad12').querySelectorAll('[data-pad]')[Number(e.code.at(-1))-1]?.click()
 }else if(['KeyG','KeyR','KeyS','KeyH'].includes(e.code)&&s.active.kind==='token')run=()=>transformToken(e.code)
 if(run){e.preventDefault();e.stopImmediatePropagation();run()}
},true)
window.addEventListener('blur',()=>pendingMove?.(true))
