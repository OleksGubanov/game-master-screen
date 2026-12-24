import { useState } from 'react'
import { type Book, type Point, type Pos, type Actor, type View } from '../data/model'
import { execute, locationOf, onBoard } from '../engine/commands'
import { defaults } from '../engine/board'
import { useDesk } from '../engine/session'
import { Btn, Field, Num, PicSelect } from './parts'
import { Picture } from './display'
export function Health({ a }: { a: Actor }) {
  const { b, r } = useDesk()
  const [value, set] = useState(1)
  const condition = r.conditions?.[a.id] ?? ''
  const adjust = (delta: number) =>
    execute({ ...locationOf(b), id: 'actor.adjustHP', actor: a.id, delta })
  return (
    <div className="stack">
      <b>
        {a.name} · {r.hp[a.id] ?? a.hp} / {a.hp} HP
      </b>
      <Field label="Количество HP">
        <Num min={1} max={Number.MAX_SAFE_INTEGER} value={value} set={set} />
      </Field>
      <div className="row">
        <Btn onClick={() => adjust(-value)}>Урон</Btn>
        <Btn onClick={() => adjust(value)}>Лечение</Btn>
      </div>
      <Field label="Состояния">
        <input
          key={a.id + condition}
          defaultValue={condition}
          placeholder="Например, отравлен"
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          onBlur={(e) => {
            if (condition !== e.target.value)
              void onBoard(b, { id: 'actor.conditions', actor: a.id, text: e.target.value })
          }}
        />
      </Field>
    </div>
  )
}
export function ViewSettings() {
  const { v, b, air, curtain, paused, connected, confirmed, revision } = useDesk()
  return (
    <div className="stack">
      <b>
        Контроль кадра ·{' '}
        {!connected
          ? 'нет окна'
          : curtain
            ? 'скрыт'
            : paused
              ? 'пауза'
              : confirmed === revision
                ? 'подтверждён'
                : 'ожидание'}
      </b>
      <div style={{ position: 'relative', height: 155, background: '#000' }}>
        <Picture f={curtain || !connected ? undefined : air} paused />
      </div>
      <label>
        <input
          type="checkbox"
          checked={b.output.follow}
          onChange={() => onBoard(b, { id: 'map.follow', value: !b.output.follow })}
        />{' '}
        Передавать мой вид
      </label>
      {(['master', 'players'] as const).map((side) => {
        const flags = (v.labels ?? defaults)[side]
        return (
          <div key={side} className="stack">
            <b>{side === 'master' ? 'Мастер' : 'Игроки · видимые фигуры'}</b>
            {(['name', 'hp', 'bar', 'states'] as const).map((key, i) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={flags[key]}
                  onChange={() =>
                    onBoard(b, {
                      id: 'map.labels',
                      audience: side,
                      flags: { ...flags, [key]: !flags[key] },
                    })
                  }
                />{' '}
                {['Имена', 'Точные HP', 'Полосы HP', 'Состояния'][i]}
              </label>
            ))}
          </div>
        )
      })}
    </div>
  )
}
export type Placement = 'actor' | 'token' | 'point' | 'door'
export const kinds = { actor: 'Персонаж', token: 'Токен', point: 'Точка', door: 'Переход' }
export function placementOptions(
  v: View,
  actors: Actor[],
  views: View[],
  r: Book['runs'][number],
  party: Actor[],
) {
  return {
    actors: actors.filter(
      (a) => !party.includes(a) || !v.points.some((p) => p.actor === a.id && !r.removed?.[p.id]),
    ),
    views: views.filter((x) => x !== v),
  }
}
export function PlacementFields({
  kind,
  value,
  set,
}: {
  kind: Placement
  value: string
  set: (id: string) => void
}) {
  const { world, r, s, v, party } = useDesk()
  const options = placementOptions(v, world.actors, s.views, r, party)
  const list = kind === 'actor' ? options.actors : options.views
  return (
    <div className="row wrap">
      <b>{kinds[kind]}</b>
      {kind === 'token' ? (
        <PicSelect value={value} set={set} />
      ) : (
        kind !== 'point' &&
        (list.length ? (
          <select aria-label={kinds[kind]} value={value} onChange={(e) => set(e.target.value)}>
            {list.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        ) : (
          <small>
            {kind === 'actor'
              ? 'Добавьте героя в состав сцены или уберите уже размещённую фигуру'
              : 'Создайте ещё один вид в F2'}
          </small>
        ))
      )}
      {kind === 'actor' && list.length > 0 && !party.some((a) => a.id === value) && (
        <small>Будет добавлен в состав партии этой сцены</small>
      )}
      <small>Щёлкните на карте · скрыто от игроков · Esc</small>
    </div>
  )
}
export function copyPoint(source: Point, pos: Pos, id: string): Point {
  return {
    ...source,
    id,
    name: source.name + ' · 2',
    visible: false,
    x: Math.min(1, pos.x + 0.04),
    y: Math.min(1, pos.y + 0.04),
  }
}
