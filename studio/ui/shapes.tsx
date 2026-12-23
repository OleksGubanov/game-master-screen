import { bounds } from '../engine/layers'
import type { Geometry } from '../data/model'
// Coordinates are normalized against the original image. The audience and GM share paths, never labels.
export function ShapePath({ g, closed = false }: { g: Geometry; closed?: boolean }) {
  const { shape, path } = g
  if (path.length < 2) return null
  const { cx, cy, w, h, x1, y1 } = bounds(path)
  if (shape === 'ellipse') return <ellipse rx={500 * w} ry={500 * h} cx={1000 * cx} cy={1000 * cy} />
  if (shape === 'rect') return <rect x={1000 * x1} y={1000 * y1} width={1000 * w} height={1000 * h} />
  let d = path.map(({ x, y }, i) => (i ? 'L' : 'M') + x * 1000 + ' ' + y * 1000).join(' ')
  if (shape === 'arrow') {
    const [a, b] = path,
      angle = Math.atan2(b.y - a.y, b.x - a.x)
    const tip = (delta: number) =>
      [1000 * b.x - 26 * Math.cos(angle + delta), 1000 * b.y - 26 * Math.sin(angle + delta)].join(' ')
    d += ' M' + tip(0.55) + ' L' + b.x * 1000 + ' ' + b.y * 1000 + ' L' + tip(-0.55)
  }
  return <path d={d + (closed || shape === 'polygon' ? ' Z' : '')} fillRule="evenodd" />
}
export function Drawings({
  lines,
  fog = false,
}: {
  lines: (Geometry & { color?: string })[]
  fog?: boolean
}) {
  return (
    <svg className="traces" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden>
      {lines.map((g, i) => (
        <g
          key={i}
          stroke={fog ? '#08090c' : g.color}
          fill={fog ? '#08090c' : 'none'}
          strokeWidth={fog ? 2 : 5}
        >
          <ShapePath g={g} closed={fog} />
        </g>
      ))}
    </svg>
  )
}
