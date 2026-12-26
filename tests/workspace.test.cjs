const {test}=require('node:test')
const assert=require('node:assert/strict')
const {restore,copyViews}=require('../dist/test/layout.cjs')
const {available,register}=require('../dist/test/contract.cjs')
const original=require('./fixtures/workspace-02.json')
const allowed=new Set(Object.values(original.panels).map(p=>p.params.editor))
const load=(raw=original,parents=[])=>restore(raw,allowed,parents)
const first=Object.keys(original.panels)[0]
const leaf=obj=>obj.grid.root.data[0].data[0].data[0].data

test('0.2 → 0.3 · все ссылки на старые представления и активные вкладки остаются на месте',()=>{
 const layout=load()
 assert.deepEqual(layout.grid,original.grid)
 for(const [k,p] of Object.entries(layout.panels)){
   assert.equal(p.params.instance,k)
   assert.equal(p.params.editor,original.panels[k].params.editor)
   assert.equal(original.panels[k].params.instance,undefined)
 }
 const group=leaf(layout).id
 assert.deepEqual(load({...layout,folded:['lost',group,group]}).folded,[group])
})
test('Неполное дерево, повторная вкладка, цикл, чужой компонент и неизвестный тип отклоняются',()=>{
 for(const edit of [
  l=>{l.grid.width=null},l=>{l.grid.root.size=-1},
  l=>{leaf(l).views.push(first)},l=>{leaf(l).activeView='missing'},
  l=>{delete l.panels[first]},l=>{l.panels[first].params.editor='unknown'},
  l=>{l.panels[first].contentComponent='other'},l=>{l.popoutGroups=[{}]},
  l=>{l.floatingGroups=[{}]},l=>{l.panels[first].params.instance='constructor'},
 ]){
  const x=structuredClone(original)
  edit(x)
  assert.throws(()=>load(x))
 }
 assert.throws(()=>load(original,[first]))
 assert.throws(()=>load(original,Array.from({length:17},(_,i)=>String(i))))
})
test('Копия получает другие идентификаторы до листьев, сохраняя привязки, размеры и свёрнутые группы',()=>{
 const root=load(),id=leaf(root).activeView
 root.folded=[leaf(root).id]
 const leafLayout=load()
 for(const p of Object.values(leafLayout.panels))p.params.instance='nested-'+p.params.instance
 const views={parent:{target:'unit',docks:{children:root}},[id]:{docks:{inside:leafLayout}},['nested-'+id]:{label:'Ресурс',target:'unit'}}
 const {instance,copied}=copyViews('parent',views,(_,v)=>v,'deck')
 const one=copied[instance].docks.children
 assert.deepEqual(one.folded,root.folded)
 assert.deepEqual(load(one).grid,one.grid)
 const frame=leaf(one).activeView,panel=one.panels[frame]
 assert.notEqual(frame,id);assert.notEqual(frame,panel.params.instance)
 const next=copied[panel.params.instance].docks.inside
 const final=copied[next.panels[leaf(next).activeView].params.instance]
 assert.equal(final.target,'unit');final.label='Изменено'
 assert.equal(views['nested-'+id].label,'Ресурс')
 assert.equal(leaf(root).activeView,id)
 root.panels[id].params.instance='parent'
 assert.throws(()=>copyViews('parent',views,(_,v)=>v,'deck'))
})
test('Реестр фильтрует по глубине и контексту и исключает конфликт идентификаторов',()=>{
 const any={id:'clock',levels:['root','nested'],scopes:['desk','map']}
 const local={id:'stage',levels:['nested'],scopes:['map']}
 const reg=register([any,local])
 assert.deepEqual(available(reg,'desk',2),[any])
 assert.deepEqual(available(reg,'map',2),[any])
 assert.deepEqual(available(reg,'map',4),[any,local])
 assert.deepEqual(available(reg,'composition',4),[])
 assert.throws(()=>register([any,any]))
})

const {withSavedLists,savedLists}=require('../dist/test/domain.cjs')
test('Плейлисты и сохранённые коллекции восстанавливаются отдельно от геометрии и текущего фильтра',()=>{
 const lists=[{id:'music',name:'Встреча',items:['one','two']}]
 const shelves=[{id:'a',name:'Локации',filters:{query:'гора'},compact:false,sort:'name'}]
 const views={old1:{playlists:lists,playlist:'music'},old2:{shelves,filters:{query:'другое'},libScroll:11}}
 const next=withSavedLists(views)
 assert.deepEqual(next[savedLists],{playlists:lists,shelves})
 assert.deepEqual(withSavedLists(next),next)
 next[savedLists].playlists[0].items.pop()
 assert.equal(lists[0].items.length,2)
 assert.deepEqual(Object.keys(views),['old1','old2'])
})
test('Не угадывать источник из нескольких панелей и не возвращать удалённые списки',()=>{
 const a={playlists:[{id:'a',name:'А',items:[]}]},b={playlists:[{id:'b',name:'Б',items:[]}]}
 const views={a,b}
 assert.equal(withSavedLists(views),views)
 assert.deepEqual(withSavedLists({a,[savedLists]:{playlists:[]}})[savedLists].playlists,[])
})
