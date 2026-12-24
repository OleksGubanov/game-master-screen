import { onBoard, execute, visibilityCommand } from '../engine/commands'
import { gridOf } from '../engine/grid'
import { hasMap } from '../engine/frame'
import { useState } from 'react'
import {
  Eye,
  EyeOff,
  ScanEye,
  Tag,
  CloudFog,
  PenLine,
  MapPin,
  Users,
  ChevronRight,
  ArrowRight,
  Plus,
  LocateFixed,
  Copy,
  Trash2,
  LockKeyhole,
  Move,
  Grid2x2,
} from 'lucide-react'
import { locate, visible, uid, type Layer, type Point } from '../data/model'
import { bounds, layerList, revealed, masks, inside } from '../engine/layers'
import { useDesk, get, update, flash, view, setCamera } from '../engine/session'
import { Btn, EyeBtn } from './parts'

export const tones = ['#ffd187', '#f38879', '#7fd3ab', '#76bbff', '#cb97ee', '#ffffff']
export function Group({ ids }: { ids: string[] }) {
  const { b, r, v, air, paused, curtain } = useDesk()
  const n = v.points.filter((p) => ids.includes(p.id) && visible(p, r)).length
  const all = n === ids.length
  return (
    <>
      <Btn
        aria-pressed={all ? true : n ? 'mixed' : false}
        icon={n ? Eye : EyeOff}
        title={all ? 'Скрыть группу' : 'Показать группу'}
        onClick={() => execute(visibilityCommand(b, ids))}
      >
        {n}/{ids.length}
      </Btn>
      <Btn
        icon={ScanEye}
        disabled={!hasMap(air, v.id) || paused || curtain}
        title="Мигнуть игрокам"
        onClick={() => flash(ids)}
      />
    </>
  )
}
export function Actions({ tagsOnly = false }: { tagsOnly?: boolean }) {
  const { v, r, world } = useDesk()
  const groups = world.tags
    .map((t) => ({
      t,
      ids: v.points.filter((p) => !r.removed?.[p.id] && p.tags.includes(t)).map((p) => p.id),
    }))
    .filter((x) => x.ids.length)
  const fog = layerList(v, r).filter((l) => l.kind === 'fog')
  return (
    <div className="stack quickZones">
      {!tagsOnly && fog.length > 0 && (
        <div className="row wrap">
          {fog.map((l) => (
            <LayerEye key={l.id} l={l} label />
          ))}
        </div>
      )}
      <div className="taggroups">
        {groups.map(({ t, ids }) => (
          <div className="row" key={t}>
            <b className="grow">{t}</b>
            <Group ids={ids} />
          </div>
        ))}
      </div>
      {!groups.length && !fog.length && <small>Создайте зону тумана или назначьте тег точке</small>}
    </div>
  )
}
export function LayerEye({ l, label = false }: { l: Layer; label?: boolean }) {
  const { b, r } = useDesk(),
    on = revealed(l, r)
  const fog = l.kind === 'fog'
  return (
    <Btn
      className="layerEye"
      title={
        (fog
          ? on
            ? 'Закрыть туманом'
            : 'Открыть участок'
          : on
            ? 'Скрыть рисунок'
            : 'Показать рисунок') +
        ' · ' +
        l.name
      }
      aria-pressed={on}
      icon={on ? Eye : EyeOff}
      onClick={() => execute(visibilityCommand(b, [l.id]))}
    >
      {label ? l.name : null}
      {label && l.shortcut && <kbd>Alt+{l.shortcut}</kbd>}
    </Btn>
  )
}
export function mutateLayer(l: Layer, edit: (l: Layer) => void, record = true) {
  const layer = { ...l, path: record ? [...l.path] : l.path }
  edit(layer)
  void onBoard(get().b, { id: 'map.saveLayer', layer, create: false })
}
export function LayerFields({ l }: { l: Layer }) {
  const { b, v, r, edit } = useDesk(),
    fixed = v.layers?.some((x) => x.id === l.id) && !edit
  const [armed, arm] = useState(false)
  const center = bounds(l.path)
  return (
    <div className="stack layerFields">
      <div className="row">
        <input
          aria-label="Имя объекта"
          disabled={fixed}
          value={l.name}
          onChange={(e) =>
            mutateLayer(
              l,
              (x) => {
                x.name = e.target.value
              },
              false,
            )
          }
        />
        <Btn
          title="Найти на карте"
          icon={LocateFixed}
          onClick={() => setCamera({ x: center.cx, y: center.cy, zoom: 1.45 })}
        />
      </div>
      {fixed ? (
        <small>
          <LockKeyhole size={13} /> Геометрия сцены · для изменения F2
        </small>
      ) : (
        <>
          <div className="row wrap">
            <Move size={15} />
            <small>Тяните фигуру или узлы на карте</small>
          </div>
          {l.kind === 'fog' && (
            <label className="row">
              <small>Клавиша зоны</small>
              <select
                aria-label="Клавиша зоны"
                className="grow"
                value={l.shortcut || 0}
                onChange={(e) =>
                  mutateLayer(l, (x) => {
                    x.shortcut = Number(e.target.value) || undefined
                  })
                }
              >
                <option value="0">Без клавиши</option>
                {Array.from({ length: 9 }, (_, i) => (
                  <option
                    key={i}
                    disabled={layerList(v, r).some(
                      (other) => other.id !== l.id && other.shortcut === i + 1,
                    )}
                    value={i + 1}
                  >
                    Alt + {i + 1}
                  </option>
                ))}
              </select>
            </label>
          )}
          {(l.shape === 'polygon' || l.shape === 'free') && (
            <small>ПКМ по узлу удаляет вершину. Плюс добавляет новую.</small>
          )}
          {l.kind === 'ink' && (
            <div className="row wrap">
              {tones.map((c) => (
                <button
                  key={c}
                  className="tone"
                  title={c}
                  style={{ background: c }}
                  aria-pressed={l.color === c}
                  onClick={() =>
                    mutateLayer(l, (x) => {
                      x.color = c
                    })
                  }
                />
              ))}
            </div>
          )}
          <div className="row wrap">
            <Btn
              icon={Copy}
              onClick={() => {
                const next = {
                  ...l,
                  id: uid(),
                  shortcut: undefined,
                  name: l.name + ' · 2',
                  visible: false,
                }
                void onBoard(b, { id: 'map.saveLayer', layer: next, create: true })
                update({ focus: next.id })
              }}
            >
              Копия
            </Btn>
            <Btn
              className="danger"
              icon={Trash2}
              onClick={() => {
                if (!armed) {
                  arm(true)
                  return
                }
                void onBoard(b, { id: 'map.removeLayer', key: l.id })
                update({ focus: '' })
              }}
            >
              {armed ? 'Подтвердить' : 'Удалить'}
            </Btn>
          </div>
        </>
      )}
    </div>
  )
}
export function Index({
  inspectPoint,
  context,
  add,
}: {
  inspectPoint?: (id: string) => void
  context?: (e: React.MouseEvent, id: string) => void
  add?: () => void
} = {}) {
  const { b, s, v, world, edit, r, focus, air, curtain, connected, paused, confirmed, revision } =
      useDesk(),
    [q, set] = useState('')
  const layers = layerList(v, r),
    zones = masks(v, r)
  const name = (p: Point | Layer) =>
    ('actor' in p && world.actors.find((a) => a.id === p.actor)?.name) || p.name
  const all: [string, (Point | Layer)[]][] = [
    ['Туман войны', layers.filter((l) => l.kind === 'fog')],
    ['Рисунки', layers.filter((l) => l.kind === 'ink')],
    ['Фигуры', v.points.filter((p) => p.actor || p.token)],
    ['Точки', v.points.filter((p) => !p.actor && !p.to && !p.token)],
    ['Переходы', v.points.filter((p) => p.to)],
  ]
  return (
    <div className="outliner stack pad">
      <div className="row">
        <select aria-label="Вид дерева" value={v.id} onChange={(e) => view(e.target.value)}>
          {s.views.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        {(edit || add) && (
          <Btn icon={Plus} onClick={add ?? (() => update({ inspectPoint: 'new' }))}>
            Точка
          </Btn>
        )}
      </div>
      <div className="row">
        <input
          type="search"
          value={q}
          placeholder="Найти объект…"
          onChange={(e) => set(e.target.value)}
        />
        <Btn
          aria-pressed={v.grid}
          icon={Grid2x2}
          title="Сетка"
          onClick={() => {
            void onBoard(b, { id: 'map.grid', mesh: gridOf(v), enabled: !v.grid })
          }}
        />
      </div>
      <small>
        {hasMap(air, v.id) && !curtain
          ? paused
            ? 'Пауза'
            : connected && confirmed === revision
              ? 'В эфире'
              : 'В кадре'
          : 'Подготовка вида'}{' '}
        · глаз показывает видимость игрокам
      </small>
      {all.map(([label, objects]) => {
        const rows = objects
          .filter((x) => !r.removed?.[x.id])
          .filter((x) =>
            (name(x) + ' ' + ('tags' in x ? x.tags.join(' ') : ''))
              .toLowerCase()
              .includes(q.toLowerCase()),
          )
        if (q && !rows.length) return null
        return (
          <details open key={label + q}>
            <summary>
              <ChevronRight size={15} />
              {label}
              <span>{rows.length}</span>
            </summary>
            {!rows.length && <small>Пока пусто</small>}
            {rows.map((x) => {
              const selected = focus === x.id || !!('actor' in x && x.actor === focus)
              const isLayer = 'kind' in x
              const buried = !isLayer && zones.some((z) => inside(locate(x, r), z))
              const Icon = isLayer
                ? x.kind === 'fog'
                  ? CloudFog
                  : PenLine
                : x.actor
                  ? Users
                  : x.to
                    ? ArrowRight
                    : MapPin
              const inspect = () =>
                inspectPoint
                  ? inspectPoint(x.id)
                  : isLayer
                    ? update({ focus: x.id })
                    : update({ inspectPoint: x.id, focus: x.id })
              return (
                <div
                  key={x.id}
                  className={'branch ' + (selected ? 'selected' : '')}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    if (context) context(e, x.id)
                    else inspect()
                  }}
                >
                  <div className="row">
                    <Btn
                      className="grow start"
                      icon={Icon}
                      onClick={() => update({ focus: selected ? '' : x.id })}
                      onDoubleClick={inspect}
                    >
                      <span>{name(x) || 'Без названия'}</span>
                    </Btn>
                    {buried && (
                      <span title="Под туманом">
                        <CloudFog size={15} />
                      </span>
                    )}
                    {isLayer && x.shortcut && <kbd>Alt+{x.shortcut}</kbd>}
                    {isLayer ? (
                      <LayerEye l={x} />
                    ) : (
                      <>
                        <Btn icon={PenLine} title={'Свойства · ' + name(x)} onClick={inspect} />
                        <EyeBtn on={visible(x, r)} click={() => execute(visibilityCommand(b, [x.id]))} />
                      </>
                    )}
                  </div>
                  {selected && isLayer && <LayerFields l={x} />}
                  {selected && !isLayer && (
                    <div className="row">
                      <Btn
                        icon={LocateFixed}
                        onClick={() => {
                          const { x: cx, y } = locate(x, r)
                          setCamera({ x: cx, y, zoom: 1.6 })
                        }}
                      >
                        К объекту
                      </Btn>
                      <Btn icon={ScanEye} onClick={() => flash([x.id])}>
                        Мигнуть
                      </Btn>
                    </div>
                  )}
                </div>
              )
            })}
          </details>
        )
      })}
      <details>
        <summary>
          <Tag size={15} />
          Теги
        </summary>
        <Actions tagsOnly />
      </details>
    </div>
  )
}
