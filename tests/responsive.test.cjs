const test=require('node:test'),a=require('node:assert/strict')
const {buildSync}=require('esbuild')
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path')
test('Все зарегистрированные редакторы · размеры контейнеров, полный каталог, возврат к исходным пикселям', {
 skip: !process.env.GMS_TEST_BROWSER,timeout:120000
},async t=>{
 const files=buildSync({stdin:{contents:`
 import './src/style.css'
 import {createRoot} from 'react-dom/client'
 import {studio as s,useStudio} from './src/studio'
 import {editors,names} from './src/ui/workbench'
 import {catalog,fieldTypes} from './src/composition/model'
 import {newProject,entity} from './src/domain/project'
 import {makeMap} from './src/canvas/model'
 s.info={id:'local',revision:1}
 const p=s.project=newProject(),w=p.world
 const hero=entity('person','Искатель'+'ОченьДлинноеИмя'.repeat(10))
 const zone=entity('zone','Зона')
 const map=entity('map','Карта',{canvas:makeMap(zone.id)})
 const asset=entity('asset','Портрет',{file:{mime:'image/png',key:'a'.repeat(64),name:'test.png',size:1}})
 hero.image=asset.id
 hero.address={zone:zone.id,x:100,y:120}
 for(const n of [hero,zone,map,entity('note','Текст'),entity('card','Письмо'),asset])w.nodes[n.id]=n
 p.workspace.selected=hero.id
 w.schemas={number:'number',string:'string',boolean:'boolean'}
 w.sheets[1].blocks=Object.keys(catalog).map(type=>({type,id:type,field:fieldTypes(type)}))
 for(let i=0;i<32;i++)w.sheets[1].blocks.push({type:'counter',id:'more'+i,field:'number'})
 window.count=w.sheets[1].blocks.length;window.registered=names.length
 window.studio=s
 function Test(){useStudio();return names.map(k=>{
 const Editor=editors[k][2]
 return <div key={k} data-editor={k} className="editor"><Editor {...s.panel('instance-'+k)}/></div>
 })}
 createRoot(document.querySelector('#root')).render(<Test/>)
 `,resolveDir:process.cwd(),loader:'tsx'},bundle:true,outdir:'test-ui',jsx:'automatic',write:false,define:{'process.env.NODE_ENV':'"production"'}}).outputFiles
 const browser=await chromium.launch({executablePath:process.env.GMS_TEST_BROWSER,headless:true})
 t.after(()=>browser.close())
 const page=await browser.newPage({viewport:{width:1440,height:920}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await page.route('https://gms.invalid/**',r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><meta charset="utf-8"><div id="root"></div>'}))
 await page.goto('https://gms.invalid/')
 await page.evaluate(()=>{
  const c=document.createElement('canvas');c.width=80;c.height=350
  window.host={displays:async()=>[],save:async()=>1,hide:async()=>{},media:()=>c.toDataURL()}
 })
 await page.addStyleTag({content:files.find(f=>f.path.endsWith('css')).text})
 await page.addStyleTag({content:'#root{overflow:auto}.editor{width:var(--w,1000px);height:var(--h,600px)}*{transition:none!important;animation:none!important}'})
 await page.addScriptTag({content:files.find(f=>f.path.endsWith('js')).text})
 await page.waitForFunction(()=>document.querySelectorAll('[data-editor]').length===window.registered&&document.querySelectorAll('[data-editor=deck] article').length===window.count)
 const deck=page.locator('[data-editor=deck]')
 async function resize(w,h){
  const problems=await page.evaluate(async([w,h])=>{
    const root=document.getElementById('root')
    root.style.setProperty('--w',w+'px');root.style.setProperty('--h',h+'px')
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    let issues=[]
    for(const ed of document.querySelectorAll('.editor')){
      const main=ed.firstElementChild
      if(!main||main.clientWidth<1||main.clientHeight<1||main.scrollWidth>main.clientWidth+2)issues.push([ed.dataset.editor,main?.scrollWidth,main?.clientWidth])
      const board=ed.querySelector('.cv-board')
      if(board){
        const a=board.getBoundingClientRect(),b=ed.querySelector('.cv-panel')?.getBoundingClientRect()
        if(a.width<30||a.height<30||b&&a.bottom>b.top+1&&a.right>b.left+1)issues.push(['board',ed.dataset.editor,a.width,a.height])
      }
    }
    for(const el of document.querySelectorAll('.cb-tile')){
      if(el.scrollWidth>el.clientWidth+2)issues.push([el.dataset.kind,el.scrollWidth,el.clientWidth])
    }
    return issues
  },[w,h])
  a.deepEqual(problems,[],'Размер '+w+'×'+h+': '+JSON.stringify(problems))
 }
 await resize(1080,530)
 const shot=async()=>deck.screenshot({animations:'disabled',caret:'hide'})
 const first=await shot()
 for(const [w,h] of [[160,105],[230,440],[385,126],[580,310],[980,155],[1080,530]])await resize(w,h)
 const again=await shot()
 if(process.env.GMS_SCREEN_DIR)fs.writeFileSync(path.join(process.env.GMS_SCREEN_DIR,'composition.png'),again)
 a.ok(first.equals(again),'Возврат к той же ширине меняет изображение Пульта')
 await deck.getByTitle('Настроить',{exact:true}).click()
 await deck.getByPlaceholder('Название представления').fill('Компоновка')
 await deck.getByText('С нуля',{exact:true}).click()
 for(const kind of ['group','counter','health'])await deck.locator('[data-add='+kind+']').click()
 const tile=k=>deck.locator('[data-kind='+k+']')
 await tile('health').getByTitle('Параметры блока').click()
 await tile('counter').locator('button[draggable]').first().dragTo(deck.locator('.cb-drop'))
 await tile('group').locator('[data-kind=counter]').waitFor()
 await tile('group').getByTitle('Дублировать блок').first().click()
 a.equal(await tile('counter').count(),2)
 await tile('group').first().getByTitle('Убрать блок с вложениями').first().click()
 a.equal(await tile('counter').count(),1)
 await tile('health').getByTitle('Параметры блока').click()
 await tile('health').getByLabel('Ширина',{exact:true}).selectOption('4')
 await deck.getByText('Готово',{exact:true}).click()
 a.ok((await tile('health').boundingBox()).width>1000)
 a.deepEqual(errors,[])
})
