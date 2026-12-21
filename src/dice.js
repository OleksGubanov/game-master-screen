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
  const columns=clamp(Math.round(Math.sqrt(dice.length*w/h)),1,dice.length)
  const rows=Math.ceil(dice.length/columns),dx=w/columns,dy=h/rows
  const size=Math.min(74,dx*.35,dy*.32)
  // Кости летят с разными скоростями. Отскоки под действием тяжести теряют энергию.
  const bounce=t=>{
   let speed=4.3,duration=speed/6
   while(t>duration&&speed>.2){t-=duration;speed*=.46;duration=speed/6}
   return Math.max(0,t*(speed-6*t))
  }
  const run=Symbol()
  canvas.run=run
  function frame(now){
   if(!canvas.isConnected||canvas.run!==run)return
   const elapsed=(now-started)/1000
   c.clearRect(0,0,w,h)
   let moving=false
   dice.forEach((die,i)=>{
    const length=Math.min(columns,dice.length-Math.floor(i/columns)*columns)
    const targetX=(w-dx*length)/2+dx*(i%columns+.5),targetY=dy*(Math.floor(i/columns)+.5)
    const progress=clamp(elapsed/(1.3+die.seed*.34),0,1)
    const travel=(1-progress)**2
    moving||=progress<1
    const fromX=die.seed<.5?size:w-size
    const x=targetX+(fromX-targetX)*travel,y=targetY+(h-size-targetY)*travel
    const z=bounce(progress*1.45)*size*.81
    c.save();c.translate(x,y+size*.52);c.scale(1,.52)
    const gradient=c.createRadialGradient(0,0,0,0,0,size*1.24)
    gradient.addColorStop(0,'#020c0bcc');gradient.addColorStop(1,'#020c0b00')
    c.fillStyle=gradient;c.fillRect(-size*1.25,-size*1.25,size*2.5,size*2.5);c.restore()
    const tilt=die.n===4 ? .51 : die.n===6 ? .34 : .14
    render(c,die,x,Math.max(size,y-z),size,tilt+(12+die.seed*15)*travel,travel*8+die.seed*.34-.17)
   })
   if(moving)requestAnimationFrame(frame)
  }
  canvas.throwTime=started;frame(performance.now())
 }
 return {animate,solid}
})()
const diceSizes=[4,6,8,10,12,20,100]
let lastDice
function diceUI(){
 return `<div class="diceBox15">
 <div class="rollBar15">${diceSizes.map(n=>btn('d'+n,`manualRoll(this,${n})`,'tiny')).join('')}</div>
 <div class="rollBar15"><label>Кости<input type="number" min="1" max="20" value="1" aria-label="Число костей"></label>
 <label>Бонус<input type="number" min="-999" max="999" value="0" aria-label="Бонус броска"></label>
 ${btn('Ещё раз','repeatDice()','tiny')}</div>
 <canvas aria-label="Трёхмерные кости"></canvas><output aria-live="polite">Выберите кость</output></div>`
}
function mountDice(panel){
 const canvas=panel.querySelector('canvas')
 if(!canvas)return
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
 const [count,plus]=button.closest('.diceBox15').querySelectorAll('input')
 if(!count.reportValidity()||!plus.reportValidity())return
 rollDice(n,Number(count.value)||1,Number(plus.value)||0)
}
function repeatDice(){
 const v=lastDice?.game===s&&lastDice
 if(v)rollDice(...v.args)
 else rollDice(20)
}
function rollDice(n,count=1,bonus=0,hero='',action='Бросок'){
 if(!diceSizes.includes(n)||!Number.isInteger(count)||count<1||count>20||!Number.isFinite(bonus))return
 const dice=[],values=[]
 for(let i=0;i<count;i++){
  const face=Math.floor(Math.random()*n)
  if(n===100){
   const v=(face+1)%100
   dice.push({n:10,tens:true,face:Math.floor(v/10),hue:183},{n:10,ones:true,face:v%10,hue:23})
  }else dice.push({n,face,hue:[174,211,338,269][i%4]})
  values.push(face+1)
 }
 for(const die of dice)die.seed=Math.random()
 const total=values.reduce((a,b)=>a+b,bonus)
 const text=`${action} · ${count>1?count:''}к${n} (${values.join(' + ')})${bonus?' '+fmt(bonus):''} = ${total}`
 const label=(hero?who(hero)+' · ':'')+text
 const ctx=contextInfo()
 s.events.push({...ctx,kind:hero?'Проверка':'Кости',time:Date.now(),who:hero||'мастер',text,place:d.m[ctx.map].name})
 lastDice={game:s,args:[n,count,bonus,hero,action],time:performance.now(),dice,label,total}
 paint()
 const trays=[...document.querySelectorAll('.area[data-view=dice] .areaBody')].filter(el=>el.offsetWidth&&el.offsetHeight)
 if(trays.length)trays.forEach(mountDice)
 else modal('dice15',hero?who(hero):'Бросок костей',`<div class="result15"><strong>${total}</strong><span>${esc(text)}</span></div>`,btn('Повторить','repeatDice()','tiny'))
}
