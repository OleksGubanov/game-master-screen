'use strict'
// Measure the contents of each toolbar independently. The original command owns
// its shortcut and click handler, including when it moves behind "Ещё".
function fitCommands(row){
 if(!row.isConnected||!row.clientWidth||!row.clientHeight)return
 const map=row.classList.contains('mapActions'), pads=row.closest('#pad12')
 const active=row.contains(document.activeElement)?document.activeElement:null
 const commands=[...row.querySelectorAll(':scope > button:not(.more17)')]
 if(!commands.length)return
 let more=row.querySelector('.more17')
 if(!more){
  more=document.createElement('button')
  more.type='button';more.className='tiny more17'
  more.setAttribute('aria-haspopup','menu')
  more.onclick=e=>{
   const buttons=[...row.querySelectorAll('.parked17')]
   const label=b=>b.getAttribute('aria-label')||b.dataset.tip||b.textContent.trim()
   dockPopup(e,buttons.map(b=>[label(b),()=>b.click()]),map?'Инструменты карты':'Ещё команды')
   const links=contextPopup.querySelectorAll('button')
   for(const [i,b] of buttons.entries()){
    if(b.oncontextmenu)links[i].oncontextmenu=v=>{
     v.preventDefault();contextPopup.hidden=true
     b.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:v.clientX,clientY:v.clientY}))
    }
   }
  }
  row.append(more)
 }
 if(pads)pads.classList.remove('compactTarget')
 more.hidden=true
 for(const b of commands)b.classList.remove('parked17')
 const candidates=map?commands.sort((a,b)=>(a.dataset.rank??100)-(b.dataset.rank??100)):commands.reverse()
 const over=()=>row.scrollWidth>row.clientWidth+1||!map&&row.scrollHeight>row.clientHeight+1
 if(pads&&over())pads.classList.add('compactTarget')
 let count=0
 for(const b of candidates){
  if(!over())break
  if(!b.offsetWidth)continue
  b.classList.add('parked17')
  more.hidden=false
  const description='Ещё · '+(++count)
  more.textContent=row.closest('#roll15')?'Ещё':description
  more.setAttribute('aria-label',description)
 }
 if(active){
  const next=active.classList.contains('parked17')?more:active.hidden?commands.find(b=>b.offsetWidth):active
  if(next&&document.activeElement!==next)next.focus({preventScroll:true})
 }
}
const rowSizing=new ResizeObserver(entries=>{
 for(const {target} of entries)fitCommands(target)
})
function watchCommands(row){
 if(!row)return
 if(!row.watching){
  row.watching=true
  rowSizing.observe(row)
  // Text, selection and command labels may change without resizing the parent.
  const changes=new MutationObserver(records=>{
   if(records.some(r=>r.target!==row.querySelector('.more17')&&
      !(r.target===row&&r.addedNodes[0]?.classList?.contains('more17'))))fitCommands(row)
  })
  changes.observe(row,{childList:true,characterData:true,subtree:true})
  fitCommands(row)
 }
}

// Keep the current edit, focus and validation in the original form during resize.
function prepareFields(dialog,kind,fresh){
 dialog.dataset.editor=kind
 const form=dialog.querySelector('.quickform')
 const name=form.querySelector('input[type=text]')
 if(name&&['pin','page','card','map','person','ability','group'].includes(kind)){
  name.required=true
  name.oninput=()=>name.setCustomValidity('')
  name.oninvalid=()=>name.setAttribute('aria-invalid','true')
  if(fresh&&kind==='pin')name.select()
 }
 if(kind==='block'){
  const [text,type,,collection]=form.querySelectorAll('textarea,select,input[type=text]')
  text.required=true
  const sync=()=>{
   collection.required=type.value==='button'
   collection.closest('label').hidden=type.value!=='button'
   form.lastElementChild.hidden=type.value!=='button'
  }
  type.addEventListener('change',sync)
  sync()
 }
 form.oninput=e=>{
  e.target.removeAttribute('aria-invalid')
  $('minorErr').textContent=''
 }
 form.onkeydown=e=>{
  if(e.isComposing||e.key!=='Enter'||e.target.tagName!=='INPUT'||e.target.type==='checkbox')return
  e.preventDefault()
  if(!e.repeat)$('save7').click()
 }
}
function checkFields(dialog){
 const form=dialog.querySelector('.quickform')
 for(const field of form.querySelectorAll('input,textarea,select')){
  if(field.closest('[hidden]')||!field.willValidate)continue
  if(field.required&&field.type==='text')field.setCustomValidity(field.value.trim()?'':'Введите название')
  if(field.checkValidity())continue
  field.setAttribute('aria-invalid','true')
  field.focus()
  field.reportValidity()
  return false
 }
 return true
}

// A tab made under a favourites filter must remain reachable after leaving it.
function addWorkspace(item){
 const i=spaces.items.push(item)-1
 if(s.workspaceTabs.length)pinTab(i,true)
 return i
}
function frameAction(){
 return stage.live?.kind==='video'?(stage.paused?'Продолжить видео':'Пауза видео'):
  stage.paused?'Продолжить передачу карты':'Заморозить карту'
}
function syncOutputActions(){
 for(const [key,index,direction] of [['previousFrame',previousPosition(),'Назад'],['nextFrame',stage.position+1,'Вперёд']]){
  const ref=stage.history[index]
  const name=ref&&validAsset(d,ref)?publicTitle(ref.kind,ref.id):''
  const label=direction+' · эфир'+(name?' · '+name:'')
  $(key).dataset.tip=label;$(key).setAttribute('aria-label',label)
 }
 $('pinSlot').dataset.tip='Вернуть в эфир · '+d.m[s.pinned].name
 $('sendMap').dataset.tip='Показать игрокам всю карту · '+d.m[s.map].name
 $('pauseFrame').setAttribute('aria-label',frameAction())
 $('pauseFrame').dataset.tip=frameAction()+' · у игроков'
}
