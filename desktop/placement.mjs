export const contained = (a, b) =>
  a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height
export const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
export function displaysFor(list, home, master) {
  const primary = list.find((d) => d.id === home)
  if (!primary) return []
  const choices = [{ id: 'test', name: 'Тестовое окно' }]
  for (const d of list) {
    if (d.id === home || overlaps(d.bounds, master) || overlaps(d.bounds, primary.bounds)) continue
    choices.push({
      id: String(d.id),
      name: (d.label || 'Дисплей ' + d.id) + ' · ' + d.bounds.width + '×' + d.bounds.height,
      bounds: d.bounds,
    })
  }
  return choices
}
