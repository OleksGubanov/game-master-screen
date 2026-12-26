import {createContext,useContext,type ComponentType} from 'react'
import type {ChildHost,Parts} from './contract'
import type {PanelProps} from '../panel'

// Hosts are injected by the workbench. Editors don't import SpatialDock or the registry.
export const Mount=createContext<ComponentType<ChildHost>|null>(null)
export const Content=createContext<Parts>({})
export function Nested(props:ChildHost){
  const Host=useContext(Mount)
  return Host?<Host {...props}/>:<>{props.fallback}</>
}
export function part(name:string){
  return function LocalPanel(p:PanelProps){
    return <>{useContext(Content)[name]?.(p)}</>
  }
}
