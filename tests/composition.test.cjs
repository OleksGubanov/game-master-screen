const {test}=require('node:test'),a=require('node:assert/strict')
const {entity,newProject,commit,validateProject,undo,redo}=require('../dist/test/domain.cjs')
const hero=entity('person','Тест'),key='Счёт'
const seed=commit(newProject(),{type:'batch',commands:[{type:'create',node:hero},{type:'schema',key,kind:'number'}]})
const view=blocks=>({type:'sheet',sheet:{id:'custom',surface:'deck',name:'Пустой',keys:[],blocks}})
const value=v=>({type:'value',id:hero.id,field:key,value:v})
const read=p=>validateProject(JSON.parse(JSON.stringify(p)))
test('Мир не зависит от блока. Два представления используют одно поле',()=>{
 const block={id:'b',type:'counter',source:'fixed',target:hero.id,field:key}
 let p=commit(seed,view([{id:'g',type:'group'},{...block,parent:'g'}]))
 p=commit(p,{type:'sheet',sheet:{...view([block]).sheet,id:'second',surface:'sheet'}})
 p=commit(p,value(7))
 p=read(commit(p,view([])))
 a.equal(p.world.nodes[hero.id].fields[key],7)
 a.equal(undo(p).world.sheets.find(x=>x.id==='custom').blocks.length,2)
 a.deepEqual(read(redo(undo(p))).world,p.world)
 a.equal(commit(p,value(null)).world.nodes[hero.id].fields[key],undefined)
 a.throws(()=>commit(p,value('7')))
})
test('Отклоняются цикл, повтор, скрипт, потерянная цель и несовместимая схема',()=>{
 const g={id:'g',type:'group'}
 for(const blocks of [[g,g],[{...g,parent:'g'}],[{...g,type:'script'}],[{...g,target:'absent'}],[{...g,type:'flag',field:key}]]){
   a.throws(()=>commit(seed,view(blocks)))
   const corrupted=structuredClone(seed)
   corrupted.base.sheets[0].blocks=blocks
   a.throws(()=>read(corrupted))
 }
 a.throws(()=>commit(seed,{type:'batch',commands:[value(5),view([g,g])]}))
 a.equal(seed.world.nodes[hero.id].fields[key],undefined)
})
test('Проверка состояния экземпляров и границы длины журнала',()=>{
 const p=read(commit(seed,value(5),'Я'.repeat(900)))
 a.equal(p.ops.at(-1).label.length,500)
 for(const entry of [{shelves:[null]},{playlists:[{id:'broken',items:1}]},{selection:'all'},{roles:[]}]){
  a.throws(()=>read({...p,workspace:{...p.workspace,views:{panel:entry}}}))
 }
})
