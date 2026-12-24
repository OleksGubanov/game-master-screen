import { collectionLinks, missing, trail } from './catalog'
import type { Book, Tree, Composition } from './model'
import { log } from '../engine/diagnostics'

export class InvalidBook extends Error {}
function reject(code: string): never {
  log('integrity', code, 'error')
  throw new InvalidBook(code)
}
function unique(ids: string[]) {
  const result = new Set(ids)
  if (result.size !== ids.length) reject('duplicate-id')
  return result
}
function treeIds(node: Tree | Composition): string[] {
  return 'axis' in node ? [node.id, ...treeIds(node.a), ...treeIds(node.b)] : [node.id]
}

// Called after structural validation. Never rewrite or remove ambiguous links.
export function checkLinks({ world, desk, runs, current, mix }: Book) {
  const warnings = new Set<string>()
  const ids = (list: { id: string }[]) => unique(list.map((x) => x.id))
  const scenes = ids(world.scenes)
  const actors = ids(world.actors)
  const views = world.scenes.flatMap((s) => s.views)
  const maps = ids(views)
  const points = views.flatMap((v) => v.points)
  const pointIds = ids(points)
  const objects = ids([...points, ...views.flatMap((v) => v.layers ?? [])])
  ids(world.assets)
  ids(desk.shelves??[])
  if(desk.shelves?.some(x=>['all','tags','types','folders'].includes(x.id)))reject('reserved-shelf')
  const c=world.catalog
  if(c){
    const folders=ids(c.folders),categories=ids(c.categories),tags=ids(c.tags)
    const parents=new Map(c.folders.map(f=>[f.id,f.parent]))
    const done=new Set<string>()
    for(const f of c.folders){
      let key=f.id
      const chain=new Set<string>()
      while(key&&!done.has(key)){
        if(!folders.has(key)||chain.has(key))reject('folder-tree')
        chain.add(key)
        key=parents.get(key)!
      }
      for(const k of chain)done.add(k)
    }
    for(const t of c.tags)if(!categories.has(t.category))reject('tag-category')
    for(const a of world.assets){
      if(a.folderId&&!folders.has(a.folderId))reject('asset-folder')
      for(const t of unique(a.tags??[]))if(!tags.has(t))reject('asset-tag')
      if(a.folderId && a.folder!==trail(c,a.folderId).map(x=>x.name).join(' / '))reject('folder-path')
    }
    for(const x of collectionLinks(world))if(x.collectionId&&!folders.has(x.collectionId))reject('collection-folder')
    if(desk.shelves?.some(s=>s.rules.flat().some(r=>missing(c,r))))warnings.add('missing-filter')
  }
  ids(mix.channels)
  ids(mix.lists ?? [])
  if (!ids(runs).has(current) || !ids(desk.layouts).has(desk.active)) reject('current')
  for (const layout of desk.layouts) unique(treeIds(layout.tree))
  const files = new Map(world.assets.map((x) => [x.id, x]))
  const resource = (id: string, kind?: 'image' | 'audio') => {
    if (!id) return
    const file = files.get(id)
    if (!file || (kind && file.kind !== kind)) warnings.add('missing-media')
  }
  for (const a of world.assets) {
    if (
      a.binary !== undefined &&
      (!(a.binary instanceof Blob) || a.kind === 'image' || !a.binary.type.startsWith(a.kind+'/') || !/^(audio|video)\/[\w.+-]+$/i.test(a.binary.type))
    )
      reject('binary')
    if (!a.binary && a.src && !a.src.startsWith('data:' + a.kind + '/')) reject('media-type')
    if (
      !a.src &&
      !a.binary &&
      !(a.kind === 'audio' && ['rain', 'thunder', 'knock', 'lute'].includes(a.id))
    )
      warnings.add('missing-media')
  }
  for (const actor of world.actors) {
    if (actor.hp < 1) reject('actor-hp')
    resource(actor.photo, 'image')
  }
  function roster(list: string[]) {
    for (const id of unique(list)) if (!actors.has(id)) warnings.add('missing-actor')
  }
  for (const scene of world.scenes) {
    roster(scene.actors)
    resource(scene.art, 'image')
    scene.sounds.forEach((id) => resource(id, 'audio'))
    if (scene.stage) {
      unique(treeIds(scene.stage))
      const inspect = (t: Composition): void => {
        if ('axis' in t) {
          inspect(t.a)
          inspect(t.b)
        } else if (t.kind === 'asset' && t.asset) {
          const a = files.get(t.asset)
          if (!a || a.private || a.kind === 'audio' || !a.src) warnings.add('blocked-zone')
        }
      }
      inspect(scene.stage)
    }
    ids(scene.blocks)
    const local = new Set(scene.views.flatMap((v) => v.points.map((p) => p.id)))
    if (scene.blocks.some((x) => x.point && !local.has(x.point))) warnings.add('missing-point')
    if (desk.view[scene.id] && !scene.views.some((v) => v.id === desk.view[scene.id]))
      warnings.add('fallback-view')
    for (const v of scene.views) {
      resource(v.image, 'image')
      for (const p of v.points) {
        resource(p.image || "", "image")
        if (p.actor && !actors.has(p.actor)) warnings.add('missing-actor')
        if (p.to && !scene.views.some((view) => view.id === p.to)) warnings.add('missing-view')
      }
    }
  }
  for (const run of runs) {
    if (!scenes.has(run.scene) || run.round < 0 || !Number.isInteger(run.round)) reject('run')
    ids(run.notes)
    ids(run.rolls)
    for (const [id, members] of Object.entries(run.cast ?? {})) {
      if (!scenes.has(id)) warnings.add('missing-scene')
      roster(members)
    }
    const local = new Set(objects)
    for (const [view, layers] of Object.entries(run.layers ?? {})) {
      if (!maps.has(view)) warnings.add('missing-view')
      for (const l of layers) {
        if (local.has(l.id)) reject('duplicate-layer')
        local.add(l.id)
      }
    }
    for (const [id, hp] of Object.entries(run.hp)) {
      const actor = world.actors.find((a) => a.id === id)
      if (!actor) warnings.add('missing-actor')
      else if (hp < 0 || hp > actor.hp) warnings.add('hp-range')
    }
    for (const id of [...Object.keys(run.initiative), ...Object.values(run.items), run.turn])
      if (id && !actors.has(id)) warnings.add('missing-actor')
    for (const id of [...Object.keys(run.positions), ...Object.keys(run.items)])
      if (!pointIds.has(id)) warnings.add('missing-point')
    for (const id of Object.keys(run.visible)) if (!local.has(id)) warnings.add('missing-object')
  }
  for (const list of mix.lists ?? []) list.tracks.forEach((id) => resource(id, 'audio'))
  for (const warning of warnings) log('integrity', warning, 'warning')
  return [...warnings]
}
