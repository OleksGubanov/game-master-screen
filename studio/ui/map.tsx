import { moveToken } from '../engine/game'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  MapPin,
  Plus,
  Minus,
  Grid2x2,
  PenLine,
  ScanEye,
  EyeOff,
  Eye,
  Hand,
  MousePointer2,
  MonitorUp,
  Focus,
  Layers,
  ArrowRight,
  CloudFog,
  Undo2,
  Check,
  Users,
  Tag,
} from 'lucide-react'
import {
  active,
  asset,
  clamp,
  locate,
  visible,
  makeView,
  uid,
  home,
  type Pos,
  type Point,
} from '../data/model'
import {
  change,
  journal,
  flash,
  followPoint,
  get,
  open,
  publish,
  say,
  setCamera,
  showPoints,
  sync,
  update,
  useDesk,
  view,
} from '../engine/session'
import { project } from '../engine/frame'
import { Btn, EyeBtn, Modal, PicSelect, Field, Delete, Num } from './parts'
import { Plane, place } from './display'
const rect = (a: Pos, b: Pos) => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.abs(a.x - b.x),
  h: Math.abs(a.y - b.y),
})
type Drag = {
  start: Pos
  last: Pos
  id: string
  left: number
  top: number
  w: number
  h: number
  dx: number
  dy: number
}
export function MapArea() {
  const { s, v, cam, world, r, b, focus, edit, air } = useDesk(),
    src = asset(world, v.image)?.src || ''
  const [tool, set] = useState('hand'),
    [drag, move] = useState<Drag>(),
    [group, select] = useState<string[]>([])
  const current = edit ? tool : tool === 'point' ? 'hand' : tool
  const map = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        !map.current?.closest('.pane')?.matches(':hover,:focus-within') ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        get().modal ||
        document.activeElement?.matches('input,textarea,select')
      )
        return
      if (e.code === 'KeyA') select([])
      if (e.code === 'KeyW') set(current === 'box' ? 'hand' : 'box')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [current])
  const live = air?.source === v.id && air.kind === 'map'
  const coords = (e: PointerEvent, d: Drag) => ({
    x: clamp((e.clientX - d.left) / d.w),
    y: clamp((e.clientY - d.top) / d.h),
  })
  const ids = group.filter((id) => v.points.some((p) => p.id === id))
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-point]')?.dataset.point || ''
    const {
      left,
      top,
      width: w,
      height: h,
    } = map.current!.querySelector('.surface')!.getBoundingClientRect()
    const start = { x: (e.clientX - left) / w, y: (e.clientY - top) / h }
    if (!id && (start.x < 0 || start.x > 1 || start.y < 0 || start.y > 1)) return
    e.currentTarget.setPointerCapture(e.pointerId)
    move({ start, last: start, id, left, top, w, h, dx: cam.x, dy: cam.y })
  }
  function slide(e: PointerEvent) {
    if (!drag) return
    const p = coords(e, drag)
    move({ ...drag, last: p })
    if (!drag.id && current === 'hand' && cam.zoom > 1)
      setCamera({
        ...cam,
        x: clamp(drag.dx + drag.start.x - p.x),
        y: clamp(drag.dy + drag.start.y - p.y),
      })
  }
  function up(e: PointerEvent) {
    if (!drag) return
    const { start, id } = drag,
      p = coords(e, drag),
      area = rect(start, p),
      moved = area.w * drag.w + area.h * drag.h > 5
    move(undefined)
    if (current === 'fog' && moved) {
      change((b) => {
        ;(active(b).r.fog[v.id] ??= []).push(area)
      })
      sync()
      return
    }
    if (current === 'box' || e.shiftKey || e.altKey) {
      const found = v.points
        .filter((x) => {
          const pos = locate(x, r)
          return moved
            ? pos.x >= area.x && pos.x <= area.x + area.w && pos.y >= area.y && pos.y <= area.y + area.h
            : x.id === id
        })
        .map((p) => p.id)
      select(
        e.altKey
          ? ids.filter((x) => !found.includes(x))
          : e.shiftKey
            ? [...new Set([...ids, ...found])]
            : found,
      )
      return
    }
    if (id) {
      const point = v.points.find((p) => p.id === id)!
      if (moved) {
        if (!edit && !point.actor) return say('Для переноса улики включите правку')
        change((b) => moveToken(b, id, p, edit))
        sync()
        return
      }
      update({ focus: point.actor || id })
      if (point.actor) open('actor', point.actor)
      else open('point', id)
      return
    }
    select([])
    update({ focus: '' })
    if (current === 'point') {
      open('point', p.x + ',' + p.y)
      set('hand')
    }
  }
  function zoom(z: number) {
    setCamera(z <= 1 ? home : { ...cam, zoom: clamp(z, 1, 8) })
  }
  const area = drag && rect(drag.start, drag.last)
  return (
    <div className="column maparea">
      <div className="row wrap toolbar">
        <select
          className="grow"
          aria-label="Вид карты"
          value={v.id}
          onChange={(e) => view(e.target.value)}
        >
          {s.views.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        {edit && <Btn icon={PenLine} title="Виды и фон карты" onClick={() => open('view')} />}
        <Btn
          icon={Grid2x2}
          title="Сетка"
          aria-pressed={v.grid}
          onClick={() => {
            change((b) => {
              active(b).v.grid = !v.grid
            })
            sync()
          }}
        />
        <Btn
          icon={MonitorUp}
          className={live ? 'live' : 'primary'}
          disabled={!src}
          title="Показать этот вид на экране игроков"
          onClick={() => publish(project(b))}
        >
          {live ? 'В эфире' : 'Показать'}
        </Btn>
      </div>
      <div
        className="canvas"
        ref={map}
        onPointerDown={down}
        onPointerMove={slide}
        onPointerUp={up}
        onPointerCancel={() => move(undefined)}
        onWheel={(e) => zoom(cam.zoom * Math.exp(-e.deltaY * 0.0018))}
        onContextMenu={(e) => {
          e.preventDefault()
          const id = (e.target as HTMLElement).closest<HTMLElement>('[data-point]')?.dataset.point
          if (id) open('point', id)
        }}
      >
        <Plane src={src} cam={cam} fill={false} grid={v.grid}>
          {(r.fog[v.id] || []).map((p, i) => (
            <div
              key={i}
              className="veil"
              style={{ ...place(p), width: p.w * 100 + '%', height: p.h * 100 + '%' }}
            />
          ))}
          {v.points.map((p, i) => {
            const a = world.actors.find((a) => a.id === p.actor),
              photo = asset(world, a?.photo || '')?.src
            if (a && !(r.cast?.[s.id] ?? s.actors).includes(a.id)) return null
            const on = visible(p, r)
            return (
              <button
                key={p.id}
                data-point={p.id}
                className={
                  'token ' +
                  (a ? 'person ' : '') +
                  (focus === p.id || focus === a?.id || ids.includes(p.id) ? 'selected ' : '') +
                  (on ? 'shown' : 'hidden')
                }
                style={place(drag?.id === p.id && (edit || a) ? drag.last : locate(p, r))}
                title={(a?.name || p.name) + ' · ' + (on ? 'виден' : 'скрыт') + ' · ПКМ для свойств'}
                onClick={(e) => {
                  if (!e.detail) open('point', p.id)
                }}
              >
                {photo ? <img src={photo} draggable={false} /> : p.to ? <ArrowRight size={18} /> : i + 1}
                {!on && <EyeOff size={12} />}
              </button>
            )
          })}
          {area && (current === 'box' || current === 'fog') && (
            <div
              className="rubber"
              style={{ ...place(area), width: area.w * 100 + '%', height: area.h * 100 + '%' }}
            />
          )}
        </Plane>
      </div>
      {!src && (
        <div className="emptyMap">
          <Btn
            icon={Plus}
            onClick={() => {
              update({ edit: true })
              open('view')
            }}
          >
            Выбрать карту
          </Btn>
        </div>
      )}
      <div className="zoom row">
        <Btn icon={Minus} title="Отдалить" onClick={() => zoom(cam.zoom / 1.25)} />
        <Btn title="Вся карта" onClick={() => zoom(1)}>
          {Math.round(cam.zoom * 100)}%
        </Btn>
        <Btn icon={Plus} title="Приблизить" onClick={() => zoom(cam.zoom * 1.25)} />
      </div>
      {ids.length > 0 && (
        <div className="row foot">
          <b>Выбрано · {ids.length}</b>
          <Group ids={ids} />
          <Btn onClick={() => select([])}>Снять</Btn>
        </div>
      )}
      <div className="row foot wrap">
        <Btn
          icon={Hand}
          title="Перемещать карту"
          aria-pressed={current === 'hand'}
          onClick={() => set('hand')}
        />
        <Btn
          icon={MousePointer2}
          title="W · Рамка · Shift добавить · Alt вычесть · A сбросить"
          aria-pressed={current === 'box'}
          onClick={() => set('box')}
        >
          Выбрать
        </Btn>
        {edit && (
          <Btn icon={MapPin} aria-pressed={current === 'point'} onClick={() => set('point')}>
            Точка
          </Btn>
        )}
        <Btn
          icon={CloudFog}
          title="Закрыть прямоугольник у игроков"
          aria-pressed={current === 'fog'}
          onClick={() => set('fog')}
        >
          Туман
        </Btn>
        {!!r.fog[v.id]?.length && (
          <Btn
            icon={Undo2}
            title="Убрать последний участок тумана"
            onClick={() => {
              change((b) => {
                active(b).r.fog[v.id].pop()
              })
              sync()
            }}
          />
        )}
        <div className="grow" />
        <Btn
          icon={Focus}
          aria-pressed={b.output.follow}
          title="Передавать масштаб и центр вида игрокам"
          onClick={() => {
            change((b) => {
              b.output.follow = !b.output.follow
            })
            sync(true)
          }}
        >
          Моя камера
        </Btn>
      </div>
    </div>
  )
}
function Group({ ids }: { ids: string[] }) {
  return (
    <>
      <Btn title="Показать группу" icon={Eye} onClick={() => showPoints(ids, true)} />
      <Btn title="Скрыть группу" icon={EyeOff} onClick={() => showPoints(ids, false)} />
      <Btn icon={ScanEye} title="Мигнуть игрокам" onClick={() => flash(ids)} />
    </>
  )
}
export function Actions() {
  const { v, world } = useDesk()
  const groups = world.tags
    .map((t) => ({ t, ids: v.points.filter((p) => p.tags.includes(t)).map((p) => p.id) }))
    .filter((x) => x.ids.length)
  return (
    <div className="stack">
      {groups.map(({ t, ids }) => (
        <div key={t} className="row">
          <b className="grow">
            {t} · {ids.length}
          </b>
          <Group ids={ids} />
        </div>
      ))}
      {!groups.length && <small>Добавьте теги в свойствах точки</small>}
    </div>
  )
}
export function Index() {
  const { s, v, r, world, edit } = useDesk()
  return (
    <div className="pad stack">
      {s.views.map((x) => (
        <Btn key={x.id} icon={Layers} aria-pressed={x === v} onClick={() => view(x.id)}>
          {x.name}
        </Btn>
      ))}
      <div className="row">
        <h4 className="grow">Точки и фигуры</h4>
        {edit && (
          <Btn icon={Plus} onClick={() => open('point')}>
            Точка
          </Btn>
        )}
      </div>
      {v.points.map((p) => (
        <div key={p.id} className="row">
          <Btn className="grow start" icon={p.actor ? Users : MapPin} onClick={() => followPoint(p.id)}>
            {world.actors.find((a) => a.id === p.actor)?.name || p.name}
          </Btn>
          <EyeBtn on={visible(p, r)} click={() => showPoints([p.id], !visible(p, r))} />
        </div>
      ))}
      <h4>Группы</h4>
      <Actions />
    </div>
  )
}
export function PointEditor() {
  const { detail, r, v, s, edit, world, air, paused } = useDesk(),
    p = v.points.find((p) => p.id === detail),
    [x, y] = detail.includes(',') ? detail.split(',').map(Number) : [0.5, 0.5]
  const [a, set] = useState<Point>(
      p ? { ...p, ...locate(p, r) } : { id: uid(), x, y, name: '', tags: [], visible: false, note: '' },
    ),
    [tag, input] = useState('')
  const link = s.views.find((w) => w.id === a.to),
    owner = world.actors.find((t) => t.id === r.items[a.id])
  function save() {
    change((b) => {
      const { v, r } = active(b)
      const next = { ...a, name: a.name || world.actors.find((x) => x.id === a.actor)?.name || 'Точка' }
      if (p) v.points[v.points.findIndex((x) => x.id === p.id)] = next
      else v.points.push(next)
      delete r.positions[a.id]
    })
    update({ modal: undefined, focus: a.id })
  }
  return (
    <Modal title={p?.name || 'Новая точка'}>
      {p && (
        <>
          <small>
            Точка · {v.name} —{' '}
            {air?.source === v.id && !paused ? 'карта в эфире' : 'изменения для следующего показа'}
          </small>
          {p.collection && (
            <Btn icon={Layers} onClick={() => open('collection', p.collection)}>
              Карточки · {p.collection.split(' / ').at(-1)}
            </Btn>
          )}
          <div className="row wrap">
            <EyeBtn on={visible(p, r)} click={() => showPoints([p.id], !visible(p, r))} />
            {visible(p, r) ? 'Видно игрокам' : 'Скрыто'}
            <Btn icon={ScanEye} disabled={air?.source !== v.id || paused} onClick={() => flash([p.id])}>
              Мигнуть игрокам
            </Btn>
            {link && (
              <Btn icon={ArrowRight} onClick={() => view(link.id)}>
                {link.name}
              </Btn>
            )}
          </div>
          {!edit && (
            <>
              <p>{p.note}</p>
              <small>{p.tags.join(' · ')}</small>
            </>
          )}
          {!p.actor && (
            <Field label="У кого предмет">
              <select
                value={owner?.id || ''}
                onChange={(e) => {
                  const id = e.target.value
                  change((b) => {
                    active(b).r.items[p.id] = id
                  })
                  journal(p.name + ' → ' + (world.actors.find((a) => a.id === id)?.name || 'Возвращено'))
                }}
              >
                <option value="">На месте</option>
                {world.actors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </>
      )}
      {edit && (
        <>
          <input
            placeholder="Название"
            value={a.name}
            onChange={(e) => set({ ...a, name: e.target.value })}
          />
          <textarea
            placeholder="Подробности для мастера"
            rows={3}
            value={a.note}
            onChange={(e) => set({ ...a, note: e.target.value })}
          />
          <div className="row">
            <Field label="X, %">
              <Num
                min={0}
                max={100}
                value={+(a.x * 100).toFixed(2)}
                set={(x) => set({ ...a, x: x / 100 })}
              />
            </Field>
            <Field label="Y, %">
              <Num
                min={0}
                max={100}
                value={+(a.y * 100).toFixed(2)}
                set={(y) => set({ ...a, y: y / 100 })}
              />
            </Field>
          </div>
          <Field label="Фигура">
            <select
              value={a.actor || ''}
              onChange={(e) => set({ ...a, actor: e.target.value || undefined })}
            >
              <option value="">Без персонажа</option>
              {world.actors
                .filter((x) => s.actors.includes(x.id))
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Переход">
            <select value={a.to || ''} onChange={(e) => set({ ...a, to: e.target.value || undefined })}>
              <option value="">Без перехода</option>
              {s.views
                .filter((x) => x !== v)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </select>
          </Field>
          <div className="row wrap">
            {world.tags.map((t) => (
              <Btn
                key={t}
                icon={Tag}
                aria-pressed={a.tags.includes(t)}
                onClick={() =>
                  set({
                    ...a,
                    tags: a.tags.includes(t) ? a.tags.filter((x) => x !== t) : [...a.tags, t],
                  })
                }
              >
                {t}
              </Btn>
            ))}
          </div>
          <div className="row">
            <input value={tag} placeholder="Новый тег" onChange={(e) => input(e.target.value)} />
            <Btn
              icon={Plus}
              disabled={!tag.trim() || world.tags.includes(tag.trim())}
              onClick={() => {
                change((b) => {
                  b.world.tags.push(tag.trim())
                })
                set({ ...a, tags: [...a.tags, tag.trim()] })
                input('')
              }}
            >
              Добавить
            </Btn>
          </div>
          <div className="row">
            {p && (
              <Delete
                run={() => {
                  change((b) => {
                    const { s, v } = active(b)
                    v.points = v.points.filter((x) => x.id !== p.id)
                    for (const block of s.blocks) if (block.point === p.id) delete block.point
                  })
                  open()
                }}
              />
            )}
            <div className="grow" />
            <Btn icon={Check} className="accent" onClick={save}>
              Сохранить
            </Btn>
          </div>
        </>
      )}
    </Modal>
  )
}
export function ViewEditor() {
  const { v } = useDesk()
  return (
    <Modal title="Вид сцены">
      <Field label="Название">
        <input
          value={v.name}
          onChange={(e) =>
            change((b) => {
              active(b).v.name = e.target.value
            })
          }
        />
      </Field>
      <Field label="Карта или иллюстрация">
        <PicSelect
          value={v.image}
          set={(id) =>
            change((b) => {
              active(b).v.image = id
            })
          }
        />
      </Field>
      <small>Добавить свои изображения можно в «Материалах».</small>
      <Btn
        icon={Plus}
        onClick={() =>
          change((b) => {
            const { s } = active(b),
              v = makeView('Новый вид')
            s.views.push(v)
            b.desk.view[s.id] = v.id
          })
        }
      >
        Создать ещё один вид
      </Btn>
      <Btn className="accent" onClick={() => open()}>
        Готово
      </Btn>
    </Modal>
  )
}
