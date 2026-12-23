import { uid, clamp, type Book } from './model'
import { layouts } from './demo'
// 26.18 saved rectangles in the current run, in normalized image coordinates.
export function upgrade(book: Book) {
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
  return book
}
