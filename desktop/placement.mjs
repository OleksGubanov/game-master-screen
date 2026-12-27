// A few DIPs of overlap (or a negative origin) are normal with mixed DPI.
// Prefer a separate monitor, but allow an explicit choice or manual placement.
export function displaysFor(list, masterId) {
  const master = list.find((d) => d.id === masterId)
  const options = list.map((d) => {
    const { x, y, width, height } = d.bounds
    const shared = d.id === masterId || (x === master?.bounds.x && y === master?.bounds.y)
    return {
      id: String(d.id),
      name:
        (d.label || 'Дисплей ' + d.id) +
        ' · ' +
        width +
        '×' +
        height +
        (shared ? ' · у мастера' : ''),
      bounds: d.bounds,
      shared,
    }
  })
  return [
    ...options.filter((d) => !d.shared),
    { id: 'test', name: 'Отдельное окно' },
    ...options.filter((d) => d.shared),
  ]
}

export function windowBounds({ x, y, width, height }) {
  const w = Math.round(width * 0.8),
    h = Math.round(height * 0.8)
  return {
    x: x + Math.floor((width - w) / 2),
    y: y + Math.floor((height - h) / 2),
    width: w,
    height: h,
  }
}
