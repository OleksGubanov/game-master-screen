import type {ComponentType, ReactNode} from 'react'
import type {LucideIcon} from 'lucide-react'
import type {PanelProps,View} from '../panel'
import type {DockviewApi} from 'dockview-react'

export type Scope='desk'|'composition'|'map'
export type SizeMode='content'|'preferred'|'stretch'|'proportional'
export interface SizePolicy {
  mode:SizeMode
  min:[number,number]
  prefer:[number,number]
  max?:[number,number]
  compact: ('icons'|'flow'|'summary'|'scroll')[]
}
export type Binding='selection'|'fixed'|'zone'|'template'|'owner'|'none'
export interface Descriptor {
  id:string
  name:string
  category:string
  description:string
  icon:LucideIcon
  component:ComponentType<PanelProps>
  scopes:Scope[]
  levels:('root'|'nested')[]
  contexts:Binding[]
  size:SizePolicy
  commands:string[]
  visibility:'master'|'projection-control'
  state:{
    initial:()=>View
    save:(value:View)=>View
    restore:(value:View)=>View
  }
}
export const normalState:Descriptor['state']={
  initial:()=>({}),save:value=>structuredClone(value),restore:value=>value
}
export function sizing(mode:SizeMode='stretch',width=360,height=280,compact:SizePolicy['compact']=['flow','scroll']):SizePolicy{
  return {mode,min:[122,74],prefer:[width,height],compact}
}
export type Registry=ReadonlyMap<string,Descriptor>
export function register(list:Descriptor[]):Registry {
  const result=new Map<string,Descriptor>()
  for(const entry of list){
    if(result.has(entry.id)||!/^[-a-zA-Z0-9_]+$/.test(entry.id))throw Error('Неверный или занятый код '+entry.id)
    result.set(entry.id,entry)
  }
  return result
}
export function available(registry:Registry,scope:Scope,depth:number){
  return [...registry.values()].filter(e=>e.scopes.includes(scope)&&e.levels.includes(depth===2?'root':'nested'))
}
export type Direction='within'|'right'|'below'|'left'|'above'
export type Add=(type:string,ref?:string,dir?:Direction,w?:number,h?:number,inactive?:boolean,initial?:View)=>string
export type Seed=(api:DockviewApi,add:Add)=>void
export type Parts=Record<string,(p:PanelProps)=>ReactNode>
export interface ChildHost {
  owner:string
  slot:string
  scope?:Scope
  parts?:Parts
  seed?:Seed
  fallback?:ReactNode
}
export interface FrameParams {editor:string;instance:string}
export type Place='replace'|'within'|'right'|'below'
export type Anchor={left:number;right:number;top:number;bottom:number}
export type PickRequest={rect:Anchor;label:string;choose:(id:string)=>void;pin?:string}
