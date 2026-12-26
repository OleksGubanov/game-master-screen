import {Component,createContext,useContext,useLayoutEffect,useRef,useState,useReducer,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {studio as s,useStudio} from '../studio'
import {Content,Mount} from './bridge'
import {DockAdapter,type Slot} from './adapter'
import {normalState,type ChildHost,type Registry} from './contract'
import {EmptyState,sizeVars} from './Primitives'
import {preset} from './presets'

const Engine=createContext<DockAdapter>(null!)
const Frame=createContext('')
class Boundary extends Component<{children:ReactNode},{err:string}>{
 state={err:''}
 static getDerivedStateFromError(e:Error){return {err:e.message}}
 render(){return this.state.err?<div className="pad">Не удалось открыть редактор. {this.state.err}
 <button onClick={()=>this.setState({err:''})}>Повторить</button></div>:this.props.children}
}
function Panel({areaId,pid,editor}:Slot){
 const host=useContext(Engine),studio=useStudio()
 const def=host.options.registry.get(editor)!
 const View=def.component,panel=studio.panel(pid,editor)
 return <Frame.Provider value={areaId}>
  <div className="editor" data-editor={editor} data-pid={pid} data-container={areaId} data-mode={def.size.mode}
    data-compact={def.size.compact.join(' ')} style={sizeVars(def.size)}>
   <Boundary key={studio.epoch+pid}><View {...panel} setView={patch=>{
    if(def.state===normalState)return panel.setView(patch)
    panel.setView(def.state.save({...s.project.workspace.views[pid],...patch}))
   }}/></Boundary>
  </div>
 </Frame.Provider>
}
export function Container(){
 const host=useContext(Engine),frame=useContext(Frame)
 return <EmptyState><button className="primary" onClick={()=>host.nest(frame)}>Создать вложенное пространство</button></EmptyState>
}
export function Blank(){
 return <EmptyState><h3>Пустая рамка</h3>Выберите редактор в заголовке дока. Потяните за уголок, чтобы разделить область.</EmptyState>
}
function NestedHost({owner,slot,scope,parts,seed}:ChildHost){
 const parent=useContext(Engine),inherited=useContext(Content)
 const {registry,scope:base,space,parents}=parent.options
 if(parents.length>=16||parents.includes(owner))return <EmptyState>Достигнут предел вложенности.</EmptyState>
 return <Content.Provider value={parts??inherited}>
  <Host key={owner+':'+slot} registry={registry} space={space} parents={[...parents,owner]} slot={slot} scope={scope??base} seed={seed}/>
 </Content.Provider>
}
function Host(options:ConstructorParameters<typeof DockAdapter>[0]){
 const element=useRef<HTMLDivElement>(null)
 const [,bump]=useReducer(x=>x+1,0)
 const [host]=useState(()=>new DockAdapter(options,bump))
 useLayoutEffect(()=>{host.start(element.current!);return ()=>host.stop()},[host])
 return <Engine.Provider value={host}>
  <div ref={element} className="dock-root" data-scope={options.scope} data-depth={options.parents.length+2}/>
  {[...host.slots.values()].map(slot=>createPortal(<Panel {...slot}/>,slot.node,slot.instanceId))}
 </Engine.Provider>
}
export function WindowHost({space,registry}:{space:string;registry:Registry}){
 return <Mount.Provider value={NestedHost}>
  <div hidden>{[...registry.values()].map(({icon:Icon,id})=><Icon key={id} id={'gms-symbol-'+id}/>)}</div>
  <Host registry={registry} scope="desk" space={space} slot={space} parents={[]} seed={preset(space)}/>
 </Mount.Provider>
}
