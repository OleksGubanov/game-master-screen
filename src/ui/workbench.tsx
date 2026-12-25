import {Sheet,Deck} from "../composition/Builder"
import {Component, type ReactNode, useEffect, useRef, useState} from 'react'
import {DockviewReact, type IDockviewPanelProps,type DockviewApi,type IDockviewPanelHeaderProps} from 'dockview-react'
import {FileText,Network,FolderTree,Images,Map as MapIcon,SlidersHorizontal,TableProperties,PanelsTopLeft,AudioLines,MonitorPlay,LayoutGrid,History,NotebookPen,X,Maximize2,Plus,Columns2,Rows2,ChevronDown} from 'lucide-react'
import {type Editor} from '../panel'
import {id} from '../domain/types'
import {studio,useStudio} from '../studio'
import {MapEditor,CardEditor} from '../canvas'
import {NoteEditor,TreeEditor,GraphEditor,LibraryEditor} from '../explore'
import {Inspector} from './properties'
import {Timeline,Session} from './time'
import {Broadcast} from './broadcast'
import {Mixer} from './sound'
import * as Menu from '@radix-ui/react-dropdown-menu'

export const editors={
 tree:['Дерево',FolderTree,TreeEditor],library:['Библиотека',Images,LibraryEditor],note:['Полотно',FileText,NoteEditor],
 map:['Карта',MapIcon,MapEditor],graph:['Паутина',Network,GraphEditor],inspector:['Свойства',SlidersHorizontal,Inspector],
 sheet:['Лист',TableProperties,Sheet],card:['Карточки',PanelsTopLeft,CardEditor],deck:['Пульт',LayoutGrid,Deck],
 audio:['Микшер',AudioLines,Mixer],show:['Демонстрация',MonitorPlay,Broadcast],session:['Сессионник',NotebookPen,Session],
 history:['Хронология',History,Timeline]
} as const
export const names=Object.keys(editors) as Editor[]
export const spaces={prepare:'Подготовка',play:'Проведение',world:'Мир',history:'История'}
type Direction='right'|'below'|'left'|'within'
function add(api:DockviewApi,e:Editor,ref?:string,dir:Direction='within',width?:number,height?:number,inactive=false,target?:string){
 const pid=id()
 if(target)studio.view(pid,{target})
 return api.addPanel({id:pid,component:'panel',params:{editor:e},title:editors[e][0],initialWidth:width,initialHeight:height,inactive,
  ...(ref?{position:{referencePanel:ref,direction:dir}}:{})}).id
}
function layout(api:DockviewApi,space:string){
 if(space.startsWith('space-')){add(api,'deck');return}
 const w=Math.max(860,api.width||window.innerWidth),h=Math.max(540,api.height||window.innerHeight)
 const center=add(api,space==='prepare'?'note':space==='play'?'map':space==='world'?'graph':'history')
 const bottom=add(api,space==='prepare'||space==='world'?'library':space==='play'?'deck':'session',center,'below',undefined,Math.floor(h*(space==='play'?.28:.32)))
 const left=space==='play'||space==='history'?undefined:add(api,'tree',center,'left',Math.min(282,Math.floor(w*.19)))
 const right=add(api,space==='play'?'show':'inspector',center,'right',Math.min(395,Math.max(263,Math.floor(w*.25))))
 if(space==='play'){
  const side=add(api,'inspector',right,'below',undefined,Math.floor(h*.45))
  add(api,'sheet',side,'within',undefined,undefined,true)
  for(const kind of ['session','audio','library'] as Editor[])add(api,kind,bottom,'within',undefined,undefined,true)
  add(api,'note',center,'within',undefined,undefined,true)
 }else{
  add(api,'sheet',right,'within',undefined,undefined,true)
  if(left)add(api,'map',center,'within',undefined,undefined,true)
  if(space==='world')add(api,'card',center,'within',undefined,undefined,true)
  if(space==='prepare')add(api,'graph',center,'within',undefined,undefined,true)
  if(space==='history')add(api,'note',bottom,'within',undefined,undefined,true)
 }
 api.getPanel(center)?.api.setActive()
}
class Boundary extends Component<{children:ReactNode},{err:string}>{
 state={err:''}
 static getDerivedStateFromError(e:Error){return {err:e.message}}
 render(){return this.state.err?<div className="pad">Не удалось открыть редактор. {this.state.err}
 <button onClick={()=>this.setState({err:''})}>Повторить</button></div>:this.props.children}
}
function Panel({api,params}:IDockviewPanelProps){
 const s=useStudio(),key=params.editor as Editor
 const View=editors[key]?.[2]
 if(!View)return null
 return <div className="editor" data-editor={key} data-pid={api.id}><Boundary key={s.epoch+key}><View {...s.panel(api.id)}/></Boundary></div>
}
function Tab({api,params,containerApi}:IDockviewPanelHeaderProps){
 const type=params.editor as Editor,[title,Icon]=editors[type]
 function duplicate(dir:'right'|'below'){
  const state=structuredClone(studio.project.workspace.views[api.id]??{})
  const pid=add(containerApi,type,api.id,dir)
  studio.view(pid,{...state,edit:false,focusBlock:''})
 }
 return <div className="tab" data-tab={type}>
  <Icon size={14}/><span>{title}</span>
  <Menu.Root><Menu.Trigger aria-label={'Настроить · '+title}><ChevronDown size={12}/></Menu.Trigger>
   <Menu.Portal><Menu.Content className="menu" sideOffset={5}>
    <Menu.Item onSelect={()=>duplicate('right')}><Columns2/>Ещё экземпляр справа</Menu.Item>
    <Menu.Item onSelect={()=>duplicate('below')}><Rows2/>Ещё экземпляр снизу</Menu.Item>
    <Menu.Item onSelect={()=>containerApi.hasMaximizedGroup()?containerApi.exitMaximizedGroup():containerApi.maximizeGroup(containerApi.getPanel(api.id)!)}><Maximize2/>Развернуть / вернуть</Menu.Item>
    <Menu.Separator/>
    {names.map(k=>{const [name,I]=editors[k];return <Menu.Item key={k} onSelect={()=>add(containerApi,k,api.id)}><I/>Добавить · {name}</Menu.Item>})}
   </Menu.Content></Menu.Portal>
  </Menu.Root>
  <button title={'Закрыть · '+title} onClick={()=>api.close()}><X size={12}/></button>
 </div>
}
const components={panel:Panel}
function Empty(){return <button onClick={()=>studio.modal('editors')}><Plus/>Открыть редактор</button>}
function valid(data:any){
 if(!data?.panels||!data.grid||data.popoutGroups?.length||Object.keys(data.panels).length>80)return false
 return Object.entries(data.panels).every(([k,item]:[string,any])=>item.id===k&&item.contentComponent==='panel'&&names.includes(item.params?.editor))
}
export function Workbench({space}:{space:string}){
 const ref=useRef<()=>void>(()=>{}),[round,reset]=useState(0)
 useEffect(()=>()=>ref.current(),[round])
 function ready(api:DockviewApi){
  const generation=studio.generation
  const restore=studio.project.workspace.layouts[space]
  if(valid(restore)){
   try{api.fromJSON(structuredClone(restore))}catch{api.clear();layout(api,space);studio.notify('Восстановлена стандартная раскладка')}
  }else layout(api,space)
  let stopped=false
  function save(){
   if(stopped||generation!==studio.generation||space!==studio.project.workspace.space)return
   const layouts=studio.project.workspace.layouts,serialized=api.toJSON()
   if(JSON.stringify(layouts[space])!==JSON.stringify(serialized))studio.workspace({layouts:{...layouts,[space]:serialized}})
  }
  studio.openPanel=(type,target,fresh=false)=>{
   const found=!fresh&&api.panels.find(p=>p.params?.editor===type&&(!target||!studio.project.workspace.views[p.id]?.pinned||studio.project.workspace.views[p.id]?.target===target))
   if(found){
    if(target)studio.view(found.id,{target})
    found.api.setActive()
   }else{
    // Opening a handout from the console must leave the console accessible.
    const active=api.activePanel,fromDeck=active?.params?.editor==='deck'&&!fresh
    const work=fromDeck?api.panels.find(x=>['map','note','card'].includes(x.params?.editor)):active
    const side=type==='inspector'||type==='show'||(fromDeck&&!work)
    add(api,type,work?.id??active?.id,side?'right':'within',side?320:undefined,undefined,false,target)
   }
  }
  studio.saveLayout=save
  studio.resetLayout=()=>{
   stopped=true;const layouts={...studio.project.workspace.layouts};if(space.startsWith('space-'))layouts[space]={};else delete layouts[space];studio.workspace({layouts});reset(x=>x+1)
  }
  const sub=api.onDidLayoutChange(save)
  ref.current=()=>{stopped=true;sub.dispose();if(studio.saveLayout===save){studio.saveLayout=undefined;studio.openPanel=undefined}}
 }
 return <DockviewReact key={round} className="dockview-theme-dark gms-dock" components={components} defaultTabComponent={Tab} watermarkComponent={Empty} onReady={e=>ready(e.api)}/>
}
