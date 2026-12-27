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

test('Independent copies keep resource bindings; object deletion is spatially atomic and undoable', async () => {
  const { duplicateObject, deleteObject, canRemoveNode } = await import('../modules/map/src/world.mjs')
  const { duplicateMap, deleteMap, party, edit } = await import('../modules/map/src/space.mjs')
  const { store } = await openProject(blank())
  const map = Object.keys(state(store).maps)[0]
  const id = create(store,map,{x:10,y:8},'Сова')
  addResource(store,[id],'Запас',10,map)
  edit(store,map,'public',m=>{m.public = m.tokens[id].public = true})
  const actor = duplicateObject(store,id,map)
  const token = state(store).maps[map].tokens[actor]
  assert.equal(token.public,false)
  const resource = store.get('nodes',actor).blocks.find(isResource)
  assert.deepEqual(token.override.fields,[resource.id+'/hp'])
  adjustResource(store,actor,resource.id,-2)
  assert.equal(byKey(store.get('nodes',id).blocks.find(isResource),'hp').value,10)
  const copy = duplicateMap(store,map)
  assert.equal(state(store).maps[copy].public,false)
  party(store,[actor],'Птицы')
  assert.equal(canRemoveNode(store,actor),false)
  assert.throws(()=>deleteObject(store,'gms-map-project'))
  deleteObject(store,actor)
  assert.ok(!store.get('nodes',actor))
  assert.ok(!Object.values(state(store).maps).some(m=>m.tokens[actor]))
  assert.deepEqual(state(store).parties,{})
  await openProject(pack(store))
  store.undo('data','nexus')
  assert.ok(state(store).maps[copy].tokens[actor])
  deleteMap(store,copy)
  assert.throws(()=>deleteMap(store,map))
  await openProject(pack(store))
})

test('Scenario preserves node links in a copy and cannot delete the last scene', async () => {
  const { store, data } = await openProject(blank())
  const world = scenarioWorld(store,{canRead:n=>n.id!=='gms-map-project'})
  const map = Object.keys(state(store).maps)[0]
  const target = create(store,map,{x:10,y:8},'Сова')
  const { piece, mention } = await import('../modules/scenario/src/index.mjs')
  const id = world.create('Глава', {type:'doc',content:[piece('text',[{type:'paragraph',content:[mention('node',target)]}])]})
  const copy = world.duplicate(id)
  const link = key => world.read(key).content[0].content[0].content[0].attrs
  assert.equal(link(copy).target,target)
  assert.notEqual(link(copy).id,link(id).id)
  world.remove(id)
  world.remove(copy)
  assert.throws(()=>world.remove(data.first))
})

test('Undo in the card editor cannot leave a new map party pointing to a missing object', async () => {
  const { store } = await openProject(blank())
  const { newNode } = await import('../modules/map/src/world.mjs')
  const { party } = await import('../modules/map/src/space.mjs')
  const node = newNode('Мира')
  store.dispatch('node.create', { node })
  party(store, [node.id], 'Стража')
  assert.throws(() => store.undo('data', 'nexus'), /связи объектов карты/)
  await openProject(pack(store))
  store.undo('data', 'map')
  store.undo('data', 'nexus')
  assert.equal(store.get('nodes', node.id), undefined)
  await openProject(pack(store))
})
