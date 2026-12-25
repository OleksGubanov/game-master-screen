import {studio as s} from './studio'
import {undo,redo} from './domain/project'
import {actions,actionIDs,type Action} from './domain/actions'

export function invoke(key:Action,target?:string){
 if(key==='hide')return s.hide()
 if(s.busy)return
 switch(key){
  case 'undo':return s.change(undo,true)
  case 'redo':return s.change(redo,true)
  case 'save':(document.activeElement as HTMLElement)?.blur?.();return s.save()
  case 'files':case 'editors':case 'settings':case 'create':return s.modal(key)
  case 'sheet':case 'inspect':
   if(!target||!s.project.world.nodes[target])return s.notify('Сначала выберите объект')
   s.select(target);return s.open(key==='inspect'?'inspector':'sheet',target)
  case 'map':case 'note':return s.open(key,s.project.world.nodes[target??'']?.kind===key?target:undefined)
  default:return s.open(key)
 }
}
export const operations=actionIDs.map(key=>[...actions[key],()=>invoke(key,s.project.workspace.selected)] as const)
