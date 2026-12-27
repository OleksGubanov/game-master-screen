export const uid = () => crypto.randomUUID()
export const group = (children = [], axis = 'column', explicit = true) => ({
  id: uid(),
  axis,
  children,
  explicit,
})
export const slot = (target, renderer = 'auto') => ({ id: uid(), target, renderer, theme: 'inherit' })
export const walk = function* (root, depth = 0) {
  if (depth > 24) throw Error('Слишком много вложенных групп')
  yield root
  for (const c of root.children ?? []) yield* walk(c, depth + 1)
}
export function find(root, id) {
  for (const item of walk(root)) if (item.id === id) return item
}
export function parent(root, id) {
  for (const item of walk(root)) if (item.children?.some((c) => c.id === id)) return item
}
export function detach(root, id) {
  const p = parent(root, id)
  if (!p) throw Error('Выберите элемент')
  return p.children.splice(
    p.children.findIndex((c) => c.id === id),
    1,
  )[0]
}
export function tidy(root) {
  if (!root.children) return root
  root.children = root.children.flatMap((c) => {
    tidy(c)
    return c.children && !c.explicit && c.children.length < 2 ? c.children : [c]
  })
  return root
}
export function zone(rect, x, y) {
  const u = (x - rect.left) / rect.width,
    v = (y - rect.top) / rect.height
  const distances = [u, 1 - u, v, 1 - v],
    min = Math.min(...distances)
  if (!(min >= 0)) return null
  return min > 0.28 ? 'inside' : ['left', 'right', 'top', 'bottom'][distances.indexOf(min)]
}
// Pure planning. Commit the returned tree verbatim, keeping generated group IDs.
export function plan(base, source, target, side) {
  const root = structuredClone(base),
    a = find(root, source),
    b = find(root, target)
  if (!a || !b || find(a, target) || !['inside', 'left', 'right', 'top', 'bottom'].includes(side))
    throw Error('Недопустимое перемещение')
  detach(root, source)
  if (side === 'inside') {
    if (!b.children) throw Error('Вложение возможно только в группу')
    b.children.push(a)
  } else {
    const axis = ['left', 'right'].includes(side) ? 'row' : 'column',
      before = ['left', 'top'].includes(side)
    const p = parent(root, target)
    if (!p) throw Error('Нет контейнера')
    const i = p.children.indexOf(b)
    if (p.axis === axis) p.children.splice(i + (before ? 0 : 1), 0, a)
    else p.children.splice(i, 1, group(before ? [a, b] : [b, a], axis, false))
  }
  tidy(root)
  for (const _ of walk(root)) {
  } // enforce depth before offering a preview
  return root
}
export function combine(root, ids, axis = 'row') {
  const p = parent(root, ids[0]),
    items = p?.children.filter((c) => ids.includes(c.id))
  if (!items?.length || items.length !== ids.length)
    throw Error('Выберите соседние элементы одного уровня')
  const i = p.children.indexOf(items[0])
  for (const item of items) detach(root, item.id)
  p.children.splice(i, 0, group(items, axis))
}
export function ungroup(root, id) {
  const p = parent(root, id),
    c = find(root, id)
  if (!p || !c?.children) throw Error('Выберите группу')
  p.children.splice(p.children.indexOf(c), 1, ...c.children)
}
