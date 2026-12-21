'use strict'
// Геометрия правильных тел и пятиугольного трапецоэдра. Все координаты локальны.
// Отрисовка через Canvas 2D работает также в Electron без аппаратного WebGL.
const dice15=(()=>{
 const cache=new Map(),tau=Math.PI*2
 const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),mul=(a,n)=>a.map(x=>x*n)
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),unit=v=>mul(v,1/(Math.hypot(...v)||1))
 const cross=([x,y,z],[i,j,k])=>[y*k-z*j,z*i-x*k,x*j-y*i]
 function solid(n){
  if(cache.has(n))return cache.get(n)
  const p=[],phi=(1+Math.sqrt(5))/2,sign=[-1,1]
  function cycle(a,b,c){p.push([a,b,c],[b,c,a],[c,a,b])}
  if(n===10){
   p.push([0,0,1],[0,0,-1])
   const h=(1-Math.cos(tau/10))/(1+Math.cos(tau/10))
   for(let i=0;i<10;i++)p.push([Math.cos(i*tau/10),Math.sin(i*tau/10),h*(i%2?1:-1)])
  }else for(const x of sign){
   if(n===8)cycle(0,0,x)
   for(const y of sign){
    if(n===12)cycle(0,x/phi,y*phi)
    if(n===20)cycle(0,x,y*phi)
    if(n===4)p.push([x,y,x*y])
    if(n===6||n===12)for(const z of sign)p.push([x,y,z])
   }
  }
  const vertices=p.map(v=>mul(v,1/Math.max(...p.map(a=>Math.hypot(...a)))))
  const faces=[]
  // Опорные плоскости выпуклой оболочки, одна запись на всю грань.
  for(let i=0;i<p.length;i++)for(let j=0;j<i;j++)for(let k=0;k<j;k++){
   const a=vertices[i],b=vertices[j],c=vertices[k]
   let normal=unit(cross(sub(b,a),sub(c,a)))
   if(dot(normal,a)<0)normal=mul(normal,-1)
   if(dot(normal,a)<1e-5||vertices.some(v=>dot(normal,sub(v,a))>1e-5))continue
   if(faces.some(f=>dot(f.normal,normal)>.99999))continue
   const polygon=vertices.filter(v=>Math.abs(dot(normal,sub(v,a)))<1e-5)
   const center=[0,1,2].map(m=>polygon.reduce((sum,v)=>sum+v[m],0)/polygon.length)
   const up=unit(sub(a,center)),right=cross(up,normal)
   const angle=v=>Math.atan2(dot(sub(v,center),up),dot(sub(v,center),right))
   polygon.sort((l,r)=>angle(l)-angle(r))
   faces.push({normal,up,right,center,polygon})
  }
  cache.set(n,faces)
  return faces
 }
 function render(c,die,x,y,size,turn,spin){
  const faces=solid(die.n),target=faces[die.face]
  const ca=Math.cos(turn),sa=Math.sin(turn),cb=Math.cos(turn*.71),sb=Math.sin(turn*.71)
  const u=Math.cos(spin),v=Math.sin(spin)
  function rotate(p){
   const a=dot(target.right,p),b=dot(target.up,p),d=dot(target.normal,p)
   const x=a*ca-d*sa,z=a*sa+d*ca,y=b*cb-z*sb
   return [u*x-v*y,v*x+u*y,b*sb+z*cb]
  }
  function project(p){
   const [x,y,z]=rotate(p),k=size*5/(5-z)
   return [x*k,-y*k]
  }
  c.save();c.translate(x,y);c.lineJoin='round'
  for(let i=0;i<faces.length;i++){
   const f=faces[i],normal=rotate(f.normal)
   if(normal[2]<=dot(f.normal,f.center)/5)continue
   const pts=f.polygon.map(project)
   c.beginPath()
   for(const a of pts)c.lineTo(...a)
   c.closePath()
   const l=26+dot(normal,[-.42,.6,.65])*21
   const g=c.createLinearGradient(-size,-size,size,size)
   g.addColorStop(0,`hsl(${die.hue} 62% ${l+12}%)`)
   g.addColorStop(1,`hsl(${die.hue} 70% ${l-12}%)`)
   c.fillStyle=g;c.fill();c.strokeStyle='#182129';c.lineWidth=Math.max(1,size*.046);c.stroke()
   c.strokeStyle='#ffe6a7';c.lineWidth=Math.max(.6,size*.014);c.stroke()
   const origin=project(f.center),offset=axis=>sub(project(f.center.map((q,j)=>q+.2*axis[j])),origin)
   const [a,b]=offset(f.right),[d,e]=offset(f.up)
   const value=die.tens?String(i*10).padStart(2,'0'):die.ones?i:i+1
   c.save();c.translate(...origin);c.transform(a,b,-d,-e,0,0)
   c.font=`bold ${die.n===20?2.05:die.n===10?2.15:die.n===12?2.7:3.15}px Georgia`
   c.fillStyle='#fff1c4';c.strokeStyle='#18232b';c.textAlign='center';c.textBaseline='middle'
   c.lineWidth=.14;c.strokeText(value,0,.12);c.fillText(value,0,.12);c.restore()
  }
  c.restore()
 }
 function animate(canvas,dice,started){
  const c=canvas.getContext('2d')
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const res=Math.min(2,devicePixelRatio)
  canvas.width=w*res;canvas.height=h*res;c.scale(res,res)
  // Фиксированный шаг. Радиус описанной сферы задаёт контакт костей и бортов.
  const columns=clamp(Math.round(Math.sqrt(dice.length*w/h)),1,dice.length)
  const size=Math.min(63,w/columns*.31,h/Math.ceil(dice.length/columns)*.3)
  const bodies=dice.map((die,i)=>({
   x:w/columns*(i%columns+.5),y:h/Math.ceil(dice.length/columns)*(Math.floor(i/columns)+.5),
   z:size*(.5+die.seed),vx:w*(i%2?-.9:.9)*(.45+die.seed),vy:h*(die.seed-.5)*2.5,
   vz:size*(2+die.seed*4),spin:die.seed*12
  }))
  let steps=0
  const dt=1/120
  function step(){
   for(const b of bodies){
    b.vz-=size*26*dt;b.z+=b.vz*dt
    if(b.z<0){b.z=0;b.vz*=-.41}
    b.x+=b.vx*dt;b.y+=b.vy*dt
    for(const [key,v,max] of [['x','vx',w],['y','vy',h]]){
     if(b[key]<size||b[key]>max-size)b[v]*=-.72
     b[key]=clamp(b[key],size,max-size);b[v]*=b.z>.1 ? .994 : .962
    }
    b.spin+=Math.hypot(b.vx,b.vy)*dt/size
   }
   for(let i=0;i<bodies.length;i++)for(let j=0;j<i;j++){
    const a=bodies[i],b=bodies[j],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
    const len=Math.hypot(dx,dy,dz)
    if(len>=2*size||!len)continue
    const x=dx/len,y=dy/len,z=dz/len,push=(size*2-len)*.5
    const impulse=Math.max(0,((a.vx-b.vx)*x+(a.vy-b.vy)*y+(a.vz-b.vz)*z)*.81)
    for(const [m,sign] of [[a,-1],[b,1]]){
     m.x=clamp(m.x+sign*x*push,size,w-size);m.y=clamp(m.y+sign*y*push,size,h-size)
     m.z=Math.max(0,m.z+sign*z*push)
     m.vx+=sign*x*impulse;m.vy+=sign*y*impulse;m.vz+=sign*z*impulse
    }
   }
  }
  const run=canvas.run=Symbol()
  function frame(now){
   if(!canvas.isConnected||canvas.run!==run)return
   const t=matchMedia('(prefers-reduced-motion: reduce)').matches?2:clamp((now-started)/1000,0,2)
   while(steps<Math.round(t/dt)){step();steps++}
   c.clearRect(0,0,w,h)
   dice.forEach((die,i)=>{
    const {x,y,z,spin}=bodies[i],fade=clamp((1.72-t)/.66,0,1)
    c.save();c.translate(x,y+size*.46);c.scale(1,.58)
    const gradient=c.createRadialGradient(0,0,0,0,0,size*1.24)
    gradient.addColorStop(0,'#020c0bcc');gradient.addColorStop(1,'#020c0b00')
    c.fillStyle=gradient;c.fillRect(-size*1.25,-size*1.25,size*2.5,size*2.5);c.restore()
    const tilt=die.n===4 ? .51 : die.n===6 ? .34 : .14
    render(c,die,x,Math.max(size,y-z*.44),size,tilt+spin*fade*fade,fade*spin*.36+die.seed*.34-.17)
   })
   if(t<2)requestAnimationFrame(frame)
  }
  canvas.throwTime=started;frame(performance.now())
 }

 return {animate,solid}
})()
const diceSizes=[4,6,8,10,12,20,100]
let lastDice
const diceModes=[['normal','Обычный'],['high','Преимущество'],['low','Помеха']]
function dieIcon(n){
 const sides={4:3,6:4,8:4,10:5,12:6,20:6,100:8}[n]
 const ring=r=>A(sides).map(i=>{
  const a=(i*2/sides-.5+(n===6 ? .25 : 0))*Math.PI
  return [18+Math.cos(a)*r,18+Math.sin(a)*r+(n===4?3:0)]
 })
 const outline=ring(16),inner=ring(10)
 return `<svg class="poly16" viewBox="0 0 36 36" aria-hidden="true"><polygon points="${outline.join(' ')}"/>
 <path d="${outline.map((p,i)=>'M'+p+'L'+inner[i]+' '+inner[(i+1)%sides]).join('')}"/></svg>`
}
function diceKeys(){
 return diceSizes.map(n=>`<button type="button" onclick="manualRoll(this,${n})" data-tip="Бросить d${n}">${dieIcon(n)}<span>d${n}</span></button>`).join('')
}
function rollPanel(){
 return `<div class="rollBar15">${diceKeys()}</div><div class="qty16">
 <input type="number" value="1" min="1" max="20" required aria-label="Количество на пульте">
 ${option(diceModes,'normal','setRollMode(this.value)','Режим на пульте').replace('<select','<select data-dmode')}
 </div>`
}
function setRollMode(value){
 for(const el of document.querySelectorAll('[data-dmode]'))el.value=value
}
function diceUI(){
 return `<div class="diceBox15"><div class="rollBar15">${diceKeys()}</div>
 <div class="rollBar15"><label>Кости<input type="number" required min="1" max="20" value="1" aria-label="Число костей"></label>
 <label>Бонус<input type="number" required min="-999" max="999" value="0" aria-label="Бонус броска"></label>
 ${option(diceModes,'normal','setRollMode(this.value)','Режим броска').replace('<select','<select data-dmode')}
 ${btn('Бросить снова','repeatDice()','tiny')}</div>
 <form class="formula16" onsubmit="event.preventDefault();formulaRoll(this)"><input maxlength="90" name="expr" aria-label="Формула" placeholder="2d6 + 1d4 + 3" required>
 <button class="primary tiny">Бросить</button></form>
 <div class="tray16"><div><canvas aria-label="Трёхмерные кости"></canvas>
 <div class="total16"><output aria-live="polite">Выберите кость</output>${iconBtn('tv','Показать результат игрокам','shareRoll()')}</div></div>
 <aside><b>История</b><div></div></aside></div></div>`
}
function mountDice(panel){
 const canvas=panel.querySelector('canvas')
 if(!canvas)return
 const mode=$('roll15')?.querySelector('select')
 if(mode)panel.querySelector('select').value=mode.value
 const entries=s.events.filter(e=>['Кости','Проверка'].includes(e.kind)).slice(-100).reverse()
 fillPart(panel.querySelector('aside div'),entries.map(e=>`<div><small>${new Date(e.time).toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'})} · ${esc(d.h[e.who]?who(e.who):'Мастер')}</small>${esc(e.text)}</div>`).join('')||'<small>Здесь появятся броски партии</small>')
 if(!canvas.observer){
  canvas.observer=new ResizeObserver(()=>{
   if(!canvas.isConnected)return canvas.observer.disconnect()
   canvas.throwTime=null;mountDice(panel)
  })
  canvas.observer.observe(canvas)
 }
 if(lastDice?.game!==s||lastDice.time===canvas.throwTime||!canvas.clientWidth||!canvas.clientHeight)return
 panel.querySelector('output').textContent=lastDice.label
 dice15.animate(canvas,lastDice.dice,lastDice.time)
}
function manualRoll(button,n){
 const [count,plus]=button.closest('.diceBox15,#roll15').querySelectorAll('input')
 if(!count.reportValidity()||plus&&!plus.reportValidity())return
 rollDice(n,+count.value,Number(plus?.value)||0)
}
function formulaRoll(form){
 const value=form.elements.expr.value.toLowerCase().replace(/[кд]/g,'d').replace(/\s+/g,'')
 const terms=value.match(/[+-]?(?:\d*d\d+|\d+)/g)||[]
 let bonus=0
 const pool=[]
 for(const term of terms){
  if(!term.includes('d')){bonus+=Number(term);continue}
  const [number,type]=term.replace(/^\+/,'').split('d')
  const amount=Number(number||1)
  if(!diceSizes.includes(+type)||!Number.isInteger(amount)||amount<1||amount+pool.length>20)return toast('Выберите до 20 костей из набора')
  pool.push(...Array(amount).fill(+type))
 }
 if(!pool.length||terms.join('')!==value||Math.abs(bonus)>999||!Number.isInteger(bonus))return toast('Пример формулы · 2d6 + d4 − 1')
 rollDice(pool[0],pool.length,bonus,'','Бросок',pool)
}
function repeatDice(){
 if(lastDice?.game===s)rollDice(...lastDice.args)
 else rollDice(20)
}
function rollDice(n,count=1,bonus=0,hero='',action='Бросок',pool=null,mode=$('roll15').querySelector('select').value){
 if(!diceSizes.includes(n)||!Number.isInteger(count)||count<1||count>20||!Number.isFinite(bonus))return
 const dice=[],results=[],types=pool||Array(count).fill(n)
 const labelMode=mode==='normal'?'':diceModes.find(([k])=>k===mode)[1]
 const formula=[...new Set(types)].map(k=>types.filter(t=>t===k).length+'d'+k).join(' + ')
 function one(){
  const values=[]
  for(const type of types){
   const face=Math.floor(Math.random()*type)
   if(type===100){
    const v=(face+1)%100
    dice.push({n:10,tens:true,face:Math.floor(v/10),hue:183},{n:10,ones:true,face:v%10,hue:23})
   }else dice.push({n:type,face,hue:mode==='normal'?[174,211,338,269][dice.length%4]:results.length?30:175})
   values.push(face+1)
  }
  results.push({total:values.reduce((a,b)=>a+b,bonus),values})
 }
 one()
 if(mode!=='normal')one()
 const total=mode==='normal'?results[0].total:Math[mode==='high'?'max':'min'](...results.map(r=>r.total))
 for(const die of dice)die.seed=Math.random()
 const text=`${action} · ${formula}${bonus?' '+fmt(bonus):''} ${labelMode} (${results.map(r=>r.values.join(' + ')).join(' / ')}) = ${total}`
 const label=(hero?who(hero)+' · ':'')+text,ctx=contextInfo()
 s.events.push({...ctx,kind:hero?'Проверка':'Кости',time:Date.now(),who:hero||'мастер',text,place:d.m[ctx.map].name})
 lastDice={game:s,args:[n,count,bonus,hero,action,pool,mode],time:performance.now(),dice,label,total,results,formula}
 paint()
 const trays=[...document.querySelectorAll('.area[data-view=dice] .areaBody')].filter(el=>el.offsetWidth&&el.offsetHeight)
 if(!trays.length)modal('dice15',hero?who(hero):'Бросок костей',`<div class="result15"><strong>${total}</strong><span>${esc(text)}</span></div>`,btn('Игрокам','shareRoll()','tiny primary')+btn('Бросить снова','repeatDice()','tiny'))
}
function shareRoll(){
 if(lastDice?.game!==s)return toast('Сначала бросьте кости')
 if(!panelState()&&!openOutput())return
 if(stage.button)return toast('Сначала запустите показ игрокам')
 const node=stage.doc.createElement('div')
 stage.doc.getElementById('result16')?.remove()
 node.id='result16'
 node.style.cssText='position:fixed;inset:auto auto 8vh 50%;transform:translateX(-50%);background:#102f30f5;color:#ffefd0;border:2px solid #e7c78c;border-radius:2vmin;text-align:center;padding:2vmin 6vmin;font:600 4vmin system-ui;z-index:9'
 node.textContent=lastDice.formula+'   ·   '+lastDice.total
 stage.doc.body.append(node);setTimeout(()=>node.remove(),6500)
 toast('Итог показан игрокам')
}
