import assert from 'node:assert/strict'
import test from 'node:test'
import {blank, openProject, writer} from '../desktop/project.mjs'
import {project, pack, state, create, addResource, adjustResource, move} from '../modules/map/src/index.mjs'
import {fieldBlock, address} from '../modules/map/src/world.mjs'
import {scenarioWorld} from '../modules/scenario/src/index.mjs'
import {byKey, isResource, resourceInstance, add} from '../modules/object-cards/core.mjs'

test('U04 Selective travel preserves newer independent facts and refuses conflicting edits',async()=>{
 const {store:s}=await openProject(blank())
 const key=Object.keys(state(s).maps)[0],id=create(s,key,{x:1,y:1},'One')
 const w=scenarioWorld(s)
 const read=()=>address(s.get('nodes',id)).x
 move(s,key,[id],{x:4,y:5})
 w.update(id,{summary:'after move'})
 s.undo('data','map')
 assert.equal(read(),1)
 w.update(id,{name:'Two'})
 s.redo('data','map')
 assert.equal(read(),4)
 const fact=w.resolve({kind:'node',target:id})
 assert.equal(fact.name,'Two')
 assert.equal(fact.summary,'after move')
 assert.equal(s.undo('data','typo'),undefined)
 s.undo('data','map')
 const before=s.snapshot()
 assert.throws(()=>s.undo('data','map'))
 assert.deepEqual(s.snapshot(),before)
})

test('U03 A repeated definition cannot select the first meter by accident',()=>{
 const s=project('Test'),key=Object.keys(state(s).maps)[0],id=create(s,key,{x:2,y:3},'One')
 const def=addResource(s,[id],'A',10,key)
 const original=fieldBlock(s.get('nodes',id),def)
 const extra=resourceInstance(original,2,'Second')
 s.transact('card.repeat',tx=>add(tx.edit('nodes',id),extra))
 const meters=()=>s.get('nodes',id).blocks.filter(isResource)
 const [a,b]=meters()
 assert.notEqual(a.id,b.id)
 assert.equal(fieldBlock(s.get('nodes',id),def),undefined)
 assert.throws(()=>adjustResource(s,id,def,-3))
 adjustResource(s,id,b.id,-3)
 assert.deepEqual(meters().map(b=>byKey(b,'hp').value),[10,7])
 assert.deepEqual(state(s).maps[key].tokens[id].override.fields,[a.id+'/hp'])
})

test('U05 U08 Safe missing target, old formats staged, malformed imports rejected without mutation',async()=>{
 const old=pack(project('Original')),copy=structuredClone(old)
 for(const format of [1,2]){
  const {store,data}=await openProject({...old,format})
  assert.equal(store.projectId,old.world.projectId)
  assert.ok(data.first)
  const w=scenarioWorld(store)
  assert.equal(w.resolve({kind:'node',target:'missing'}),undefined)
  assert.throws(()=>w.open({kind:'node',target:'missing'}),/недоступен/)
 }
 assert.deepEqual(old,copy)
 for(const mutate of [d=>d.version=100,d=>d.layout.areas[0].content='alien',
  d=>d.map.world.nodes['gms-map-project'].secret=false,d=>d.show.scenes=[],
  d=>d.scenario={story:{target:42}},d=>d.assets.names={'constructor':'bad'},
  d=>d.preferences={version:1,entries:[['elsewhere','x']]},
  d=>d.map.workspace.contexts={atlas:{draft:{}}},d=>d.map.files.x='https://external']){
  const invalid=blank()
  mutate(invalid)
  await assert.rejects(openProject(invalid))
 }
})

test('U08 Refused write retains previous record, queued versions drain before replacement',async()=>{
 let data=0,committed=0,rev=0,fail=true,release
 const history=[],messages=[]
 const wait=new Promise(r=>release=r)
 const io=writer({revision:0,capture:()=>data,status:s=>messages.push(s),write:async(_,next,expected)=>{
  assert.equal(expected,rev)
  if(fail)throw Error('disk full')
  await wait
  committed=next
  history.push(next)
  return ++rev
 }})
 data++
 io.changed()
 await assert.rejects(io.flush(),/disk full/)
 assert.equal(committed,0)
 assert.equal(io.busy,true)
 fail=false
 const pending=io.flush()
 assert.equal(messages.at(-1),'Запись…')
 data++
 io.changed()
 const next=io.replace(3)
 await assert.rejects(io.replace(4))
 release()
 await Promise.all([next,pending])
 assert.deepEqual(history,[1,2,3])
 assert.equal(committed,3)
})
