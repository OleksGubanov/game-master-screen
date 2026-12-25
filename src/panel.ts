import type {Entity,World,Kind,Command} from './domain/types'
export type Editor='note'|'map'|'graph'|'tree'|'library'|'card'|'inspector'|'sheet'|'deck'|'audio'|'history'|'show'|'session'
export type View={target?:string;pinned?:boolean;[key:string]:any}
export interface PanelProps {
 pid:string; projectId:string; world:World; selected:string;view:View; setView:(patch:View)=>void;select:(id:string)=>void
 dispatch:(command:Command,label?:string)=>boolean
 create:(kind:Kind,name:string,props?:Partial<Entity>)=>string
 patch:(id:string,patch:Partial<Entity>,label?:string)=>boolean
 open:(editor:Editor,target?:string)=>void
 notify:(text:string)=>void
 draft:(key:string,value:any)=>void; drafts:Record<string,any>
 media:(assetId?:string)=>string
 files:(files:File[])=>Promise<string[]>
 replace:(id:string,file:File)=>Promise<void>
 preview:(png:string,source:string)=>void
 savePNG:(png:string,name:string,copy?:boolean)=>void
}
export function drag(e:React.DragEvent,id:string){e.dataTransfer.setData('application/x-gms',id);e.dataTransfer.effectAllowed='copyMove'}
export function dropped(e:React.DragEvent){return e.dataTransfer.getData('application/x-gms')}
