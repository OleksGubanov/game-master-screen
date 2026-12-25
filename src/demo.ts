// A small, editable encounter based on the owner's Adventure_HeatherAle notes.
// The visual layout, example stats, portraits and token positions are training material.
import {makeCard,makeMap,makeZone} from './canvas/model'
import {entity,newProject} from './domain/project'
import {id,type Entity} from './domain/types'
import type {FileInfo} from './host'
const locations=['Лагерь','Топи','Деревня','Вересковые поля','Утёс','Валун']
const routes=[[0,1],[1,2],[1,3],[2,4],[2,5],[3,4],[4,5]]
const guards=[
 ['Бен','Жрец','Купец','Брина'],['Лео','Паладин','Личный гвардеец принца','Лея'],
 ['Марк','Воин','Командир','Марта'],['Том','Плут','Осведомитель','Тара'],['Мирон','Следопыт','Следопыт','Мира']
]
const tones=['#b28153','#556e98','#906350','#815f88','#42766f']
function illustration(i:number,portrait=false):Promise<Uint8Array>{
 const a=document.createElement('canvas'),c=a.getContext('2d')!
 a.width=portrait?360:1200;a.height=portrait?420:800
 let seed=313+i*491
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function dot(x:number,y:number,r:number,color:string){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
 }
 function shape(x:number,y:number,pts:number[][],color:string){
  c.beginPath();c.fillStyle=color;pts.forEach(([u,v])=>c.lineTo(x+u,y+v));c.closePath();c.fill()
 }
 if(portrait){
  c.fillStyle=tones[i];c.fillRect(0,0,360,420)
  dot(180,168,133,'#ffe3a877');dot(180,168,126,'#f5d9a55e')
  shape(0,0,[[10,420],[42,310],[155,256],[210,256],[316,303],[350,420]],'#1f303c')
  shape(0,0,[[85,148],[136,85],[222,92],[257,145],[235,241],[181,290],[111,236]],'#dca77c')
  shape(0,0,[[180,106],[260,143],[232,240],[178,288],[170,219],[195,209]],'#99664c')
  const beard=['#975c36','#49352f','#403531','#643724','#392b27'][i]
  shape(0,0,[[93,170],[138,228],[177,218],[206,230],[250,165],[232,261],[178,305+(i%3)*17],[123,260]],beard)
  shape(0,0,[[90,184],[71,110],[122,54+i*7],[211,47],[276,105],[256,194],[218,115],[154,148],[104,133]],beard)
  for(const x of [134,211]){dot(x,176,6,'#1f2930');shape(x,168,[[-19,-10],[17,-7],[20,-2],[-19,-4]],beard)}
  shape(0,0,[[28,403],[43,314],[121,274],[173,362],[240,276],[320,307],[350,415],[253,355],[178,403],[83,348]],tones[i])
  dot(178,365,19,'#d6aa56');dot(178,365,11,'#334149')
 }else{
  c.fillStyle=['#66775b','#475e59','#8d795e','#7a6b78','#656e6a','#62685d'][i];c.fillRect(0,0,1200,800)
  for(let n=0;n<4000;n++)dot(rand()*1200,rand()*800,rand()*18,n%2?'#071a1911':'#ded6ad0f')
  for(let t=0;t<3;t++){
   c.lineWidth=[168,145,122][t];c.strokeStyle=['#303f3266','#ae9d76','#c1ac8266'][t];c.beginPath()
   c.moveTo(-60,360);c.bezierCurveTo(340,-100+i*108,607,850-i*125,1260,285+i*63);c.stroke()
  }
  for(let n=0;n<280;n++){
   const x=rand()*1200,y=rand()*800,r=10+rand()*26
   if(x>180&&x<1020&&y>100&&y<685)continue
   dot(x+8,y+10,r,'#1e2e31aa');dot(x,y,r,i===3?'#504963':'#29443b');dot(x-4,y-6,r*.8,i===3?'#9f7895':'#3c5c4b')
   dot(x-10,y-10,r*.48,'#d4df9030')
  }
  if(i===1)for(let j=0;j<38;j++){c.beginPath();c.fillStyle='#2e515b94';c.ellipse(rand()*1200,rand()*800,rand()*120+10,rand()*62,0,0,7);c.fill()}
  if(i===0||i===2)for(const [x,y] of [[315,189],[545,175],[780,176],[320,593],[690,620],[918,550]]){
   c.fillStyle='#30291e75';c.fillRect(x-54,y-37,150,114)
   shape(x,y,[[-66,-50],[64,-50],[64,0],[-66,0]],'#e3c998')
   shape(x,y,[[-66,0],[64,0],[64,52],[-66,52]],'#aa7851')
   shape(x,y,[[-66,-50],[-21,0],[-66,52]],'#674939')
   c.fillStyle='#543526';c.fillRect(x-66,y-3,139,6)
  }
  for(let j=0;j<10;j++)dot(591+Math.sin(j*.628)*38,380+Math.cos(j*.628)*38,14,'#49463e')
  dot(591,380,35,'#9f5328');dot(591,380,22,'#eb9344');dot(584,373,12,'#ffe38b')
 }
 return new Promise((resolve,reject)=>a.toBlob(async b=>b?resolve(new Uint8Array(await b.arrayBuffer())):reject(Error('PNG')),'image/png'))
}
export async function demo(put:(name:string,bytes:Uint8Array)=>Promise<FileInfo>){
 const p=newProject(),w=p.world
 const add=(n:Entity)=>(w.nodes[n.id]=n,n)
 const pic=async(i:number,text:string,portrait=false)=>add(entity('asset',text,{visible:true,tags:[portrait?'Портреты':'Карты'],file:await put(text+'.png',await illustration(i,portrait))}))
 const zones=locations.map(name=>add(entity('zone',name,{visible:true,canvas:makeZone()})))
 const maps:Entity[]=[]
 for(const [i,z] of zones.entries()){
  const image=await pic(i,z.name+' · план')
  const canvas=makeMap(z.id,image.id)
  if(i===0)canvas.fog=[[[[810,465],[1200,465],[1200,800],[810,800],[810,465]]]]
  for(const [j,other] of routes.filter(r=>r.includes(i)).map(r=>r.find(x=>x!==i)!).entries()){
   const t=zones[other]
   if(z.canvas?.type==='zone')z.canvas.portals.push({id:id(),name:t.name,to:t.id,x:1040,y:180+180*j,tx:160,ty:360,open:i!==0,visible:true,discovered:true})
  }
  maps.push(add(entity('map',z.name+' · карта',{visible:true,canvas})))
 }
 const party=add(entity('party','Королевская гвардия')),teams=['Дозор','Резерв'].map(n=>add(entity('group',n,{party:party.id})))
 const actors:Entity[]=[]
 for(const [i,[name,role,secret,alt]] of guards.entries()){
  const image=await pic(i,name+' · портрет',true)
  actors.push(add(entity('person',name,{role,description:'Только мастеру. '+secret+'. Альтернативное имя — '+alt+'.',tags:['Гвардия'],image:image.id,hp:12+i,maxHp:12+i,
   visible:true,party:party.id,team:teams[+(i>=3)].id,fields:{Внимание:10+i,Ранен:false,Происхождение:i?'Человек':'Дворф'},
   address:{zone:zones[0].id,x:[315,430,418,708,748][i],y:[344,310,446,343,457][i]}})))
 }
 const clue=add(entity('clue','Разрезанные путы',{description:'Приватная улика в лагере. Кто помог пленным?',address:{zone:zones[0].id,x:940,y:545}}))
 const point=add(entity('point','Костёр',{visible:true,address:{zone:zones[0].id,x:590,y:377}}))
 const bag=add(entity('item','Походная сумка',{address:{owner:actors[0].id}}))
 const sword=add(entity('item','Короткий меч',{address:{owner:actors[2].id,slot:'Правая рука'}}))
 const letter=makeCard('Королевский приказ','Найдите принца. Проверьте тропу через топи и разыщите пропавших медоваров.\n\nВернитесь до заката.')
 const order=add(entity('card','Королевский приказ',{visible:true,canvas:letter}))
 const secret=makeCard('Личная записка','Осмотри место у шатра.\nСохрани находку до разговора с командиром.',actors[3].image)
 secret.recipient=actors[3].id;secret.link=clue.id
 add(entity('card','Записка для Тома',{canvas:secret}))
 const text=(text:string)=>({type:'text',text})
 const ref=(n:Entity)=>({type:'entityRef',attrs:{target:n.id,expanded:false,label:'',slot:''}})
 const heading=(value:string)=>({type:'heading',attrs:{level:2},content:[text(value)]})
 const para=(...content:any[])=>({type:'paragraph',content})
 const note=add(entity('note','Утро в лагере',{doc:{type:'doc',content:[
  heading('Утро в лагере'),para(text('За шатрами тянется сизая полоса дыма. На мокрой траве темнеют следы. В карауле ждут известий от разведчиков.')),
  para(text('Соберите гвардейцев у костра. '),ref(actors[2]),text(' зачитывает '),ref(order),text('.')),
  {type:'privateBlock',content:[para(text('Если отряд осмотрит шатёр, откройте улику '),ref(clue),text('. Решите, кому вручить личную записку.'))]},
  heading('К дороге'),para(text('Разделите отряд. Через '),ref(zones[1]),text(' можно пройти в деревню или к вересковым полям.')),
  para(text('У кого сейчас '),ref(sword),text('? Посмотрите инвентарь и передайте его другому гвардейцу.'))
 ]}}))
 add(entity('note','Следы у воды',{doc:{type:'doc',content:[heading('Следы у воды'),para(text('На краю топи тропа расходится. Кто первым замечает след?')),para(ref(actors[4]),text(' осматривает берег.'))]}}))
 for(const [a,b,label] of [[actors[2],sword,'вооружён'],[actors[0],bag,'несёт'],[note,clue,'зацепка'],[clue,actors[3],'свидетель'],[point,zones[0],'ориентир'],[note,order,'вручить'],[note,zones[0],'место действия'],[actors[2],order,'получил'],...actors.map(n=>[n,party,'служит'])] as [Entity,Entity,string][])w.edges.push({id:id(),from:a.id,to:b.id,label,directed:true})
 w.schemas={Внимание:'number',Ранен:'boolean',Происхождение:'string'}
 w.sheets.push({id:id(),name:'Гвардеец',keys:['Внимание','Ранен','Происхождение']})
 for(const [name,entries] of [['Гвардия',actors],['Встреча',[note,order,clue,point,actors[2]]],['География',maps]] as [string,Entity[]][]){
  const parent=id();w.folders.push({id:parent,name,parent:''});entries.forEach(n=>w.links.push({id:id(),parent,target:n.id}))
 }
 p.workspace.selected=actors[2].id;p.workspace.stars=[maps[0].id,note.id,order.id,actors[2].id,clue.id]
 return p
}
