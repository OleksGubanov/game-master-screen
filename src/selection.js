'use strict'
// Идентификаторы существ оставляем совместимыми с переходами между картами.
const selectionKey=r=>r.actor?r.v.id:'@'+r.v.id
const selectedRows=id=>markedMap===id?tokenRows(id).filter(r=>!r.owner&&markedTokens.has(selectionKey(r))):[]
const shapes16={box16:['Рамка · B','box14'],lasso16:['Лассо · L','lasso16'],brush16:['Круг · C','oval14']}
function selectionMode(e){
 const id=pane.dataset.uid
 dockPopup(e,Object.entries(shapes16).map(([key,[label,icon]])=>[label,()=>{mapTools[id]=key;paint()},icon]).concat([
  ['Радиус круга · '+(dock.radius16||36)+' px',()=>radiusDialog(id),'oval14'],
  ['Снять выделение · A',clearSelection,'x']
 ]),'Выделение · Shift добавить · Ctrl вычесть')
}
function radiusDialog(uid){
 modal('choice16','Радиус кисти',`<input type="range" min="8" max="140" value="${dock.radius16||36}" aria-label="Радиус" oninput="dock.radius16=+this.value;this.nextElementSibling.textContent=this.value+' px';storeDock()"><output>${dock.radius16||36} px</output>`,btn('Круг',`mapTools['${uid}']='brush16';$('choice16').close();paint()`))
}
function clearSelection(){markedTokens.clear();pinIndex=-1;selected=null;paint()}
function selectShape(e,area,tool){
 const id=mapId(area),canvas=area.querySelector('[data-local=board]'),box=canvas.getBoundingClientRect()
 const points=[[e.clientX,e.clientY]],radius=dock.radius16||36
 const film=document.createElement('canvas')
 film.className='trace16';film.width=innerWidth;film.height=innerHeight
 document.body.append(film)
 const ctx=film.getContext('2d'),start=points[0],trail=new Path2D()
 trail.moveTo(...start)
 const old=new Set(markedMap===id?markedTokens:[])
 const op=e.ctrlKey?'subtract':e.shiftKey?'add':'replace'
 const draw=()=>{
  ctx.clearRect(0,0,film.width,film.height)
  ctx.beginPath()
  const [x,y]=points.at(-1)
  ctx.strokeStyle=op==='subtract'?'#ffb498':'#84f9d0'
  ctx.fillStyle=op==='subtract'?'#eb634a36':'#3cd8b838';ctx.lineWidth=2
  if(tool==='box16')ctx.rect(...start,x-start[0],y-start[1])
  else if(tool==='brush16'){
   for(const p of points)ctx.lineTo(...p)
   ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=radius*2
   ctx.globalAlpha=.24;ctx.stroke();ctx.globalAlpha=1;ctx.lineWidth=2
   ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2)
  }else{for(const p of points)ctx.lineTo(...p);ctx.closePath()}
  ctx.fill();ctx.stroke()
 }
 const gesture=e.currentTarget
 gesture.setPointerCapture(e.pointerId)
 const add=v=>{points.push([v.clientX,v.clientY]);trail.lineTo(v.clientX,v.clientY);draw()}
 function finish(v){
  gesture.removeEventListener('pointermove',add)
  gesture.removeEventListener('pointerup',finish)
  gesture.removeEventListener('lostpointercapture',cancel)
  cancelResize=null
  film.remove()
  if(!v||!area.isConnected)return
  add(v)
  const [x0,y0]=start,[x1,y1]=points.at(-1)
  const click=Math.hypot(x0-x1,y0-y1)<5&&points.every(([x,y])=>Math.hypot(x-x0,y-y0)<5)
  ctx.lineWidth=radius*2
  const next=op==='replace'?new Set():old
  for(const r of tokenRows(id)){
   if(r.owner||(!r.actor&&s.boards[id].noPins))continue
   const x=box.left+r.x*box.width,y=box.top+r.y*box.height
   const rr=r.actor?box.width/s.boards[id].cols*.45*(r.v.size||1):15
   const hit=tool==='brush16'?ctx.isPointInStroke(trail,x,y)||Math.hypot(x-x0,y-y0)<=radius:
    click?Math.hypot(x-x0,y-y0)<=Math.max(rr,12):
    tool==='box16'?Math.hypot(x-clamp(x,Math.min(x0,x1),Math.max(x0,x1)),y-clamp(y,Math.min(y0,y1),Math.max(y0,y1)))<=rr:ctx.isPointInPath(x,y)
   if(!hit)continue
   const key=selectionKey(r)
   if(op==='subtract'||click&&op==='add'&&next.has(key))next.delete(key)
   else next.add(key)
  }
  markedMap=id;markedTokens=next;selected=null;paint()
 }
 const cancel=()=>finish(null)
 gesture.addEventListener('pointermove',add)
 gesture.addEventListener('pointerup',finish)
 gesture.addEventListener('lostpointercapture',cancel)
 cancelResize=cancel;draw()
}
function bulkTags(id){
 if(!canPrepare())return
 const rows=selectedRows(id)
 if(!rows.length)return
 modal('bulk16','Теги выделения · '+rows.length,`<p>${esc(rows.map(r=>r.name).join(', '))}</p>
 ${tagField('tags','Теги','')}<div class="bar gap">${['Добавить','Снять','Заменить'].map((label,i)=>btn(label,`$('bulk16').apply(${i})`,i?'tiny':'tiny primary')).join('')}</div>`)
 const el=$('bulk16');initTags(el)
 el.apply=mode=>{
  const names=tagsOf(el.querySelector('[name=tags]').value)
  if(!names.length)return toast('Выберите теги')
  for(const r of rows){
   const t=mapInfo(id).tokens[r.key]??={}
   const before=tagsOf(t.tags)
   t.tags=(mode===2?names:mode===1?before.filter(n=>!names.includes(n)):[...new Set([...before,...names])]).join(', ')
  }
  el.close();paint()
 }
}
function tagSets(){
 return s.director.tagSets??=[]
}
function newCategory(onSave){
 const categories=[...new Set(['Общее',...tagCatalog().map(t=>t.group),...s.director.categories])]
 modal('choice16','Новая категория',`<form><label>Внутри категории<select name="parent"><option value="">В корне</option>${categories.map(v=>`<option>${esc(v)}</option>`).join('')}</select></label>
 <label>Имя<input name="title16" required maxlength="40"></label><button class="primary">Создать</button><small role="alert"></small></form>`)
 const form=$('choice16').querySelector('form')
 form.onsubmit=e=>{
  e.preventDefault()
  const label=form.elements.title16.value.trim(),name=[form.elements.parent.value,label].filter(Boolean).join(' / ')
  if(!label||label.includes('/')||name.length>120||categories.includes(name))return form.querySelector('small').textContent='Укажите другое имя без /'
  s.director.categories.push(name);save();$('choice16').close();onSave(name)
 }
 form.elements.title16.focus()
}
function tagOptions(select){
 const list=[...new Set(['Общее',...tagCatalog().map(t=>t.group),...s.director.categories])].sort((a,b)=>a.localeCompare(b,'ru'))
 const old=select.value||'Общее'
 select.replaceChildren(...list.map(v=>new Option(v,v,false,v===old)))
}
function presets16(parent,selected,redraw){
 const el=parent.querySelector('.tagSets16')
 function render(){
  el.replaceChildren()
  for(const preset of tagSets()){
   const b=document.createElement('button')
   b.type='button';b.className='tiny';b.textContent=preset.name;b.dataset.tip=preset.tags+' · ПКМ удалить набор'
   b.onclick=()=>{selected.clear();tagsOf(preset.tags).forEach(t=>selected.add(t));redraw()}
   b.oncontextmenu=e=>ctx7(e,[['Удалить набор',()=>{s.director.tagSets=tagSets().filter(p=>p!==preset);save();render()},'x']])
   el.append(b)
  }
  const b=document.createElement('button')
  b.className='tiny';b.textContent='+ Набор'
  b.onclick=()=>{
   if(!selected.size||selected.has('*'))return toast('Сначала выберите несколько тегов')
   modal('choice16','Запомнить набор',`<form><input aria-label="Название набора" maxlength="45" required><button class="primary">Сохранить</button></form>`)
   const form=$('choice16').querySelector('form')
   form.onsubmit=e=>{
    e.preventDefault()
    const name=form.querySelector('input').value.trim()
    if(!name||tagSets().some(p=>p.name===name))return toast('Нужно уникальное имя')
    tagSets().push({name,tags:[...selected].join(', ')});save();$('choice16').close();render()
   }
  }
  el.append(b)
 }
 render()
}
window.addEventListener('keydown',e=>{
 if(!d||ed||e.ctrlKey||e.metaKey||e.altKey||e.repeat||drag||cancelResize||pendingMove||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]'))return
 const area=[hovering,pane].find(a=>a?.isConnected&&a.dataset.view==='map')
 if(!area)return
 const key={KeyB:'box16',KeyC:'brush16',KeyL:'lasso16',KeyW:({box16:'lasso16',lasso16:'brush16',brush16:'cursor'})[mapTools[area.dataset.uid]]||'box16'}[e.code]
 if(!key&&e.code!=='KeyA')return
 e.preventDefault();e.stopImmediatePropagation()
 if(key){mapTools[area.dataset.uid]=key;paint()}
 else clearSelection()
},true)
