const {test}=require('node:test')
const a=require('node:assert/strict')
const {buildSync}=require('esbuild')
const {resolve}=require('node:path')
const {existsSync}=require('node:fs')
const dir=resolve(__dirname,'..','src')
const bundle=(contents,opts)=>buildSync({stdin:{contents,resolveDir:dir,loader:'tsx'},bundle:true,write:false,...opts})
const source=bundle(`
  export * from './canvas/model'
  export * from './canvas/geometry'
  export * from './canvas/projection'
  export {entity,newProject,commit,validateProject} from './domain/project'
`,{platform:'node',format:'cjs'}).outputFiles[0]
const moduleUnderTest=new (require('node:module').Module)()
moduleUnderTest._compile(source.text,'canvas-model.cjs')
const m=moduleUnderTest.exports
const {entity,makeMap,makeZone,makeCard,position,mapScene,cardScene}=m
function board(){
  const zone=entity('zone','Пристань',{visible:true,canvas:makeZone(800,640,40)})
  const exit=entity('zone','Ворота',{visible:true})
  const img=entity('asset','Источник',{visible:false})
  const map=entity('map','План',{visible:true,canvas:makeMap(zone.id,img.id)})
  const door={id:'gate',name:'Вход',x:300,y:100,to:exit.id,tx:80,ty:80,visible:true,discovered:true,open:false}
  zone.canvas.portals.push(door)
  const hero=entity('person','Яр',{visible:true,address:{zone:zone.id,x:40,y:40},description:'SECRET',image:img.id,hp:12345})
  const hidden=entity('person','SECRET',{address:{zone:zone.id,x:600,y:600}})
  const nodes=[zone,exit,img,map,hero,hidden]
  const w=m.newProject().world
  for(const e of nodes) w.nodes[e.id]=e
  return {map,zone,exit,hero,hidden,img,door,w}
}
test('Камера одного экземпляра масштабируется к указателю независимо от второго',()=>{
  const base={x:62,y:-9,zoom:1.5},cursor={x:260,y:66}
  const p=m.worldPoint(cursor,base)
  for(const k of [.001,.5,2,600]){
    const camera=m.zoomAt(base,cursor,k)
    a.ok(m.distance(p,m.worldPoint(cursor,camera))<1e-8)
    a.ok(camera.zoom>=.01&&camera.zoom<=8)
  }
  a.equal(base.zoom,1.5)
})
test('Габарит токена, разные сетки и кроп широкого и вертикального портретов',()=>{
  const {zone,w}=board(),z=zone.canvas
  for(const grid of ['square','pointy','flat']){
    z.grid=grid
    for(const size of [.5,1,2,4]){
      for(const p of [{x:-200,y:32},{x:900,y:800},{x:400,y:320}]){
        const q=position(z,p,size)
        a.ok(m.fits(w,zone.id,q.x,q.y,size))
      }
    }
    const p=position(z,{x:402,y:355},1)
    a.ok(m.distance(p,position(z,p,1))<1e-6)
  }
  a.throws(()=>position(z,{x:0,y:0},100))
  a.deepEqual(m.cropRect(2400,600),{x:900,y:0,size:600})
  a.deepEqual(m.cropRect(512,2048,{x:1,y:0,scale:2}),{x:256,y:0,size:256})
})
test('Маска сохраняет отверстия и острова, скрывает касание границы, кисть без разрывов',()=>{
  const z=makeZone(400,400,20),c={x:200,y:200}
  const cut=m.editMask(z,[m.boundary(z)],m.brush([c],100),true)
  a.equal(m.obscured(cut,c),false)
  a.equal(m.obscured(cut,c,100),true)
  const fill=m.editMask(z,cut,m.brush([c],10),false)
  a.equal(m.obscured(fill,c),true)
  a.equal(m.obscured(fill,{x:250,y:200}),false)
  const line=m.brush([{x:20,y:100},{x:380,y:100}],12)
  a.ok(m.obscured(line,{x:180,y:100}))
  a.ok(!m.obscured(line,{x:180,y:114}))
  a.deepEqual(m.editMask(z,fill,[m.boundary(z)],true),[])
})
test('Публичная карта исключает скрытый фон, адреса, HP, закрытые туманом фигуры и частные имена',()=>{
  const {map,w,zone,hero,hidden,img}=board()
  const master=mapScene(w,map,false),clean=mapScene(w,map,true)
  a.equal(master.background,img.id)
  a.equal(master.markers.length,3)
  a.equal(clean.markers.length,2)
  for(const secret of [hero.id,zone.id,hidden.id,img.id,'SECRET','12345','hp','crop','address'])
    a.equal(JSON.stringify(clean).includes(secret),false)
  map.canvas.layers.find(l=>l.kind==='fog').visible=false
  map.canvas.fog=[m.boundary(zone.canvas)]
  a.equal(mapScene(w,map,true).markers.length,0)
  a.equal(mapScene(w,map,true).order.at(-1),'fog')
  zone.visible=false
  a.throws(()=>mapScene(w,map,true))
})
test('Показ двери, обнаружение и возможность пройти независимы',()=>{
  const {map,w,zone,exit,door}=board()
  for(const visible of [true,false])for(const discovered of [true,false])for(const open of [true,false]){
    Object.assign(door,{visible,discovered,open})
    a.equal(m.canPass(w,zone.id,exit.id,door.id),open)
    const shown=mapScene(w,map,true).markers.find(x=>x.kind==='portals')
    a.equal(shown?.open,visible&&discovered?open:undefined)
    a.equal(m.canPass(w,exit.id,zone.id,door.id),false)
  }
})
test('Схема отклоняет незакрытый контур, повтор слоя, неполное состояние прохода и потерянную ссылку',()=>{
  const {map,zone,w}=board()
  a.ok(m.canvasSchema.safeParse(map.canvas).success)
  const broken=structuredClone(map.canvas)
  broken.layers[0]=broken.layers[1]
  a.ok(!m.canvasSchema.safeParse(broken).success)
  map.canvas.fog=[[[[1,1],[1,2],[3,4],[4,4]]]]
  a.ok(!m.canvasSchema.safeParse(map.canvas).success)
  delete zone.canvas.portals[0].open
  a.ok(!m.canvasSchema.safeParse(zone.canvas).success)
  map.canvas.zone='missing'
  a.throws(()=>m.validateCanvas(w))
})
test('Переиспользуемый стиль сохраняет текст и приватность карточки',()=>{
  const {img,w,hero}=board()
  const source=entity('card','Стиль',{canvas:makeCard()})
  const card=entity('card','Улика',{visible:true,canvas:makeCard('Приказ','Текст',img.id)})
  w.nodes[source.id]=source;w.nodes[card.id]=card
  card.canvas.template=source.id
  source.canvas.style.ink='#ffcc00'
  const publicCard=cardScene(w,card,true)
  a.equal(publicCard.style.ink,'#ffcc00')
  a.equal(publicCard.layers.length,2)
  a.equal(publicCard.layers[1].text,'Текст')
  card.canvas.recipient=hero.id
  a.throws(()=>cardScene(w,card,true))
  a.equal(cardScene(w,card,false).layers.length,3)
  card.canvas.layers[0].visible=false
  a.equal(cardScene(w,card,false).layers.length,2)
})

const chrome=process.env.CHROMIUM_PATH||require('playwright-core').chromium.executablePath()
test('Chromium · жесты на карте, пиксели под туманом, карточка и PNG', {skip:!existsSync(chrome),timeout:90000},async t=>{
  const browser=await require('playwright-core').chromium.launch({executablePath:chrome,headless:true})
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width:900,height:660}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  page.setDefaultTimeout(6000)
  const app=bundle(`
    import React from 'react'
    import {createRoot} from 'react-dom/client'
    import {MapEditor, CardEditor} from './canvas'
    import {demo} from './demo'
    import {commit, entity} from './domain/project'
    const media={}
    let key=0
    const root=createRoot(document.getElementById('root'))
    window.demoReady=demo(async(name,bytes)=>{
      const id=(++key).toString().padStart(64,'0')
      media[id]=URL.createObjectURL(new Blob([bytes],{type:'image/png'}))
      return {key:id,mime:'image/png',size:bytes.length,name}
    }).then(project=>{
      let view={},drafts={},card=false
      const run=(command)=>{project=commit(project,command);render();return true}
      const props={
        pid:'one',projectId:'data',notify:message=>console.error(message),
        select:id=>window.selection=id,dispatch:run,
        patch:(id,patch)=>run({type:'patch',id,patch}),media:id=>media[project.world.nodes[id]?.file.key],
        draft:(key,value)=>{drafts={...drafts,[key]:value};render()},
        setView:patch=>{view={...view,...patch};render()},
        preview:png=>window.png=png,savePNG:png=>window.png=png
      }
      function render(){
        window.world=project.world
        window.view=view
        const Panel=card?CardEditor:MapEditor
        root.render(<Panel {...props} world={project.world} view={view} drafts={drafts}/>)
      }
      window.card=()=>{card=true;view={};window.png=null;render()}
      render()
    })
    window.read=async(x,y)=>{
      const image=new Image()
      image.src=window.png;await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=image.width;canvas.height=image.height
      const ctx=canvas.getContext('2d')
      ctx.drawImage(image,0,0)
      return [image.width,image.height,...ctx.getImageData(x,y,1,1).data]
    }
  `,{platform:'browser',format:'iife',jsx:'automatic',outdir:'out',define:{'process.env.NODE_ENV':'"production"'}})
  await page.route("https://gms.invalid/**",route=>route.fulfill({contentType:"text/html",body:"<!DOCTYPE html>"}))
  await page.goto("https://gms.invalid/")
  await page.setContent('<style>body{margin:0;font:13px sans-serif;--text:#e4e9f0;--bg:#161b22;--line:#353f4d;--panel:#20262f;--muted:#96a4b7;--accent:#5fd4bf}button{color:var(--text);background:#354351;border-radius:4px;border:none}#root{height:100vh}</style><div id="root"></div>')
  for(const file of app.outputFiles) {
    if(file.path.endsWith('.css'))await page.addStyleTag({content:file.text})
    else await page.addScriptTag({content:file.text})
  }
  const button=title=>page.locator('button[title="'+title+'"]')
  try {
    // Six maps and five portraits are encoded before React mounts the board.
    // Surface any generation error directly, outside the UI action timeout.
    await page.evaluate(()=>window.demoReady)
    await page.waitForSelector('[data-canvas="map"] canvas')
    await page.waitForFunction(()=>{
      const c=document.querySelector('canvas')
      const [r,,,alpha]=c.getContext('2d').getImageData(Math.floor(c.width/2),Math.floor(c.height/2-63),1,1).data
      return c.width>100 && alpha===255 && r>60
    })
    await page.waitForFunction(()=>{
      const canvas=document.querySelector('canvas')
      const zoom=Math.min((canvas.width-32)/1200,(canvas.height-32)/800)
      const at=(x,y)=>canvas.getContext('2d').getImageData(canvas.width/2+(x-600)*zoom,canvas.height/2+(y-400)*zoom,1,1).data[0]
      return [[315,344],[430,310],[418,446],[708,343],[748,457]].every(([x,y])=>at(x,y)>110)
    })

    await button('Подготовить кадр для экрана игроков').click()
    await page.waitForFunction(()=>!!window.png)
    a.deepEqual(await page.evaluate(()=>window.read(900,550)),[1200,800,13,19,27,255])
    const board=await page.locator('.cv-board').boundingBox()
    const zoom=Math.min((board.width-32)/1200,(board.height-32)/800)
    const point=(x,y)=>[board.x+board.width/2+(x-600)*zoom,board.y+board.height/2+(y-400)*zoom]
    await page.mouse.move(...point(315,344));await page.mouse.down()
    await page.mouse.move(...point(244,298),{steps:4});await page.mouse.up()
    await page.waitForFunction(()=>window.world.nodes[window.selection]?.address?.x===224)
    await button('Заблокировать').nth(1).click()
    await page.mouse.move(...point(224,288));await page.mouse.down()
    await page.mouse.move(...point(330,300),{steps:4});await page.mouse.up()
    a.equal(await page.evaluate(()=>window.world.nodes[window.selection].address.x),224)
    await button('Открыть область').click()
    await page.mouse.click(...point(900,550))
    await button('Подготовить кадр для экрана игроков').click()
    a.notDeepEqual(await page.evaluate(()=>window.read(900,550)),[1200,800,13,19,27,255])
    await button('Разместить объект').click()
    await page.mouse.click(...point(320,200))
    await page.locator('.cv-popup input').fill('Проверка')
    await page.locator('.cv-popup button').filter({hasText:'Метка'}).click()
    await page.waitForFunction(()=>window.world.nodes[window.selection]?.name==='Проверка')
    a.equal(await page.evaluate(()=>window.view.tool),'place')
    await page.evaluate(()=>window.card())
    await page.waitForSelector('[data-canvas="card"] canvas')
    const cardBox=await page.locator('.cv-board').boundingBox()
    const mid=[cardBox.x+cardBox.width/2,cardBox.y+cardBox.height/2]
    await page.mouse.move(...mid);await page.mouse.down()
    await page.mouse.move(mid[0]+22,mid[1],{steps:4});await page.mouse.up()
    await page.waitForFunction(()=>Object.values(window.world.nodes).some(e=>e.kind==='card'&&e.canvas.layers.some(l=>l.x>70)))
    await page.locator('textarea').fill('Новая подсказка')
    await page.locator('textarea').blur()
    await page.waitForFunction(()=>Object.values(window.world.nodes).some(e=>e.kind==='card'&&e.canvas.layers.some(l=>l.text==='Новая подсказка')))
    await button('Экспорт PNG').click()
    await page.waitForFunction(()=>!!window.png)
    a.deepEqual(await page.evaluate(()=>window.read(44,44)),[720,960,243,230,200,255])

    await page.locator('select[aria-label="Карточка"]').selectOption({index:1})
    a.ok(await button('Подготовить кадр для экрана игроков').isDisabled())
    await page.setViewportSize({width:330,height:450})
    a.equal(await page.evaluate(()=>document.body.scrollWidth),330)
    a.deepEqual(errors,[])
  } catch(error) {
    const board=await page.locator('#root').innerText().catch(()=>'')
    t.diagnostic(JSON.stringify({errors,board:board.slice(0,400)}))
    throw error
  }
})

test('Публичный состав не содержит личные линии, скрытые имена и фон другой карты в карточке',()=>{
  const {w,map,hero,img}=board()
  map.canvas.ink=[{points:[[1,2],[3,4]],visible:false},{points:[[22,18],[24,20]],visible:true}]
  a.equal(mapScene(w,map,false).ink.length,2)
  a.deepEqual(mapScene(w,map,true).ink,[map.canvas.ink[1]])
  img.visible=true
  const card=entity('card','Кадр',{visible:true,canvas:makeCard('Слой','Второй',img.id)})
  card.canvas.link=hero.id
  card.canvas.layers[0].binding='name'
  const safe=cardScene(w,card,true)
  a.equal(safe.layers[0].text,hero.name)
  a.equal(safe.layers.some(l=>l.kind==='image'),false)
  hero.visible=false
  a.equal(cardScene(w,card,true).layers.length,1)
  card.canvas.recipient=hero.id
  a.throws(()=>cardScene(w,card,true))
})
