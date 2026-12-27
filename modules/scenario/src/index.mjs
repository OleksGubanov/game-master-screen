import { Workspace } from './workspace.mjs'
export { scenarioWorld, validateCanvases } from './world.mjs'
export { initialContext, validateContexts } from './context.mjs'
export { piece, mention, blank } from './document.mjs'

export function mountScenario(container,options) {
  const instance=new Workspace(container,options)
  return {
    open:(id,mode)=>instance.switchTo(id,mode),
    capture:()=>structuredClone(instance.context),
    dispose:()=>instance.dispose(),
  }
}
