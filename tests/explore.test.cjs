const { test } = require('node:test')
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const cytoscape = require('cytoscape')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const { outputFiles } = buildSync({
  stdin: { contents: `
    export * from './src/explore/data'
    export * from './src/explore/islands'
    export * from './src/explore/sync'
    export * from './src/domain/project'
  `, resolveDir: root }, bundle: true, write: false, format: 'cjs', packages: 'external', platform: 'node'
})
const api = {}
new Function('module', 'require', outputFiles[0].text)(api, require)
const { componentsOf, subgraph, place, topology, filterNodes, references, resolveRef, entity, newProject, commit, delta } = api.exports

test('AC-06 · мост, параллельная связь, разрыв, отдельная выборка и независимая геометрия', () => {
  const nodes = Array.from({length:14}, (_,i) => entity('person', '№'+i, {id: 'n'+i}))
  const edge = (a,b,key) => ({id:key, from:'n'+a, to:'n'+b, directed:true, label:'знает'})
  const edges = nodes.flatMap((_,i) => [0,3,13].includes(i) ? [] : [edge(i,i-1,'e'+i)])
  const cy = cytoscape({ headless:true, elements:topology(nodes, edges) })
  const sizes = () => componentsOf(cy.elements()).map(c => c.nodes().size())
  assert.deepEqual(sizes(), [10,3,1])
  const first = componentsOf(cy.elements())
  place(first)
  assert.equal(new Set(cy.nodes().map(n => JSON.stringify(n.position()))).size,14)
  const original = {...cy.$id('n2').position()}
  cy.add(topology(nodes,[edge(2,3,'bridge'),edge(3,2,'back')]).slice(nodes.length))
  assert.deepEqual(sizes(), [13,1])
  assert.deepEqual(componentsOf(subgraph(cy,new Set(['n0','n1','n3','n4']))).map(c=>c.nodes().size()),[2,2])
  cy.$id('bridge').remove()
  assert.deepEqual(sizes(), [13,1])
  cy.$id('back').remove()
  assert.deepEqual(sizes(), [10,3,1])
  place(componentsOf(cy.elements()), { n2:{ x:151, y:203 } })
  assert.notDeepEqual(cy.$id('n2').position(), original)
  assert.equal(nodes[2].address, null)
  cy.destroy()
})

test('UI-07,09,11 · две ссылки, две выборки, перенос предмета и динамический слот', () => {
  const g = entity('person','Медовар',{tags:['Свидетель','Лагерь']})
  const blade = entity('item','Клинок',{address:{owner:g.id,slot:'рука'}})
  const note = entity('note','Беседа',{doc:{type:'doc',content:[{type:'paragraph',content:[
    {type:'entityRef',attrs:{target:g.id}}, {type:'entityRef',attrs:{target:g.id}},
    {type:'text',text:'Вересковый мёд'}
  ]}]}})
  let p = commit(newProject(), {type:'batch', commands:[...[g,blade,note].map(node=>({type:'create',node})),
    {type:'folder',folder:{id:'a',name:'A',parent:''}}, {type:'folder',folder:{id:'b',name:'B',parent:'a'}},
    {type:'file',link:{id:'one',target:g.id,parent:'a'}}, {type:'file',link:{id:'two',target:g.id,parent:'b'}}]})
  p = commit(p,{type:'unfile',id:'one'})
  assert.equal(p.world.links.length,1)
  assert.equal(p.world.edges.length,0)
  assert.deepEqual(filterNodes(p.world,{query:'МЕДОВ',tags:['Свидетель','Лагерь'],folder:'a'}).map(n=>n.id),[g.id])
  assert.deepEqual(filterNodes(p.world,{query:'вереск мед'}).map(n=>n.id),[note.id])
  assert.deepEqual([...references(note.doc)],[g.id])
  assert.equal(resolveRef(p.world,g.id,'рука').id,blade.id)
  p = commit(p,{type:'move',ids:[blade.id],to:null})
  assert.equal(resolveRef(p.world,g.id,'рука'),undefined)
  assert.equal(resolveRef(p.world,blade.id).id,blade.id)
})

test('AC-03 · транзакция отображает курсор при вставках и повторяющемся тексте', () => {
  const { Schema } = require('@tiptap/pm/model')
  const { EditorState, TextSelection } = require('@tiptap/pm/state')
  const schema = new Schema({nodes:{doc:{content:'paragraph+'},paragraph:{content:'text*'},text:{}}})
  const doc = text => schema.node('doc',null,[schema.node('paragraph',null,schema.text(text))])
  const before = doc('дом дом')
  const state = EditorState.create({doc:before,selection:TextSelection.create(before,6)})
  assert.equal(delta(state,before),null)
  for(const text of ['дом', 'дом дом дом', 'тут дом дом', 'дальше']) {
    const tr=delta(state,doc(text))
    assert.equal(tr.doc.textContent,text)
    if(text.startsWith('тут'))assert.equal(tr.selection.head,10)
  }
})

// Opt-in browser integration. The real main-process persistence is exercised by
// the Electron smoke suite. Here the host only acknowledges saves in memory.
test('AC-03,08 · два Полотна, Дерево, Библиотека и Паутина в Chromium', {
  skip: !process.env.GMS_TEST_BROWSER, timeout: 90000
}, async t => {
  const files = buildSync({
    stdin: { contents:`
      import React from 'react'
      import {createRoot} from 'react-dom/client'
      import {studio, useStudio} from './src/studio'
      import {TreeEditor, LibraryEditor, GraphEditor, NoteEditor} from './src/explore'
      import {demo} from './src/demo'
      async function main() {
        studio.info={id:'a',revision:1}
        studio.project=await demo(async(name,bytes)=>({key:'a'.repeat(64),mime:'image/png',name,size:bytes.length}))
        window.studio=studio
        function App(){
          const s=useStudio()
          return [NoteEditor,NoteEditor,TreeEditor,LibraryEditor,GraphEditor,LibraryEditor].map((Editor,i)=>
            <Editor key={i} {...s.panel('p'+i)}/>)
        }
        createRoot(document.querySelector('#root')).render(<App/>)
      }
      window.demoReady=main()
    `, resolveDir: root, loader:'tsx'}, bundle:true, jsx:'automatic', write:false, outdir:'test-bundle', define:{'process.env.NODE_ENV':'"production"'}
  }).outputFiles
  const browser = await require('playwright-core').chromium.launch({executablePath:process.env.GMS_TEST_BROWSER,headless:true})
  t.after(() => browser.close())
  const page = await browser.newPage({viewport:{width:1400,height:970}})
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', e=>{errors.push(String(e));console.log(e.stack)})
  page.on('console', m=>{if(m.type()==='error')console.log(m.text().slice(0,220))})
  await page.route('https://test.invalid/**', r=>r.fulfill({contentType:'text/html',body:`
    <!doctype html><meta charset="utf-8"><style>
    :root{--panel:#20262f;--line:#353f4d;--text:#e4e9f0;--muted:#96a4b7;--accent:#5fd4bf;--bg:#161b22}
    body{margin:0;font:12px sans-serif}button,select,input{color:inherit;background:#262e37;border:1px solid #495968;border-radius:3px}
    #root{display:grid;grid-template-columns:550px 550px 300px;grid-template-rows:480px 480px}
    </style><div id="root"></div>`}))
  await page.goto('https://test.invalid/')
  await page.evaluate(()=>window.host={save:async()=>1,media:()=> 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='})
  await page.addStyleTag({content:files.find(f=>f.path.endsWith('.css')).text})
  await page.addScriptTag({content:files.find(f=>f.path.endsWith('.js')).text})
  await page.evaluate(()=>window.demoReady)
  const notes=page.locator('.ex-note .tiptap')
  await notes.first().waitFor()
  assert.equal(await notes.nth(1).getAttribute('contenteditable'),'false')
  const start=await notes.first().textContent()
  await notes.first().click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.insertText('Начало ')
  assert.ok((await notes.nth(1).textContent()).includes('Начало '))
  const cursor=()=>page.evaluate(()=>window.studio.panel('p0').view.cursor)
  const saved=await cursor()
  await page.evaluate(()=>{const s=window.studio;s.patch(s.project.workspace.selected,{name:'Другое имя'})})
  assert.deepEqual(await cursor(),saved)
  await page.getByText('Взять управление').click()
  await page.waitForFunction(()=>document.activeElement===document.querySelectorAll('.ex-note .tiptap')[1])
  assert.equal(await notes.first().getAttribute('contenteditable'),'false')
  await page.keyboard.press('Control+z')
  assert.ok((await notes.first().textContent()).includes('Начало '))
  await page.keyboard.insertText('Ещё ')
  assert.ok((await notes.first().textContent()).includes('Ещё '))
  await page.keyboard.press('Control+z')
  assert.ok(!(await notes.first().textContent()).includes('Ещё '))
  assert.notEqual(start,await notes.first().textContent())
  const search=page.locator('.ex-library input[type=search]')
  await search.first().fill('Бен')
  assert.equal(await search.last().inputValue(),'')
  await page.locator('.ex-tree input[type=search]').fill('Бен')
  assert.ok(await page.locator('.ex-row').count()>=1)
  await page.locator('.ex-graph canvas').first().waitFor({state:'attached'})
  assert.ok((await page.locator('.ex-graph .ex-status').innerText()).includes('Острова'))
  // Drag a real tree entry onto the active writer. Both editors must receive
  // one occurrence and changing a property must not insert another one.
  const countRefs=()=>notes.nth(1).locator('.ex-chip').count()
  const before=await countRefs()
  await page.locator('.ex-row').filter({hasText:/^Бен$/}).dragTo(notes.nth(1), {targetPosition:{x:65,y:24}})
  assert.equal(await countRefs(),before+1)
  assert.equal(await notes.first().locator('.ex-chip').count(),before+1)
  await page.locator('.ex-note [title="Создать из выделения"]').click()
  await page.locator('.ex-note .ex-fly input').fill('Очевидец')
  await page.locator('.ex-note .ex-fly input').press('Enter')
  assert.ok(await page.evaluate(()=>Object.values(window.studio.project.world.nodes).some(n=>n.name==='Очевидец')))
  assert.equal(await countRefs(),before+2)
  await page.locator('.ex-row').filter({hasText:/Бен · портрет/}).dragTo(notes.nth(1), {targetPosition:{x:80,y:50}})
  await notes.nth(1).locator('.ex-picture img').waitFor()
  assert.equal(await notes.first().locator('.ex-picture img').count(),1)
  const picture=await page.evaluate(()=>Object.values(window.studio.project.world.nodes).find(n=>n.name==='Утро в лагере').doc.content.find(n=>n.type==='image'))
  assert.deepEqual(Object.keys(picture.attrs),['assetId'])
  const graph=page.locator('.ex-graph')
  const nEdges=()=>page.evaluate(()=>window.studio.project.world.edges.length)
  const prior=await nEdges()
  await graph.getByText('Связать',{exact:true}).click()
  await graph.locator('[title="Цель связи"]').selectOption({index:1})
  await graph.locator('input[aria-label="Роль связи"]').fill('Видел')
  await graph.getByText('Создать',{exact:true}).click()
  assert.equal(await nEdges(),prior+1)
  await graph.locator('[title="Приблизить"]').click()
  await page.waitForFunction(()=>window.studio.panel('p4').view.camera?.zoom>0)
  assert.deepEqual(errors,[])
})

test('UI-10 · повторяющиеся символы в разных схемах требуют фактического шага, а не текстового сравнения', () => {
  const { Schema } = require('@tiptap/pm/model')
  const { EditorState, TextSelection } = require('@tiptap/pm/state')
  function editor() {
    const schema = new Schema({nodes:{doc:{content:'paragraph+'},paragraph:{content:'text*'},text:{}}})
    const doc = schema.node('doc',null,[schema.node('paragraph',null,schema.text('аааа'))])
    const peer = { schema, state:EditorState.create({doc,selection:TextSelection.create(doc,3)}),
      setEditable(){},view:{updateState(s){peer.state=s},dispatch(tr){
        assert.equal(tr.getMeta('addToHistory'),false)
        assert.equal(tr.getMeta('preventUpdate'),true)
        peer.state=peer.state.apply(tr)
      }}
    }
    return peer
  }
  const a=editor(),b=editor()
  const offA=api.exports.register('p:doc',a,()=>{})
  const offB=api.exports.register('p:doc',b,()=>{})
  const tr=a.state.tr.insertText('а',1)
  a.state=a.state.apply(tr)
  api.exports.broadcast('p:doc',a,[tr])
  assert.equal(b.state.doc.textContent,'ааааа')
  assert.equal(b.state.selection.head,4)
  a.view.composing=true
  assert.equal(api.exports.take('p:doc',b),false)
  a.view.composing=false
  assert.equal(api.exports.take('p:doc',b),true)
  offA();offB()
  assert.equal(api.exports.owns('p:doc',b),false)
})
