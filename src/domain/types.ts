import type {CanvasData} from "../canvas/model"
import type {JSONContent} from '@tiptap/core'
export type Kind='person'|'item'|'zone'|'map'|'note'|'clue'|'asset'|'card'|'point'|'party'|'group'|'event'|'other'
export const kinds:Record<Kind,string>={person:'Персонаж',item:'Предмет',zone:'Зона',map:'Карта',note:'Полотно',clue:'Улика',asset:'Ресурс',card:'Карточка',point:'Метка',party:'Партия',group:'Отряд',event:'Событие',other:'Объект'}
export type Address={zone:string,x:number,y:number}|{owner:string,slot?:string}|null
export type Scalar=string|number|boolean
export type Entity={
 id:string;kind:Kind;name:string;role:string;category?:string;tags:string[];description:string;fields:Record<string,Scalar>;visible:boolean;address:Address;
 hp:number;maxHp:number;size:number;image?:string;crop?:{x:number;y:number;scale:number};rotation?:number;team?:string;party?:string;archived?:boolean
 file?:{key:string;mime:string;name:string;size:number}
 doc?:JSONContent
 canvas?:CanvasData
}
export type Edge={id:string;from:string;to:string;label:string;directed:boolean}
export type Folder={id:string;name:string;parent:string}
export type Link={id:string;parent:string;target:string}
export type Template={id:string;name:string;keys:string[];surface?:'sheet'|'deck';blocks?:import('../composition/model').Block[]}
export type World={nodes:Record<string,Entity>;edges:Edge[];folders:Folder[];links:Link[];sheets:Template[];schemas:Record<string,'string'|'number'|'boolean'>}
export const id=()=>crypto.randomUUID() as string
export type Command=
 |{type:'create';node:Entity}
 |{type:'patch';id:string;patch:Partial<Entity>;clear?:('image'|'team'|'party'|'crop'|'file'|'doc'|'rotation'|'canvas'|'archived')[]}
 |{type:'move';ids:string[];to:Address;via?:string}
 |{type:'value';id:string;field:string;value:Scalar|null}
 |{type:'hp';id:string;delta:number}
 |{type:'edge';edge:Edge}
 |{type:'unlink';id:string}
 |{type:'folder';folder:Folder}
 |{type:'file';link:Link}
 |{type:'unfile';id:string}
 |{type:'unfolder';id:string}
 |{type:'sheet';sheet:Template}
 |{type:'schema';key:string;kind:'string'|'number'|'boolean'}
 |{type:'batch';commands:Command[]}
