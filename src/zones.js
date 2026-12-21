'use strict'
// Узлы деления общие. Допустимые листья и их отрисовка принадлежат своей поверхности.
const zonePair=(axis,a,b,ratio=.5)=>({axis,a,b,ratio})
const zoneLeaves=n=>!n?[]:n.axis?[...zoneLeaves(n.a),...zoneLeaves(n.b)]:[n]
function zoneRow(types,weights=types.map(()=>1)){
 if(types.length===1)return {type:types[0]}
 return zonePair('x',{type:types[0]},zoneRow(types.slice(1),weights.slice(1)),weights[0]/weights.reduce((a,b)=>a+b))
}
function zoneReplace(root,key,value){
 if(!root||root===key)return value
 if(root.axis){
  root.a=zoneReplace(root.a,key,value);root.b=zoneReplace(root.b,key,value)
  return root.a&&root.b?root:root.a||root.b
 }
 return root
}
function zoneTree(n,leafUI,saveChange){
 if(!n.axis)return leafUI(n)
 const el=document.createElement('div'),divider=document.createElement('span')
 const horizontal=n.axis==='x',size=horizontal?'width':'height',pos=horizontal?'clientX':'clientY'
 el.className='zoneBranch16 '+n.axis
 divider.className='split16'
 divider.tabIndex=0
 divider.role='separator'
 divider.title='Потяните для изменения размера · двойной щелчок выравнивает'
 divider.setAttribute('aria-orientation',horizontal?'vertical':'horizontal')
 el.append(zoneTree(n.a,leafUI,saveChange),divider,zoneTree(n.b,leafUI,saveChange))
 function resize(v){
  n.ratio=clamp(v,.05,.95)
  divider.setAttribute('aria-valuenow',Math.round(n.ratio*100))
  el.firstElementChild.style.flex=`${100*n.ratio} 1 0px`
  el.lastElementChild.style.flex=`${100*(1-n.ratio)} 1 0px`
 }
 resize(n.ratio)
 divider.ondblclick=()=>{resize(.5);saveChange()}
 divider.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  resize(n.ratio+(['ArrowLeft','ArrowUp'].includes(e.key)?-.04:.04));saveChange()
 }
 divider.onpointerdown=e=>{
  if(e.button)return
  e.preventDefault();e.stopPropagation()
  const len=el.getBoundingClientRect()[size]-divider.getBoundingClientRect()[size]
  const initial=el.firstElementChild.getBoundingClientRect()[size]
  divider.setPointerCapture(e.pointerId)
  divider.onpointermove=v=>resize((initial+v[pos]-e[pos])/len)
  divider.onlostpointercapture=()=>{divider.onpointermove=null;saveChange()}
 }
 return el
}
const controls16={
 picture:['Показ','layers','.imageControls',244],
 moment:['Закладка','book','.sceneControls',81],
 stage:['Экран','tv','#stage16',62],
 actions:['Действия','bolt','.ribbon12',128],
 levels:['Микшер','controls','#levels12',158],
 pads:['Звуки','wave','#soundPads',155],
 sound:['Музыка','music','#soundControls',91],
 roll:['Бросок','die','#roll15',147],
 groups:['Группы','tags15','#groups16',92]
}
const validControl=key=>typeof key==='string'&&Object.hasOwn(controls16,key)
function standardDeck(grid){
 const top=grid?{type:'pads'}:zonePair('x',{type:'actions'},{type:'pads'},.6)
 const bottom=grid?zoneRow(['picture','actions','moment','stage','levels','sound'],[35,20,13,8,23,10]):
  zoneRow(['picture','stage','moment','levels','sound'],[34,10,18,26,12])
 return {tree:zonePair('y',top,bottom,.25),floats:[],standard:true,grid}
}
function migrateDesk(item){
 // Редакторы прежнего пульта возвращаются в основное пространство с прежними id.
 const order=listOf(item.order)
 for(const [i,p] of listOf(item.panels).entries()){
  if(order.includes('q'+i)&&p&&!p.axis&&Object.hasOwn(editors,p.type))
   item.floating.push({...p,box:{x:48+i*26,y:66+i*26,w:360,h:310}})
 }
 const types=[...new Set(order.filter(validControl))]
 if(types.length&&!item.deck16){
  if(types.includes('moment')&&!types.includes('stage'))types.splice(types.indexOf('moment')+1,0,'stage')
  item.deck16={tree:zoneRow(types),floats:[]}
 }
 delete item.order;delete item.panels;delete item.widths
 const seen=new Set()
 function valid(n,depth=0){
  if(!n||depth>12)return false
  if(n.axis)return ['x','y'].includes(n.axis)&&Number.isFinite(n.ratio)&&valid(n.a,depth+1)&&valid(n.b,depth+1)
  if(!validControl(n.type)||seen.has(n.type))return false
  seen.add(n.type);return true
 }
 const deck=item.deck16
 if(deck&&(!valid(deck.tree)||!Array.isArray(deck.floats)||!deck.floats.every(n=>!n?.axis&&valid(n)&&Number.isFinite(n.x)&&Number.isFinite(n.y))))delete item.deck16
}
const deckGrid=()=>!!dock.padGrid&&innerWidth>=950
const deckOf=(space=spaces.items[spaces.active])=>space.deck16&&(!space.deck16.standard||space.deck16.grid===deckGrid())?space.deck16:standardDeck(deckGrid())
const deckNodes=deck=>[...zoneLeaves(deck.tree),...deck.floats]
const panelCells=new Map()
function saveDeck(deck,space=spaces.items[spaces.active]){
 if(deck){
  delete deck.standard
  space.deck16=deck
 }
 else delete space.deck16
 persistLayout();layoutDesk()
}
function resetDesk(){
 const space=spaces.items[spaces.active],deck=space.deck16
 if(!deck)return
 if(deck.standard)return saveDeck(null,space)
 function reset(n){if(n.axis){n.ratio=.5;reset(n.a);reset(n.b)}}
 reset(deck.tree);saveDeck(deck)
}
function panelPicker(e,key){
 const deck=deckOf(),nodes=deckNodes(deck),from=nodes.find(n=>n.type===key)
 const choices=Object.entries(controls16).map(([type,[name,icon]])=>[name,()=>{
  const other=nodes.find(n=>n.type===type)
  if(other?.fixed||from.fixed)return toast('Снимите закрепление')
  if(other)other.type=key
  from.type=type;saveDeck(deck)
 },type===key?'check':icon])
 const free=Object.keys(controls16).filter(k=>!nodes.some(n=>n.type===k))
 const split=axis=>()=>{
  const list=free.map(type=>[controls16[type][0],()=>{
   deck.tree=zoneReplace(deck.tree,from,zonePair(axis,from,{type}))
   saveDeck(deck)
  },controls16[type][1]])
  if(list.length)ctx7(e,list)
  else toast('Все панели уже используются')
 }
 const floating=deck.floats.includes(from)
 if(!from.fixed){
  if(!floating)choices.push(['Разделить по ширине',split('x'),'split'],['Разделить по высоте',split('y'),'split'])
  else choices.push(['Вернуть на пульт',()=>dockControl(deck,from),'return'])
  if(floating||zoneLeaves(deck.tree).length>1)choices.push(['Убрать панель',()=>{
   deck.tree=zoneReplace(deck.tree,from,null);deck.floats=deck.floats.filter(n=>n!==from);saveDeck(deck)
  },'x'])
 }
 choices.push([from.fixed?'Снять закрепление':'Закрепить положение',()=>{from.fixed=!from.fixed;saveDeck(deck)},'lock'],['Состав пульта',()=>modulesDialog(),'gear'])
 dockPopup(e,choices,'Панель управления · '+controls16[key][0])
}
function dockControl(deck,source,target=deck.tree,axis='x',first=false){
 deck.floats=deck.floats.filter(n=>n!==source)
 delete source.x;delete source.y
 deck.tree=zoneReplace(deck.tree,target,zonePair(axis,first?source:target,first?target:source,target===deck.tree&&!first ? .77 : .5))
 saveDeck(deck)
}
function dragControl(e,key){
 if(e.button||cancelResize)return
 const deck=deckOf(),source=deckNodes(deck).find(n=>n.type===key),handle=e.currentTarget
 if(source.fixed)return toast('Снимите закрепление через меню панели')
 e.preventDefault();handle.setPointerCapture(e.pointerId)
 const hint=document.createElement('div')
 hint.className='hintPanel16';hint.hidden=true;document.body.append(hint)
 let point,target,axis,first
 handle.onpointermove=v=>{
  if(Math.hypot(v.clientX-e.clientX,v.clientY-e.clientY)<7)return
  point={x:v.clientX,y:v.clientY}
  const hit=document.elementsFromPoint(point.x,point.y).map(el=>el.closest('.unit16')).find(el=>el&&el.dataset.module!==key&&!el.classList.contains('lift16'))
  target=zoneLeaves(deck.tree).find(n=>n.type===hit?.dataset.module)
  hint.hidden=false
  if(target){
   const r=hit.getBoundingClientRect(),x=(point.x-r.x)/r.width,y=(point.y-r.y)/r.height
   axis=Math.abs(y-.5)>.3?'y':Math.abs(x-.5)>.28||deck.floats.includes(source)?'x':''
   first=(axis==='x'?x:y)<.5
   const w=axis==='x'?r.width/2:r.width,h=axis==='y'?r.height/2:r.height
   hint.style.cssText=`left:${r.left+(first?0:r.width-w)}px;top:${r.top+(first?0:r.height-h)}px;width:${w}px;height:${h}px`
   hint.textContent=target.fixed?'Закреплено':axis?'Встроить':'Обменять'
  }else{
   hint.style.cssText=`top:${point.y+6}px;left:${clamp(point.x-68,0,innerWidth-154)}px`
   hint.textContent='Переместить · '+controls16[key][0]
  }
 }
 function finish(ok){
  handle.onpointerup=handle.onlostpointercapture=handle.onpointermove=cancelResize=null
  hint.remove()
  if(!ok||!point||target?.fixed)return
  if(target&&!axis){source.type=target.type;target.type=key;return saveDeck(deck)}
  if(!deck.floats.includes(source)){
   if(deck.tree===source)return toast('Оставьте одну панель на пульте')
   deck.tree=zoneReplace(deck.tree,source,null)
  }
  if(target)return dockControl(deck,source,target,axis,first)
  if(!deck.floats.includes(source))deck.floats.push(source)
  Object.assign(source,{x:point.x-50,y:point.y-10})
  saveDeck(deck)
 }
 handle.onpointerup=()=>finish(true)
 handle.onlostpointercapture=cancelResize=()=>finish(false)
}
function initDesk(){
 const bar=$('playBar')
 bar.insertAdjacentHTML('beforeend',`<div id="roll15">${rollPanel()}</div>
 <div id="groups16">${btn('Видимость','filterMenu(event,padTarget())','tiny')}${iconBtn('folder','Файлы проекта',"openView('library')")}</div>
 <div id="shelf16"></div>${iconBtn('gear','Настройки пульта',"appSettings('desk')",'deskPrefs')}<div id="pool16" hidden></div>`)
 $('stage16').lastElementChild.innerHTML=svg('split')
 for(const [type,[label,icon,sel,min]] of Object.entries(controls16)){
  const node=bar.querySelector(sel),cell=document.createElement('div')
  cell.className='unit16';cell.dataset.module=type
  cell.style.setProperty('--panel-min',min+'px')
  cell.innerHTML=`<div class="cap16">${iconBtn(icon,'Тип панели · '+label,`panelPicker(event,'${type}')`)}
   <span onpointerdown="dragControl(event,'${type}')">${label}</span></div>`
  cell.firstElementChild.oncontextmenu=e=>{e.preventDefault();panelPicker(e,type)}
  if(type==='levels')cell.firstElementChild.insertAdjacentHTML('beforeend','<div class="mixTools"></div>')
  cell.append(node);panelCells.set(type,cell);$('pool16').append(cell)
 }
 bar.addEventListener('contextmenu',e=>{
  if(e.target===bar||e.target.closest('.split16,#height12')){e.preventDefault();modulesDialog()}
 })
 watchCommands($('roll15').querySelector('.rollBar15'))
 new ResizeObserver(layoutDesk).observe(bar)
}
window.addEventListener('DOMContentLoaded',initDesk)
function layoutDesk(){
 const root=$('shelf16')
 if(!root||!spaces||!$('playBar').clientWidth)return
 const space=spaces.items[spaces.active],deck=deckOf(space),bar=$('playBar'),grid=deckGrid()&&deck.standard
 bar.classList.toggle('tiles14',grid)
 bar.dataset.labels=dock.padLabels||'both'
 const key=JSON.stringify([space.key,spaces.active,deck,grid])
 function place(cell,n){
  cell.style.left=clamp(n.x,0,innerWidth-cell.offsetWidth)+'px'
  cell.style.top=clamp(n.y,0,innerHeight-cell.offsetHeight)+'px'
 }
 if(root.layout16===key){
  for(const n of deck.floats)place(panelCells.get(n.type),n)
  return
 }
 root.layout16=key
 for(const cell of panelCells.values())$('pool16').append(cell)
 const leafUI=n=>{
  const cell=panelCells.get(n.type)
  cell.className='unit16'+(n.fixed?' fixed16':'')
  for(const k of ['width','height','left','top','flex'])cell.style[k]=''
  return cell
 }
 const branch=zoneTree(deck.tree,leafUI,()=>{space.deck16=deck;persistLayout()})
 root.replaceChildren(branch)
 if(deck.tree.axis==='y'&&zoneLeaves(deck.tree.a).every(n=>['actions','pads'].includes(n.type)))branch.classList.add('standard16')
 let i=0
 for(const el of root.querySelectorAll('.x>.split16'))el.id='grip14_'+(++i)
 const first=panelCells.get('picture').nextElementSibling
 const grip=$('grip14_1')
 if(first?.classList.contains('split16')&&grip&&first!==grip){grip.id=first.id;first.id='grip14_1'}
 for(const n of deck.floats){
  const cell=leafUI(n)
  cell.classList.add('lift16')
  bar.append(cell);place(cell,n)
 }
}
function deskPreset(i){
 if(i===0)return {tree:zonePair('y',zonePair('x',{type:'actions'},{type:'pads'},.6),
  zoneRow(['picture','stage','roll','levels'],[34,10,26,30]),.26),floats:[]}
 const types=i===1?['picture','stage','levels','pads','sound']:null
 if(!types)return null
 return {tree:zoneRow(types,types.map(type=>controls16[type][3])),floats:[]}
}
function modulesDialog(index=spaces.active){
 const space=spaces.items[index],deck=deckOf(space),nodes=deckNodes(deck)
 const change=fn=>{fn();saveDeck(deck,space);modulesDialog(index)}

 modal('modules15','Пульт · '+space.name,`<p class="sub">Угол панели меняет тип. Потяните название для перемещения, край соседней панели для встраивания.</p>
 <div class="order15"></div><div class="bar gap addPanels16"></div>
 <hr><div class="bar gap">${['Для боя','Для показа','Стандартный пульт'].map((title,i)=>btn(title,`$('modules15').preset(${i})`,'tiny')).join('')}</div>`)
 const modalEl=$('modules15')
 modalEl.preset=i=>{saveDeck(deskPreset(i),space);modulesDialog(index)}
 for(const [i,n] of nodes.entries()){
  const row=document.createElement('div'),[title,icon]=controls16[n.type]
  row.className='flow'
  row.innerHTML=`<span>${svg(icon)} ${title} ${deck.floats.includes(n)?'· отдельно':''}</span><div class="bar"></div>`
  const cmd=(icon,label,fn)=>{
   const el=document.createElement('button')
   el.className='tiny';el.setAttribute('aria-label',label+' · '+title);el.innerHTML=svg(icon)
   el.onclick=()=>change(fn);row.lastElementChild.append(el)
  }
  for(const [dir,k,label] of [[-1,'left','Левее'],[1,'right','Правее']]){
   const other=nodes[i+dir]
   if(other&&!n.fixed&&!other.fixed)cmd(k,label,()=>{[n.type,other.type]=[other.type,n.type]})
  }
  if(n!==deck.tree&&!n.fixed)cmd('x','Убрать',()=>{deck.tree=zoneReplace(deck.tree,n,null);deck.floats=deck.floats.filter(v=>v!==n)})
  modalEl.querySelector('.order15').append(row)
 }
 for(const [type,[title]] of Object.entries(controls16))if(!nodes.some(n=>n.type===type)){
  const b=document.createElement('button');b.className='tiny';b.textContent='+ '+title
  b.onclick=()=>change(()=>{deck.tree=zonePair('x',deck.tree,{type},.78)})
  modalEl.querySelector('.addPanels16').append(b)
 }
}
