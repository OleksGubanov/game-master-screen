const {test}=require('node:test'),a=require('node:assert/strict')
const {entity,newProject,commit,validateProject,checkout,undo,redo,snapshot,changeMode,meeting}=require('../dist/test/domain.cjs')
const fresh=(...nodes)=>commit(newProject(),{type:'batch',commands:nodes.map(node=>({type:'create',node}))})
const hero=entity('person','Марк'),sword=entity('item','Меч'),bag=entity('item','Сумка')
const hit={type:'hp',id:hero.id,delta:-7}
const move=(item,to,via)=>({type:'move',ids:[item.id],to,via})
const reload=p=>validateProject(JSON.parse(JSON.stringify(p)))
test('хронология не обрезает старое продолжение, откат не трогает черновик',()=>{
 let p=fresh(hero);p.drafts.text='ещё не факт'
 const old=commit(p,hit)
 a.equal(redo(undo(old)).world.nodes[hero.id].hp,3)
 const b=reload(commit(undo(old),{...hit,delta:14}))
 a.equal(b.branches.length,2);a.equal(b.world.nodes[hero.id].hp,24)
 const restored=checkout(b,old.head,old.active)
 a.equal(restored.world.nodes[hero.id].hp,3);a.equal(restored.drafts.text,p.drafts.text)
 a.equal(reload(commit(restored,hit)).branches.length,2)
})
test('слепок на границе, встреча отменена, факты и номер сохранены',()=>{
 let p=meeting(fresh(hero),'open');a.equal(p.shots.length,1)
 a.equal(snapshot(p,'дубль').shots.length,1)
 p=meeting(commit(p,hit),'cancelled')
 a.equal(p.shots.length,2);a.equal(p.world.nodes[hero.id].hp,3)
 a.equal(reload(meeting(p,'open')).sessions[1].n,2)
 a.equal(changeMode(newProject(),'play').shots.length,0)
})
test('инвентарь и экипировка атомарны при цикле и занятом слоте',()=>{
 const slot={owner:hero.id,slot:'рука'}
 const p=commit(fresh(hero,sword,bag),move(sword,slot))
 a.throws(()=>commit(p,{type:'batch',commands:[hit,move(bag,slot)]}),/занят/)
 a.equal(p.world.nodes[hero.id].hp,10)
 const b=commit(p,move(bag,{owner:sword.id}))
 a.throws(()=>commit(b,move(sword,{owner:bag.id})),/вложенность/)
 a.equal(reload(b).world.nodes[sword.id].address.owner,hero.id)
})
test('отказ дубликата, чужого пути, неверного результата, цикла и отсутствующей цели',()=>{
 for(const mutate of [
 p=>p.ops.push({...p.ops[1]}),p=>p.ops[0].command.path=['workspace','selected'],
 p=>p.world.nodes[hero.id].hp++,p=>p.ops[0].prev=p.ops[1].id,
 p=>p.ops[1].command.id='other',p=>p.shots.push({})]){
  const p=structuredClone(commit(fresh(hero),hit));mutate(p);a.throws(()=>validateProject(p))
 }
})
test('разделение отряда, открытый и закрытый проход, границы зоны',()=>{
 const x=entity('zone','Холм'),y=entity('zone','Луг'),start={zone:x.id,x:55,y:56}
 x.canvas.portals.push({id:'door',name:'Ворота',x:200,y:100,to:y.id,tx:120,ty:95,open:false,visible:true,discovered:true})
 const p=fresh(x,y,{...hero,address:start},{...bag,address:start})
 const to={zone:y.id,x:120,y:95}
 a.throws(()=>commit(p,move(hero,to,'door')),/закрыт/)
 const canvas=structuredClone(x.canvas);canvas.portals[0].open=true
 const q=commit(p,{type:'patch',id:x.id,patch:{canvas}})
 const r=reload(commit(q,move(hero,to,'door')))
 a.deepEqual(r.world.nodes[hero.id].address,to);a.deepEqual(r.world.nodes[bag.id].address,start)
 a.throws(()=>commit(r,move(hero,{...to,x:0})))
})
