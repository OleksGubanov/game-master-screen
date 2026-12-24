import { useId } from 'react'
import { gridOf, lattice } from '../engine/grid'
import type { Grid } from '../data/model'
import { useDesk } from '../engine/session'
import { onBoard } from '../engine/commands'
import type { Badge } from '../engine/frame'
import { Num } from './parts'

export function Net({ g, aspect }: { g: Grid; aspect: number }) {
  const id = useId()
  const { w, h, ox, oy, r } = lattice(g)
  const dx = r / 2,
    dy = g.size * 5
  const path =
    g.type === 'square'
      ? 'M0 0H' + w + 'V' + h + 'H0Z'
      : 'M' +
        [
          [-dx, dy],
          [dx, dy],
          [r, 0],
          [2 * r, 0],
          [2.5 * r, dy],
          [2 * r, dy * 2],
          [r, dy * 2],
          [dx, dy],
        ]
          .map(([x, y]) => (g.type === 'flat' ? x + ',' + y : y + ',' + x))
          .join('L')
  return (
    <svg
      className="mesh"
      viewBox={'0 0 1000 ' + 1000 / aspect}
      preserveAspectRatio="none"
      opacity={g.opacity}
    >
      <defs>
        <pattern id={id} x={ox} y={oy} width={w} height={h} patternUnits="userSpaceOnUse">
          <path d={path} stroke={g.color} strokeWidth={g.width} fill="none" />
          {g.type !== 'square' && (
            <path
              d={
                g.type === 'flat'
                  ? 'M' + 2.5 * r + ' ' + dy + 'H' + w
                  : 'M' + dy + ' ' + 2.5 * r + 'V' + h
              }
              stroke={g.color}
              strokeWidth={g.width}
            />
          )}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={'url(#' + id + ')'} />
    </svg>
  )
}
export function GridFields() {
  const { b, v } = useDesk(),
    g = gridOf(v)
  function set(values: Partial<Grid>, enabled = v.grid) {
    void onBoard(b, { id: 'map.grid', enabled, mesh: { ...g, ...values } })
  }
  return (
    <div className="stack gridFields">
      <label>
        <input type="checkbox" checked={v.grid} onChange={() => set({}, !v.grid)} /> Видна мастеру
      </label>
      <label>
        <input type="checkbox" checked={g.players} onChange={() => set({ players: !g.players })} /> Видна
        игрокам
      </label>
      <label>
        <input type="checkbox" checked={g.snap} onChange={() => set({ snap: !g.snap })} /> Привязка к
        центрам
      </label>
      <select
        aria-label="Тип сетки"
        value={g.type}
        onChange={(e) => set({ type: e.target.value as Grid['type'] })}
      >
        <option value="square">Квадрат</option>
        <option value="flat">Гекс · грань сверху</option>
        <option value="pointy">Гекс · вершина сверху</option>
      </select>
      <small>Размер и смещения в % ширины изображения</small>
      {(
        [
          ['size', 'Размер', 0.5, 100],
          ['x', 'Сдвиг X', -100, 100],
          ['y', 'Сдвиг Y', -100, 100],
          ['width', 'Толщина', 0.25, 10],
        ] as const
      ).map(([key, label, min, max]) => (
        <label key={key} className="row">
          {label}
          <Num value={g[key]} min={min} max={max} set={(n) => set({ [key]: n })} />
        </label>
      ))}
      <label className="row">
        Цвет
        <input type="color" value={g.color} onChange={(e) => set({ color: e.target.value })} />
      </label>
      <label>
        Непрозрачность · {Math.round(g.opacity * 100)}%
        <input
          type="range"
          min="0"
          max="100"
          value={g.opacity * 100}
          onChange={(e) => set({ opacity: +e.target.value / 100 })}
        />
      </label>
    </div>
  )
}
export function TokenLabel({ data }: { data?: Badge }) {
  return data ? (
    <span className="tokenLabel">
      {data.name} {data.hp}
      {data.bar !== undefined && (
        <i>
          <b style={{ width: 100 * data.bar + '%' }} />
        </i>
      )}
      {data.states && <strong>● {data.states}</strong>}
    </span>
  ) : null
}
