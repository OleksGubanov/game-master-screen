'use strict'
// Автономная учебная партия. Изображения генерируются один раз и попадают
// в обычный файл приключения. Игровые обработчики ничего не знают о сюжете.
function floorPlan(upstairs){
 const cv=cvOf(1440,1080),c=cv.getContext('2d')
 let seed=upstairs?173:492
 const random=()=>((seed=(seed*16807)%2147483647)/2147483647)
 function box(x,y,w,h,fill,stroke='#291f1c',line=4){
  c.fillStyle=fill;c.fillRect(x,y,w,h)
  if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.strokeRect(x,y,w,h)}
 }
 function disk(x,y,r,fill,stroke='#30221b',line=4){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=fill;c.fill()
  if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke()}
 }
 function glow(x,y,r){
  const grad=c.createRadialGradient(x,y,0,x,y,r)
  grad.addColorStop(0,'#ffe7a3b8');grad.addColorStop(.3,'#ffb65747');grad.addColorStop(1,'#ffa63700')
  c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2)
 }
 function wood(x,y,w,h){
  box(x+8,y+12,w,h,'#271c1bb5',null)
  box(x,y,w,h,'#422c24')
  for(let i=0;i<h-4;i+=22)box(x+4,y+4+i,w-8,Math.min(21,h-6-i),i%44?'#9c6740':'#b67d51','#493021',2)
  box(x+4,y+3,w-8,h-6,'#e2ad6222','#e7ae6e',2)
 }
 function stone(x,y,w,h){
  box(x+7,y+9,w,h,'#120f107a',null)
  const n=Math.ceil(Math.max(w,h)/64),a=w>h?w/n:w,b=w>h?h:h/n
  for(let i=0;i<n;i++){
   const l=x+(w>h?i*a:0),t=y+(w>h?0:i*b)
   box(l,t,a,b,['#66605a','#7e7062','#8c7e6c'][Math.floor(random()*3)],'#292425',5)
   box(l+5,t+5,a-10,b-10,'#302e240e','#b6a58a',1)
  }
 }
 function rug(x,y,w,h,color){
  box(x,y,w,h,color,'#502f26',7)
  for(const q of [8,15,33])box(x+q,y+q,w-2*q,h-2*q,'#fff0aa04','#c9915b',3)
  for(let j=28;j<w-18;j+=36)for(const l of [y+23,y+h-23])disk(x+j,l,5,'#daaa67',null)
  for(let i=x+65;i<x+w-50;i+=58)for(let j=y+62;j<y+h-44;j+=58){
   c.save();c.translate(i,j);c.rotate(Math.PI/4);box(-8,-8,16,16,'#45282f33','#d2a7696b',2);c.restore()
  }
 }
 function table(x,y,r=78){
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2+random()*.5
   disk(x+(r+21)*Math.cos(a),y+(r+21)*Math.sin(a),27,'#674028','#281e17',6)
  }
  disk(x+8,y+12,r+6,'#26181299',null)
  disk(x,y,r,'#926341','#37241e',10);disk(x,y,r-10,'#af7849','#d9a466',3)
  disk(x+21,y+21,18,'#e0cf9a','#875b3d');disk(x+21,y+21,12,'#835130',null)
  disk(x-28,y-15,12,'#784336','#e1b880')
  disk(x+8,y-25,8,'#ffe59c');glow(x+8,y-26,140)
 }
 box(0,0,1440,1080,'#292e30',null)
 for(let y=0;y<1080;y+=36){
  for(let x=-Math.floor(random()*290);x<1440;x+=290){
   box(x,y,290,36,['#79563e','#77533e','#896046','#795640','#8e6849'][Math.floor(random()*5)],'#483228',2)
   for(let j=0;j<7;j++)box(x+random()*160,y+4+random()*29,random()*124,1.5,random()<.5?'#ffbf7e27':'#331f1d3b',null)
   disk(x+9,y+10,2,'#392d25',null)
  }
 }
 stone(0,0,1440,48);stone(0,1032,640,48);stone(800,1032,640,48)
 stone(0,48,48,984);stone(1392,48,48,984)
 stone(900,48,40,360);stone(900,565,40,467);stone(940,416,452,40)
 wood(1100,62,268,334)
 for(let y=75;y<375;y+=30)box(1110,y,245,28,'#9b6b49','#382620',3)
 box(1090,53,18,352,'#423329');box(1360,53,18,352,'#423329')
 if(upstairs){
  rug(207,164,526,715,'#3f6458')
  for(const x of [78,690,1100])for(const y of x===1100?[520]:[75,720]){
   wood(x,y,160,251);box(x+10,y+26,140,214,'#dfc59c')
   box(x+19,y+31,122,49,'#f2dcaf');box(x+7,y+85,146,154,'#7c3d36')
   box(x+9,y+96,142,12,'#cc955f')
  }
  table(426,531);wood(968,893,355,108)
 }else{
  rug(222,307,525,468,'#7a3831')
  wood(78,100,620,66);wood(100,203,617,87);wood(680,100,68,190)
  for(let j=0;j<13;j++){
   const x=110+45*j;disk(x,124,13,j%3?'#3b5041':'#784033','#553627',3);disk(x,124,6,'#b09158',null)
  }
  for(let j=0;j<5;j++)disk(160+j*116,329,28,'#774a31','#3f291e',6)
  table(377,543,84);table(672,610,70);table(190,866);table(1162,734,94)
  for(const x of [988,1091,1194,1297]){
   disk(x,960,48,'#6e422b','#32251f',7);disk(x,960,35,'#936040','#b38c58',4)
  }
 }
 for(const [x,y] of [[65,90],[862,109],[1350,507],[93,947],[840,982],[1347,967]]){
  disk(x,y,22,'#4b3021');disk(x,y,12,'#fff794');glow(x,y,265)
 }
 const shade=c.createRadialGradient(720,510,270,720,510,898)
 shade.addColorStop(0,'#00000000');shade.addColorStop(1,'#090f1aad');box(0,0,1440,1080,shade,null)
 return cv
}
function tavernBadge(letter,color){
 const cv=cvOf(210,210),c=cv.getContext('2d')
 c.fillStyle=color;c.fillRect(0,0,210,210)
 c.font='bold 130px Georgia';c.textAlign='center';c.fillStyle='#ffeac1';c.fillText(letter,105,148)
 return cv
}
async function tavernDemo(lantern=false){
 if(loading)return
 const p=sample(true),[hero,scout,enemy]=p.people
 const upstairs='этаж',hall=p.maps[0],page=p.pages[0]
 p.a.title='Оловянный ключ';p.a.tavern=true
 p.people.push(actor(4,false))
 const names=['Ива','Лев','Стрелок','Главарь']
 Object.assign(page,{title:'Таверна',blocks:[
  {type:'read',text:'За окнами стучит дождь. В углу трактира двое играют в кости. Хозяин ждёт, пока вы подойдёте к стойке.'},
  {type:'ask',text:'Кто первым замечает блеск под кружкой?'},
  {type:'note',title:'Внимательность',text:'Нажмите «Ценности» на пульте. У стойки мигнёт кольцо. Передайте ключ герою через ПКМ по точке 1.'},
  {type:'button',text:'Оловянный ключ',open:'улика'},
  {type:'read',text:'Сверху донёсся глухой удар. На лестнице скрипнула половица.'},
  {type:'note',title:'Засада наверху',text:'Отметьте героев в дереве. Точка 2 ведёт на второй этаж. Покажите этаж и нажмите «Засада».'}
 ]})
 Object.assign(p.pages[1],{title:'После встречи',blocks:[{type:'read',text:'Ночь близится к концу. Над стойкой догорает последняя свеча.'}]})
 p.decks=p.decks.slice(0,1)
 delete p.a.personal
 delete p.pages[1].open
 Object.assign(p.decks[0].sections[0].cards[0],{title:'Оловянный ключ',text:'Маленький ключ со следами сургуча. На бородке выгравировано число 7.'})
 Object.assign(hall,{name:'Общий зал',points:[{id:'ключ',title:'Ключ',x:32,y:22,open:'улика'},{id:'ступени',title:'Наверх',x:85,y:19,go:upstairs}]})
 p.maps[1].name='Таверна на рассвете';p.maps[1].points=[]
 p.maps.push({name:'Второй этаж',page:page.id,id:upstairs,points:[{id:'ступени',title:'Вниз',x:85,y:19,go:hall.id}],grid:{cols:16,rail:true}})
 const downstairs=floorPlan(false),upper=floorPlan(true)
 const token=(i,x,y)=>({id:p.people[i].id,x,y,hidden:i>=2})
 const way=to=>({kind:'Переход',action:'selected',to,entrance:'ступени',tags:'Лестница'})
 p.a.director={
  catalog:[{group:'Навыки',name:'Внимательность'},{group:'Навыки',name:'Анализ'},
   {group:'Предметы',name:'Ценность'},{group:'Существа',name:'Разбойник'},
   {group:'Существа',name:'Враг'},{group:'Переходы',name:'Лестница'}],
  pages:{[page.id]:{sounds:tavernSounds,cast:p.people.map(a=>a.id),pads:[
   {title:'Ценности',symbol:'gem',tone:'gold',steps:[{op:'pulse',filter:'Ценность'}]},
   {title:'Засада',symbol:'bolt',tone:'red',steps:[{op:'show',filter:'Разбойник'}]},
   {title:'Скрыть врагов',tone:'blue',steps:[{op:'hide',filter:'Враг'}]},
   {title:'Вниз',panel:'Маршрут',steps:[{op:'view',target:hall.id}]},
   {title:'Наверх',panel:'Маршрут',steps:[{op:'view',target:upstairs}]}
  ]}},
  maps:{[hall.id]:{style:'Обзор',art18:[
    {id:'ступени18',name:'Лестница',tool:'polygon',fog:true,open:true,key:'1',points:[[.76,.04],[.96,.04],[.96,.39],[.83,.39],[.76,.26]]},
    {id:'ковёр18',name:'Ковёр',tool:'oval14',fog:true,open:true,key:'2',points:[[.2,.34],[.55,.67]]}
   ],start:{tokens:[token(0,.40,.75),token(1,.49,.81)]},
   tokens:{p_ключ:{kind:'Предмет',tags:'Ценность, Внимательность'},p_ступени:way(upstairs)}},
   [upstairs]:{style:'Этаж',parent:hall.id,start:{tokens:[token(2,.35,.34),token(3,.32,.64)]},
    tokens:{p_ступени:way(hall.id),...Object.fromEntries(p.people.slice(2).map(a=>['a_'+a.id,{tags:'Разбойник, Враг',folder:'Засада'}]))}}}
 }
 if(lantern){
  p.a.lantern18=true;p.a.title='Последний фонарь'
  names.splice(0,4,'Эйра','Роланд','Стрелок','Главарь')
  page.title='Таверна «Медный лис»'
  page.blocks[0].text='Дождь стучит по крыше. В трактире пахнет дымом и печёными яблоками. Последняя струна лютни смолкла. Человек в мокром плаще оставил на стойке кружку и поднялся по лестнице.'
  page.blocks[4].text='Наверху что-то тяжёлое ударилось об пол. Под дверью с цифрой семь погас свет.'
  p.maps[1].name='Под дождём'
  hall.points[0].x=41;hall.points[0].y=17
  hall.points[1].x=89
  const list=p.a.director.maps[hall.id].art18
  list[0].points=[[.80,.02],[.98,.02],[.98,.30],[.86,.30],[.8,.13]]
  list[1].name='У камина';list[1].points=[[0,.22],[.26,.56]]
  list[1].open=false
 }
 const result=await loadPack(async()=>{
  const plates=lantern?await Promise.all(['hall','inn','hero0','hero1','hero6','hero7'].map(k=>lanternAsset(k+'.webp'))):await Promise.all([asBlob(downstairs),asBlob(upper),...p.people.map((a,i)=>asBlob(tavernBadge(names[i][0],['#126357','#3e6082','#913c2e','#663933'][i])))])
  for(const [i,a] of p.people.entries()){
   a.name=names[i]
   a.$pic={b:plates[i+2]}
  }
  for(const m of p.maps)m.$pic={b:lantern?(m===hall?plates[0]:m.id===upstairs?await asBlob(upper):plates[1]):plates[m.id===upstairs?1:0]}
  return compile(p)
 },null,false,false,'local')
 if(!result)return
 const choices=(lantern?['studio18','atlas18','combat','library','music','booth18']:['session','combat']).map(k=>{
  const item=spaces.items.find(v=>v.sample===k)
  if(item)return item
  const v=newSpace(k);v.name=uniqueName(v.name);v.sample=k;spaces.items.push(v);return v
 })
 s.workspaceTabs=choices.map(spaceKey)
 switchSpace(spaces.items.indexOf(choices[0]))
 slotSet('b',{kind:'map',id:lantern?p.maps[1].id:upstairs});renderConsole()
}

// Небольшие оригинальные примеры. Синтезируем PCM локально при первом открытии,
// чтобы можно было проверить фактический сигнал без поиска файлов в интернете.
const tavernSounds=[
 {target:'стук',title:'Стук',symbol:'bolt',tone:'gold'},
 {target:'звон',title:'Звон',symbol:'bell',tone:'aqua'},
 {target:'гром',title:'Гром',symbol:'wave',tone:'violet'}
]
function tavernAudio(id){
 const rate=22050,seconds=({стук:1.4,звон:2.5,гром:4,дождь:10})[id]
 const length=Math.floor(rate*seconds),buf=new ArrayBuffer(44+2*length),wav=new DataView(buf)
 const word=(offset,value)=>wav.setUint16(offset,value,true)
 const number=(offset,value)=>wav.setUint32(offset,value,true)
 const tag=(offset,text)=>[...text].forEach((c,i)=>wav.setUint8(offset+i,c.charCodeAt(0)))
 tag(0,'RIFF');number(4,36+2*length);tag(8,'WAVEfmt ');number(16,16)
 word(20,1);word(22,1);number(24,rate);number(28,rate*2);word(32,2);word(34,16)
 tag(36,'data');number(40,2*length)
 let low=0,rumble=0,drip=0
 const sin=(t,hz)=>Math.sin(Math.PI*2*t*hz)
 for(let i=0;i<length;i++){
  const t=i/rate,noise=Math.random()*2-1
  low+=.062*(noise-low);rumble+=.022*(low-rumble)
  let sample
  if(id==='стук'){
   const dt=t<.26?t:t<.7?t-.26:t-.7
   sample=(.58*sin(dt,112)+.23*sin(dt,233)+.66*low)*Math.exp(-dt*23)
  }else if(id==='звон'){
   sample=.32*sin(t,655)*Math.exp(-2*t)+.13*sin(t,1441)*Math.exp(-4*t)+.1*sin(t,2020)*Math.exp(-6*t)
  }else if(id==='гром'){
   sample=(3.8*rumble+.42*low)*Math.min(1,t*18)*Math.exp(-t*.85)
  }else{
   drip=Math.random()<.001 ? .11 : drip*.989
   sample=.45*low+.026*noise+drip*sin(t,1120)+.045*sin(t,110)+.036*sin(t,165)
  }
  const fade=Math.min(1,t*100,(seconds-t)*15)
  wav.setInt16(44+2*i,Math.tanh(sample)*fade*32766,true)
 }
 return new Blob([buf],{type:'audio/wav'})
}
function seedTavernAudio(state){
 for(const {title:name,target:id} of [{target:'дождь',title:'Дождь у окна'},...tavernSounds]){
  const file=tavernAudio(id),loop=id==='дождь'
  state.items.push({id,name,kind:loop?'music':'effect',scene:'',loop,file,url:URL.createObjectURL(file)})
 }
}

// Эти иллюстрации и три оригинальных темы поставляются вместе с приложением.
async function lanternAsset(path){
 const r=await fetch('src/lantern/'+path)
 if(!r.ok)throw Error('Не удалось прочитать пример · '+path)
 return new Blob([await r.arrayBuffer()],{type:path.endsWith('.ogg')?'audio/ogg':'image/webp'})
}
function seedLantern(state,files,page){
 const names=['За дубовым столом','Туман над рекой','Дорога к маяку']
 const lib=state.library
 lib.folders=['Таверна','Таверна/Музыка','Таверна/Звуки']
 lib.routes['Таверна/Музыка']='music'
 lib.routes['Таверна/Звуки']='effect'
 for(const item of state.items)lib.paths[item.kind+'/'+item.id]='Таверна/Звуки'
 const tracks=files.map((file,i)=>{
  const id='lantern'+i
  state.items.push({id,name:names[i],kind:'music',scene:'',file,url:URL.createObjectURL(file)})
  lib.paths['music/'+id]='Таверна/Музыка'
  return id
 })
 lib.lists.push({id:'evening',name:'Вечер в таверне',tracks})
 lib.byScene[page]='evening'
}
