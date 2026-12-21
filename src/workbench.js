'use strict'
// Избранные раскладки одинаковы для всех сцен приключения.
let inspected=0
function spaceKey(item){return item.key??=uid('space')}
function pinTab(i,yes){
 const key=spaceKey(spaces.items[i])
 s.workspaceTabs=s.workspaceTabs.filter(id=>id!==key)
 if(yes)s.workspaceTabs.push(key)
 persistLayout();spaceBar();save()
}
function headerScenes(){
 const p=d.book[s.page]
 fillPart($('workScene'),svg('book')+'<span>'+esc(p.title)+'</span>'+svg('down'))
 fillPart($('sceneTabs'),d.pages.filter(p=>sceneInfo(p.id).pinned&&s.page!==p.id).map(p=>`<button aria-pressed="${s.page===p.id}" onclick="focusScene('${p.id}')" data-tip="В работу · ${esc(p.title)}">${esc(p.title)}</button>`).join(''))
 $('sceneTabs').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function spaceList(){
 return spaces.items.map((v,i)=>btn(v.name,`manageSpaces(${i})`,i===inspected?'on':'')).join('')
}
function dropSpace(event,to){
 const text=event.dataTransfer.getData('text/x-space')
 if(!/^\d+$/.test(text)||!spaces.items[+text]||to===+text)return
 event.preventDefault()
 const current=spaces.items[spaces.active]
 spaces.items.splice(to,0,spaces.items.splice(+text,1)[0])
 spaces.active=spaces.items.indexOf(current)
 persistLayout();spaceBar()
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
 const removed=spaces.items.splice(inspected,1)[0]
 s.workspaceTabs=s.workspaceTabs.filter(id=>id!==spaceKey(removed))
 $('spacesDialog').close()
 switchSpace(Math.max(0,spaces.items.indexOf(active)))
}
function manageSpaces(index=spaces.active){
 inspected=index
 const item=spaces.items[index]
 modal('spacesDialog','Рабочие пространства',`<div class="spaceGrid">
 <section><div class="k">Раскладки профиля</div><div class="spaceList">${spaceList()}</div></section>
 <section><div class="diagram">${spaceDiagram(item.tree)}</div>
 ${btn('Состав пульта',`modulesDialog(${index})`,'tiny')} <small>Нажмите область для замены инструмента или разделения.</small>
 <div class="k">Новая раскладка по форме</div>${patternGallery()}
 <form onsubmit="event.preventDefault();saveSpace(false)">
 <div class="spaceLine gap"><input id="spaceName" aria-label="Название" value="${esc(item.name)}" required maxlength="32">
 <button id="moveLeft" type="button" aria-label="Переместить раскладку влево" onclick="moveSpace(-1)" ${index===0?'disabled':''}>${svg('left')}</button>
 <button id="moveRight" type="button" aria-label="Переместить раскладку вправо" onclick="moveSpace(1)" ${index===spaces.items.length-1?'disabled':''}>${svg('right')}</button></div>
 <p id="spaceError" role="alert"></p>
 <div class="bar"><button class="tiny" type="submit">Переименовать</button><button class="tiny" type="button" onclick="saveSpace(true)">Создать копию</button>
 ${spaces.items.length>1?iconBtn('x','Удалить раскладку','removeSpace()','danger push'):''}</div></form>
 <label class="tick12"><input type="checkbox" onchange="pinTab(${index},this.checked)" ${s.workspaceTabs.includes(spaceKey(item))?'checked':''}>Показывать на панели во всех сценах</label>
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
 groupPicker(e)
}
// Временный просмотр и откреплённые редакторы используют общую механику.
const floating=()=>spaces.items[spaces.active].floating??=[]
const isFloat=path=>path==='p'||path.startsWith('f_')
function arrangeFloats(main){
 const list=maximized===null?floating():[]
 for(const el of main.querySelectorAll('.float13')){
  if(!list.some(v=>v.id===el.dataset.uid)){el.observer?.disconnect();el.remove()}
 }
 for(const node of list){
  let el=main.querySelector('[data-path="f_'+node.id+'"]')
  if(!el){
   main.insertAdjacentHTML('beforeend',treeMarkup(node,'f_'+node.id))
   el=main.lastElementChild;el.classList.add('float13')
   el.style.width=node.box.w+'px';el.style.height=node.box.h+'px'
   el.style.left=node.box.x+'px';el.style.top=node.box.y+'px'
   el.observer=new ResizeObserver(()=>{
    if(!el.isConnected){el.observer.disconnect();return}
    const r=el.getBoundingClientRect()
    node.box.w=r.width;node.box.h=r.height
    constrainFloat(el,node);persistLayout()
   })
   el.observer.observe(el)
  }
  constrainFloat(el,node)
 }
}
function constrainFloat(el,node){
 const rect=$('main').getBoundingClientRect()
 const r=el.getBoundingClientRect()
 node.box.x=clamp(r.x,3,Math.max(3,innerWidth-r.width-3))
 node.box.y=clamp(r.y,rect.top+2,Math.max(rect.top+2,rect.bottom-r.height-2))
 el.style.left=node.box.x+'px';el.style.top=node.box.y+'px'
}
function forgetFloat(path){
 if(path==='p')peek=null
 else spaces.items[spaces.active].floating=floating().filter(v=>'f_'+v.id!==path)
}
function closeFloat(path){
 if(path==='p')return closePeek()
 rememberLayout();forgetFloat(path);persistLayout();paint()
}
function floatArea(path,point){
 if(isFloat(path)||nodeAt(path).fixed16)return
 const n=nodeAt(path),box=document.querySelector('[data-path="'+path+'"]').getBoundingClientRect()
 const temp=structuredClone(n)
 const w=clamp(box.width,290,innerWidth*.6),h=clamp(box.height,200,$('main').clientHeight*.86)
 temp.box={w,h,x:point?point.x-w*.4:box.left+28,y:point?point.y-14:box.top+25}
 rememberLayout()
 if(path){
  const parent=path.slice(0,-1),other=nodeAt(parent)[path.endsWith('a')?'b':'a']
  if(!parent)layout=other
  else nodeAt(parent.slice(0,-1))[parent.at(-1)]=other
 }else{
  // Для последнего редактора оставляем исходный вид на столе.
  temp.id=uid('pane');copyPaneState(n.id,temp.id)
 }
 maximized=null;floating().push(temp)
 persistLayout();paint()
}
function pinFloating(source,dest,edge){
 const axis=['left','right'].includes(edge)?'x':'y'
 const from=nodeAt(source),to=nodeAt(dest)
 const item=structuredClone(from)
 delete item.box
 if(source==='p')item.id=uid('pane')
 const first=edge==='left'||edge==='top'
 const node={axis,ratio:.5,a:first?item:to,b:first?to:item}
 const next=structuredClone(layout)
 if(dest)[...dest.slice(0,-1)].reduce((n,k)=>n[k],next)[dest.at(-1)]=node
 if(dest.length>=32||minSize(dest?next:node,axis)>$('main')[axis==='x'?'clientWidth':'clientHeight']-12){
  return toast('Недостаточно места у этой границы')
 }
 rememberLayout()
 if(source==='p')copyPaneState(from.id,item.id)
 forgetFloat(source)
 if(dest)nodeAt(dest.slice(0,-1))[dest.at(-1)]=node
 else layout=node
 maximized=null;persistLayout();paint()
}
function dockTemp(e,path='p'){
 const areas=[...document.querySelectorAll('#main .area:not([data-path=p]):not(.float13)')]
 const list=areas.flatMap((a,i)=>['right','bottom','left','top'].map(edge=>[
  ({right:'Справа от ',bottom:'Под ',left:'Слева от ',top:'Над '})[edge]+(i+1)+' · '+editors[a.dataset.view].title,
  ()=>pinFloating(path,a.dataset.path,edge),'split']))
 dockPopup(e,list,'Встроить в раскладку')
}
function dockHint(ev,guide,ignore){
 const node=document.elementsFromPoint(ev.clientX,ev.clientY).find(el=>el.matches('.area:not(.float13):not([data-path=p])'))
 guide.hidden=true
 if(!node||node===ignore||maximized!==null)return
 const r=node.getBoundingClientRect(),x=ev.clientX-r.x,y=ev.clientY-r.y
 const gaps=[x,r.width-x,y,r.height-y]
 const gap=Math.min(...gaps)
 if(gap>Math.min(54,Math.min(r.width,r.height)*.22))return
 const edge=['left','right','top','bottom'][gaps.indexOf(gap)]
 const h=edge==='left'||edge==='right'
 guide.style.cssText=`left:${r.x+(edge==='right'?r.width/2:0)}px;top:${r.y+(edge==='bottom'?r.height/2:0)}px;width:${h?r.width/2:r.width}px;height:${h?r.height:r.height/2}px`
 guide.textContent='Закрепить '+({right:'справа',left:'слева',top:'сверху',bottom:'снизу'})[edge]
 guide.hidden=false
 return {path:node.dataset.path,edge}
}
function beginFloat(e){
 if(e.button||e.target.closest('button,input,select,textarea,a'))return
 const header=e.currentTarget,el=header.closest('dialog,.area'),r=el.getBoundingClientRect()
 const path=el.dataset.path
 const hint=document.createElement('div')
 hint.className='dockHint13';hint.hidden=true
 document.body.append(hint)
 let target,moved=false
 header.setPointerCapture(e.pointerId)
 const style=el.style.cssText
 header.onpointermove=v=>{
  if(!moved&&Math.hypot(v.clientX-e.clientX,v.clientY-e.clientY)<5)return
  moved=true
  const desk=$('main').getBoundingClientRect()
  const x=clamp(r.left+v.clientX-e.clientX,0,innerWidth-r.width)
  const y=path?clamp(r.top+v.clientY-e.clientY,desk.top,desk.bottom-r.height):clamp(r.top+v.clientY-e.clientY,0,innerHeight-r.height)
  el.style.cssText=`position:fixed;margin:0;inset:${y}px auto auto ${x}px;width:${r.width}px;height:${r.height}px;`
  if(path)target=dockHint(v,hint,el)
 }
 function finish(ok){
  header.onpointermove=header.onpointerup=header.onlostpointercapture=cancelResize=null
  hint.remove()
  if(!ok){el.style.cssText=style;return}
  if(!moved)return
  if(target)return pinFloating(path,target.path,target.edge)
  if(path&&path!=='p'){constrainFloat(el,nodeAt(path));persistLayout()}
 }
 header.onpointerup=()=>finish(true)
 header.onlostpointercapture=cancelResize=()=>finish(false)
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
  if(/^Digit[1-9]$/.test(e.code)){
   const button=$(e.shiftKey?'soundPads':'pad12').querySelector('[data-key="'+e.code.at(-1)+'"]')
   if(button)run=()=>button.click()
  }
 }else if(['KeyG','KeyR','KeyS','KeyH'].includes(e.code)&&s.active.kind==='token')run=()=>transformToken(e.code)
 if(run){e.preventDefault();e.stopImmediatePropagation();run()}
},true)
window.addEventListener('blur',()=>pendingMove?.(true))
