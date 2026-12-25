import type {Seed} from './contract'
export const spaces={prepare:'Подготовка',play:'Проведение',world:'Мир',history:'История'}
export function preset(space:string):Seed {
  return (api,add)=>{
    if(space.startsWith('space-')){add('blank');return}
    const w=Math.max(750,api.width||window.innerWidth),h=Math.max(480,api.height||window.innerHeight)
    const center=add(space==='prepare'?'note':space==='play'?'map':space==='world'?'graph':'history')
    const bottom=add(space==='prepare'||space==='world'?'library':space==='play'?'deck':'session',center,'below',undefined,Math.floor(h*(space==='play'?.34:.32)))
    const left=space==='play'||space==='history'?undefined:add('tree',center,'left',Math.min(282,Math.floor(w*.19)))
    const right=add(space==='play'?'show':'inspector',center,'right',Math.min(395,Math.max(263,Math.floor(w*.25))))
    if(space==='play'){
      const side=add('inspector',right,'below',undefined,Math.floor(h*.42))
      add('sheet',side,'within',undefined,undefined,true)
      for(const kind of ['session','audio','library'])add(kind,bottom,'within',undefined,undefined,true)
      add('note',center,'within',undefined,undefined,true)
    }else{
      add('sheet',right,'within',undefined,undefined,true)
      if(left)add('map',center,'within',undefined,undefined,true)
      if(space==='world')add('card',center,'within',undefined,undefined,true)
      if(space==='prepare')add('graph',center,'within',undefined,undefined,true)
      if(space==='history')add('note',bottom,'within',undefined,undefined,true)
    }
    api.getPanel(center)?.api.setActive()
  }
}
