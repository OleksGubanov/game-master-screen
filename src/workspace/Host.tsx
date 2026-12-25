import {Component,createContext,useContext,useLayoutEffect,useState,useReducer,type ReactNode} from 'react'
import {DockviewReact,type IDockviewPanelProps,type IDockviewPanelHeaderProps,type IDockviewHeaderActionsProps} from 'dockview-react'
import * as Menu from '@radix-ui/react-dropdown-menu'
import {ListFilter,Columns2,Rows2,Plus,ChevronDown,ChevronsUp,Maximize2,Minimize2,Minus,PanelTop,Copy,SquareDashed,Replace,PanelTopOpen,PanelRightOpen,PanelBottomOpen,X,RotateCcw} from 'lucide-react'
import {studio as s,useStudio} from '../studio'
import type {PanelProps} from '../panel'
import {Content,Mount,Nested} from './bridge'
import {DockAdapter,anchor} from './adapter'
import {normalState} from './contract'
import type {ChildHost,PickRequest,Place,Registry} from './contract'
import {dragTab} from './drag'
import {Picker} from './Picker'
import {EmptyState,IconButton,sizeVars,Tools} from './Primitives'
import {preset} from './presets'

const Engine=createContext<DockAdapter>(null!)
const Frame=createContext('')
class Boundary extends Component<{children:ReactNode},{err:string}>{
 state={err:''}
 static getDerivedStateFromError(e:Error){return {err:e.message}}
 render(){return this.state.err?<div className="pad">Не удалось открыть редактор. {this.state.err}
 <button onClick={()=>this.setState({err:''})}>Повторить</button></div>:this.props.children}
}
function Panel({api,params}:IDockviewPanelProps){
 const host=useContext(Engine),studio=useStudio()
 const def=host.options.registry.get(params.editor)
 if(!def)return <EmptyState>Редактор недоступен</EmptyState>
 const View=def.component,pid=params.instance
 const panel=studio.panel(pid)
 return <Frame.Provider value={api.id}>
  <div className="editor" data-editor={def.id} data-pid={pid} data-container={api.id} data-mode={def.size.mode}
    data-compact={def.size.compact.join(' ')} style={sizeVars(def.size)}>
   <Boundary key={studio.epoch+pid}><View {...panel} setView={patch=>{
    if(def.state===normalState)return panel.setView(patch)
    const state=s.project.workspace.views[pid]??{}
    panel.setView(def.state.save({...state,...patch}))
   }}/></Boundary>
  </div>
 </Frame.Provider>
}
export function Container(p:PanelProps){
 return <div className="subspace"><Nested owner={p.pid} slot="children"/></div>
}
export function Blank(){
 const host=useContext(Engine),frame=useContext(Frame)
 return <EmptyState>
  <SquareDashed className="empty-symbol"/>
  <h3>Пустая рамка</h3>
  <button className="primary" onClick={e=>host.pick(frame,'replace',anchor(e.currentTarget))}><Plus/>Выбрать редактор</button>
  <Tools>
   <button title="Разделить по вертикали" onClick={()=>host.add('blank',frame,'right')}><Columns2/><span>Справа</span></button>
   <button title="Разделить по горизонтали" onClick={()=>host.add('blank',frame,'below')}><Rows2/><span>Снизу</span></button>
  </Tools>
 </EmptyState>
}
function Tab({api,params,containerApi}:IDockviewPanelHeaderProps){
 const host=useContext(Engine)
 useStudio()
 const def=host.options.registry.get(params.editor)
 if(!def)return null
 const {icon:Icon}=def
 const name=typeof s.project.workspace.views[params.instance]?.caption==='string'&&s.project.workspace.views[params.instance]?.caption||def.name
 const id=api.id
 const open=(mode:Place)=>{
  const tab=api.group.element.querySelector('[data-frame="'+id+'"]')??api.group.element
  const rect=anchor(tab)
  requestAnimationFrame(()=>host.pick(id,mode,rect))
 }
 return <div className="tab" title={name} aria-label={name} data-frame={id} data-tab={def.id}
   onPointerDown={e=>dragTab(e,api,containerApi)}
   onDoubleClick={e=>{if(!(e.target as Element).closest('button'))host.zoom(id)}}
   onContextMenu={e=>{e.preventDefault();e.stopPropagation();e.currentTarget.querySelector('button')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}))}}>
    <Icon/><span title={name}>{name}</span>
    <Menu.Root modal={false}><Menu.Trigger title="Действия рамки" aria-label={'Управление · '+name}><ChevronDown/></Menu.Trigger>
     <Menu.Portal><Menu.Content className="menu ws-menu" sideOffset={5} collisionPadding={6}>
       {def.commands.includes('configure')&&<Menu.Item onSelect={()=>s.view(params.instance,{config:true})}><ListFilter/>Состав панели</Menu.Item>}
       <Menu.Item onSelect={()=>open('replace')}><Replace/>Заменить содержимое</Menu.Item>
       <Menu.Item onSelect={()=>open('within')}><PanelTop/>Добавить вкладку</Menu.Item>
       <Menu.Item onSelect={()=>open('right')}><PanelRightOpen/>Открыть справа</Menu.Item>
       <Menu.Item onSelect={()=>open('below')}><PanelBottomOpen/>Открыть снизу</Menu.Item>
       <Menu.Separator/>
       <Menu.Item onSelect={()=>host.add('blank',id,'right')}><Columns2/>Разделить вправо</Menu.Item>
       <Menu.Item onSelect={()=>host.add('blank',id,'below')}><Rows2/>Разделить вниз</Menu.Item>
       <Menu.Item onSelect={()=>host.duplicate(id,'right')}><Copy/>Ещё экземпляр справа</Menu.Item>
       <Menu.Item onSelect={()=>host.duplicate(id,'below')}><Copy/>Ещё экземпляр снизу</Menu.Item>
       <Menu.Separator/>
       <Menu.Item onSelect={()=>host.fold(id)}><Minus/>Свернуть группу</Menu.Item>
       <Menu.Item onSelect={()=>host.zoom(id)}><Maximize2/>Развернуть / вернуть</Menu.Item>
       {host.owner&&<Menu.Item onSelect={host.reset}><RotateCcw/>Сбросить внутреннюю раскладку</Menu.Item>}
       <Menu.Item className="hurt" onSelect={()=>host.close(id)}><X/>Закрыть вкладку</Menu.Item>
     </Menu.Content></Menu.Portal>
    </Menu.Root>
    <IconButton className="tab-close" title={'Закрыть · '+name} onClick={()=>host.close(id)}><X/></IconButton>
 </div>
}
function GroupActions({activePanel,containerApi,group}:IDockviewHeaderActionsProps){
 const host=useContext(Engine)
 const [narrow,setNarrow]=useState(0)
 useLayoutEffect(()=>{
  const observer=new ResizeObserver(([r])=>setNarrow(r.contentRect.width<185?2:r.contentRect.width<285?1:0))
  observer.observe(group.element)
  return ()=>observer.disconnect()
 },[group])
 if(!activePanel)return null
 const frame=activePanel.id,zoomed=containerApi.hasMaximizedGroup()
 return <div className="ws-actions" onPointerDown={e=>e.stopPropagation()}>
  {host.options.registry.get(activePanel.params?.editor)?.commands.includes('configure')&&<IconButton title="Состав панели" onClick={()=>s.view(activePanel.params!.instance,{config:true})}><ListFilter/></IconButton>}
  {!narrow&&<IconButton title="Заменить содержимое" onClick={e=>host.pick(frame,'replace',anchor(e.currentTarget))}><Replace/></IconButton>}
  {narrow!==2&&<IconButton title="Добавить вкладку" onClick={e=>host.pick(frame,'within',anchor(e.currentTarget))}><Plus/></IconButton>}
  {narrow!==2&&!zoomed&&<IconButton title="Свернуть группу" onClick={()=>host.fold(frame)}><Minus/></IconButton>}
  {(!narrow||zoomed)&&<IconButton title={zoomed?'Вернуть размер':'Развернуть группу'} onClick={()=>host.zoom(frame)}>{zoomed?<Minimize2/>:<Maximize2/>}</IconButton>}
 </div>
}
function Vacant(){
 const host=useContext(Engine)
 return <EmptyState><button onClick={()=>host.add('blank')}><PanelTopOpen/>Создать рамку</button></EmptyState>
}
const components={panel:Panel}
function NestedHost({owner,slot,scope,parts,seed}:ChildHost){
 const parent=useContext(Engine),inherited=useContext(Content)
 const {registry,scope:base,space,parents}=parent.options
 if(parents.length>=16||parents.includes(owner))return <EmptyState>Достигнут предел вложенности.</EmptyState>
 return <Content.Provider value={parts??inherited}>
  <Host key={owner+':'+slot} registry={registry} space={space} parents={[...parents,owner]} slot={slot} scope={scope??base} seed={seed}/>
 </Content.Provider>
}
function Host(options:ConstructorParameters<typeof DockAdapter>[0]){
 const [host]=useState(()=>new DockAdapter(options))
 const [req,show]=useState<PickRequest>()
 const [,bump]=useReducer(x=>x+1,0)
 host.picker=show;host.refresh=bump
 useLayoutEffect(()=>()=>host.stop(),[host])
 const nested=!!host.owner
 const allHidden=host.api&&host.folded.size>0&&host.folded.size===host.api.groups.length
 return <Engine.Provider value={host}>
  <div className={'dock-root'+(nested?' dock-inner':'')+(allHidden?' dock-hidden':'')} data-scope={options.scope} data-depth={options.parents.length+2}>
   <div className="dock-area">
    <DockviewReact className="dockview-theme-dark gms-dock" components={components} defaultTabComponent={Tab}
      rightHeaderActionsComponent={GroupActions} watermarkComponent={Vacant}
      disableDnd disableFloatingGroups onReady={e=>host.start(e.api)}/>
    {allHidden&&<div className="ws-fold-empty"><button onClick={()=>host.unfold([...host.folded].at(-1)!)}><ChevronsUp/>Вернуть последнюю группу</button></div>}
   </div>
   {host.folded.size>0&&<div className="dock-rail">
    {[...host.folded].map(group=>{
      const g=host.api.getGroup(group)
      if(!g)return null
      const caption=g.panels.map(p=>p.title).join(' · ')
      return <button key={group} data-restore={group} title={'Восстановить · '+caption} onClick={()=>host.unfold(group)}><ChevronsUp/><span>{caption}</span></button>
    })}
   </div>}
   {req&&<Picker items={host.items} request={req} dismiss={()=>show(undefined)}/>}
  </div>
 </Engine.Provider>
}
export function WindowHost({space,registry}:{space:string;registry:Registry}){
 return <Mount.Provider value={NestedHost}><Host registry={registry} scope="desk" space={space} slot={space} parents={[]} seed={preset(space)}/></Mount.Provider>
}
