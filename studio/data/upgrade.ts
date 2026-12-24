import { migrateCatalog } from './catalog'
import { uid, clamp, type Book } from './model'
import { layouts } from './demo'
// 26.18 saved rectangles in the current run, in normalized image coordinates.
export function upgrade(book: Book,legacy=!book.world.catalog) {
  // Collapse only the untouched three-pane factory layout. Keep custom splits.
  const field=book.desk.layouts.find(l=>l.id==='field' && l.name==='Карта')
  const t=field?.tree
  if(field && t && 'axis' in t && t.axis==='x' && t.ratio===.73 && 'type' in t.a && t.a.type==='map' && 'type' in t.b && t.b.type==='index') field.tree=t.a
  const prep=book.desk.layouts.find(x=>x.id==='prep'&&x.name==='Материалы')
  const tree=prep?.tree
  if(legacy&&prep&&tree&&'axis'in tree&&tree.axis==='x'&&tree.ratio===.34&&
    'type'in tree.a&&tree.a.type==='files'&&'axis'in tree.b&&tree.b.axis==='x'&&tree.b.ratio===.51&&
    'type'in tree.b.a&&tree.b.a.type==='card'&&'type'in tree.b.b&&tree.b.b.type==='audio')
    prep.tree=tree.a
  for (const a of book.world.assets) if (a.binary) a.src = URL.createObjectURL(a.binary)
  for (const run of book.runs) {
    for (const [map, regions] of Object.entries(run.fog)) {
      const list = ((run.layers ??= {})[map] ??= [])
      for (const { x, y, w, h } of regions)
        list.push({
          id: uid(),
          name: 'Зона ' + (list.length + 1),
          kind: 'fog',
          shape: 'rect',
          path: [
            { x, y },
            { x: clamp(x + w), y: clamp(y + h) },
          ],
          color: '#9aa9ec',
          visible: false,
        })
    }
    run.fog = {}
  }
  if (!book.desk.layouts.some((l) => l.id === 'music') && !book.mix.lists) {
    book.desk.layouts.push(layouts().find((x) => x.id === 'music')!)
  }
  book.mix.lists ??= []
  return migrateCatalog(book,legacy)
}
