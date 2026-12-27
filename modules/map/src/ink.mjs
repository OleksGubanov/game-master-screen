import { getStroke } from 'perfect-freehand'

const outlines = new WeakMap()

// Persist samples and diameter in world units. Reuse the outline for saved marks
// while panning, zooming or animating tokens.
export function inkOutline(mark, live = false) {
  if (!live) {
    const cached = outlines.get(mark.points)
    if (cached?.diameter === mark.diameter) return cached.outline
  }
  const unitsPerMeter = 100
  const hasPressure = mark.points.some((point) => point.pressure !== undefined)
  const outline = getStroke(
    mark.points.map(({ x, y, pressure }) => [x * unitsPerMeter, y * unitsPerMeter, pressure ?? 0.5]),
    {
      size: mark.diameter * unitsPerMeter,
      thinning: 0.45,
      smoothing: 0.65,
      streamline: 0.4,
      simulatePressure: !hasPressure,
      last: !live,
    },
  )
  for (const point of outline) {
    point[0] /= unitsPerMeter
    point[1] /= unitsPerMeter
  }
  if (!live) outlines.set(mark.points, { diameter: mark.diameter, outline })
  return outline
}

export function inkContains(mark, point) {
  const polygon = inkOutline(mark)
  let inside = false
  for (let i = 0, previous = polygon.length - 1; i < polygon.length; previous = i++) {
    const [x, y] = polygon[i]
    const [fromX, fromY] = polygon[previous]
    if (y > point.y !== fromY > point.y && point.x < x + ((fromX - x) * (point.y - y)) / (fromY - y))
      inside = !inside
  }
  return inside
}
