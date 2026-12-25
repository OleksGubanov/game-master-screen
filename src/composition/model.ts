import {actionIDs,type Action} from '../domain/actions'
import { z } from 'zod'
import type { Entity, Template, World } from '../domain/types'

// Ordered siblings and explicit parents. Object values never live in the layout.
export const catalog = {
  command:'Команда',group:'Контейнер', heading:'Заголовок', identity:'Имя и роль', photo:'Изображение',
  notes:'Заметки', input:'Поле', flag:'Флажок', counter:'Счётчик', gauge:'Шкала',
  health:'Здоровье', inventory:'Инвентарь', dice:'Проверка', timer:'Таймер',
  members:'Участники', related:'Связи', list:'Коллекция', score:'Итог проверок',
  shortcut:'Быстрый доступ', stars:'Хотбар', audio:'Звук', broadcast:'Экран игроков', log:'Ход игры'
}
export const sources = {
  context:'Объект окна', selection:'Общий выбор', fixed:'Конкретный объект',
  zone:'Зона объекта', scene:'Сцена', adventure:'Приключение', session:'Встреча'
}
export type BlockType = keyof typeof catalog
const ref = z.string().regex(/^[a-zA-Z0-9_-]{1,90}$/).refine(s => !(s in Object.prototype) && s !== 'prototype')
const title = z.string().max(250)
const field = title.min(1).refine(s => !!s.trim() && !(s in Object.prototype) && s !== 'prototype')
export const blockSchema = z.strictObject({
  id:ref, type:z.enum(Object.keys(catalog) as [BlockType,...BlockType[]]),
  parent:ref.optional(), span:z.int().min(1).max(4).optional(), height:z.int().min(0).max(1000).optional(),
  label:title.optional(), compact:z.boolean().optional(),
  source:z.enum(Object.keys(sources) as [keyof typeof sources,...(keyof typeof sources)[]]).optional(),
  action:z.enum(actionIDs as [Action,...Action[]]).optional(),
  target:ref.optional(), field:field.optional(), tag:title.optional(),
  limit:z.int().min(1).max(86400).optional(), step:z.int().min(1).max(10000).optional(),
  modifier:z.int().min(-1000).max(1000).optional()
})
export type Block = z.infer<typeof blockSchema>
export const numeric = new Set<BlockType>(['counter','gauge','timer','score'])
export const fieldTypes = (type:BlockType) => numeric.has(type) ? 'number' : type==='flag' ? 'boolean' : type==='input' ? 'string' : undefined

export function validateBlocks(t:Template,w:World) {
  const blocks=t.blocks??[], map=new Map(blocks.map(b=>[b.id,b]))
  if(map.size!==blocks.length)throw Error('Повтор блока')
  for (const b of blocks) {
    let depth=0
    for(let parent=b.parent;parent;parent=map.get(parent)?.parent) {
      if(++depth>6||map.get(parent)?.type!=='group')throw Error('Проверьте вложенность контейнеров (до 6 уровней)')
    }
    if(b.target&&!w.nodes[b.target])throw Error('Потеряна цель блока')
    const kind=fieldTypes(b.type)
    if(kind&&b.field&&w.schemas[b.field]!==kind)throw Error('Несовместимый тип поля «'+b.field+'»')
  }
}

export function subtree(blocks:Block[],root:string){
  const ids=new Set([root])
  for (const id of ids) for(const b of blocks) if(b.parent===id)ids.add(b.id)
  return ids
}
export function moveBlock(blocks:Block[],id:string,parent?:string,before?:string){
  const b=blocks.find(x=>x.id===id)
  if(!b||id===before||parent&&subtree(blocks,id).has(parent))return blocks
  const rest=blocks.filter(x=>x.id!==id)
  rest.splice(before?rest.findIndex(x=>x.id===before):rest.length,0,{...b,parent})
  return rest
}
export function copyTree(blocks:Block[],root?:string):Block[]{
  const ids=root?subtree(blocks,root):new Set(blocks.map(b=>b.id))
  const remap=new Map(Array.from(ids,k=>[k,crypto.randomUUID()]))
  return blocks.filter(b=>ids.has(b.id)).map(b=>({...b,id:remap.get(b.id)!,parent:b.parent&&(remap.get(b.parent)??b.parent)}))
}
export function resolveTarget(w:World,b:Block,context:string,selected:string,roles:Partial<Record<'scene'|'adventure'|'session',string>>):Entity|undefined{
  const src=b.source??'context'
  if(src==='fixed')return w.nodes[b.target??'']
  if(src==='selection')return w.nodes[selected]
  if(src==='context')return w.nodes[context]
  if(src!=='zone')return w.nodes[roles[src]??'']
  let n:Entity|undefined=w.nodes[context]
  while(n?.address&&'owner'in n.address)n=w.nodes[n.address.owner]
  if(n?.kind==='zone')return n
  if(n?.canvas?.type==='map')return w.nodes[n.canvas.zone]
  if(n?.address&&'zone'in n.address)return w.nodes[n.address.zone]
}
export function collection(w:World,tag?:string) {
  return Object.values(w.nodes).filter(n=>!n.archived&&(!tag||n.tags.includes(tag)))
}
export function tally(items:Entity[],field:string) {
  return items.reduce((sum,n)=>sum+(typeof n.fields[field]==='number'?Number(n.fields[field]):0),0)
}
export function layoutOf(t:Template,w:World):Block[]{
  if(t.blocks)return t.blocks
  // Read Foundation 0.1 without rewriting its base or replayed operations.
  return [{type:'identity',id:'name'},{type:'health',id:'health'},...t.keys.map((field,i)=>({id:'legacy'+i,type:(w.schemas[field]==='number'?'counter':w.schemas[field]==='boolean'?'flag':'input') as BlockType,field}))]
}
export function defaultDeck():Template {
  return {id:'quickDeck',name:'За столом',surface:'deck',keys:[],blocks:[
    {id:'members',type:'members'}, {id:'hp',type:'health'}, {id:'bar',type:'stars'},
    {id:'screen',type:'broadcast'}, {id:'dice',type:'dice'}, {id:'recent',type:'log'}
  ]}
}
