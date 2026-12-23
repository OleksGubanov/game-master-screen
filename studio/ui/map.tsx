import { fieldGesture } from './parts'
import { execute, locationOf, sendFrame, visibilityCommand } from '../engine/commands'
import { registerMap } from '../shortcuts'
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
  Focus,
  Layers,
  ArrowRight,
  CloudFog,
  Undo2,
  Check,
  Tag,
  ListTree,
  X,
  Pencil,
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
  type Layer,
  type Shape,
} from '../data/model'
import {
  change,
  journal,
  flash,
  open,
  say,
  setCamera,
  update,
  useDesk,
  view,
} from '../engine/session'
import { Btn, EyeBtn, Modal, PicSelect, Field, Delete, Num } from './parts'
import { Plane, place } from './display'
import { hasMap } from '../engine/frame'
import { masks, bounds, layerList, revealed, movePath, inside } from '../engine/layers'
import { ShapePath } from './shapes'
import { Group, LayerEye, mutateLayer, tones } from './outline'
export { Actions, Index } from './outline'
const shapes = {
  rect: 'Рамка',
  ellipse: 'Эллипс',
  polygon: 'Многоугольник',
  free: 'От руки',
  line: 'Линия',
  arrow: 'Стрелка',
}
const picks = { box: 'Рамка', lasso: 'Лассо', circle: 'Круг' }
type Tool = 'hand' | 'point' | 'ink' | 'fog' | keyof typeof picks
type Drag = {
  start: Pos
  last: Pos
  id: string
  box: DOMRect
  base: Pos
  trail: Pos[]
  layer?: Layer
  vertex: number
}
const pointAt = (e: PointerEvent, d: DOMRect) => ({
  x: clamp((e.clientX - d.left) / d.width),
  y: clamp((e.clientY - d.top) / d.height),
})
function moved(d: Drag) {
  if (!d.layer) return []
  const path = d.layer.path
  return d.vertex >= 0
    ? path.map((p, i) => (i === d.vertex ? d.last : p))
    : movePath(path, d.last.x - d.start.x, d.last.y - d.start.y)
}
function valid(shape: Shape, pts: Pos[], fog: boolean) {
  if (pts.length < 2) return false
  const { w, h } = bounds(pts)
  return (
    Math.max(w, h) > 0.003 &&
    (!fog || (w > 0.003 && h > 0.003 && (!['free', 'polygon'].includes(shape) || pts.length > 2)))
  )
}
export function MapArea() {
  const { v, r, world } = useDesk()
  return <Board key={[world.id, r.id, v.id].join(':')} />
}
function Board() {
  const { s, v, cam, world, r, focus, edit, air, curtain, b, connected, confirmed, revision } = useDesk(),
    src = asset(world, v.image)?.src || ''
  const [tool, choose] = useState<Tool>('hand'),
    [drag, move] = useState<Drag>(),
    [group, select] = useState<string[]>([]),
    [fogShape, fogType] = useState<Shape>('rect'),
    [inkShape, inkType] = useState<Shape>('line'),
    [color, tint] = useState(tones[0]),
    [poly, add] = useState<Pos[]>([])
  const shape = tool === 'fog' ? fogShape : inkShape,
    draw = tool === 'fog' || tool === 'ink',
    picker = tool in picks
  const map = useRef<HTMLDivElement>(null)
  const layers = layerList(v, r),
    selected = layers.find((l) => l.id === focus),
    live = hasMap(air, v.id) && !curtain
  const canMove = (l: Layer) => edit || !v.layers?.some((x) => x.id === l.id)
  function set(t: Tool) {
    move(undefined)
    add([])
    choose(t)
  }
  function create(path: Pos[]) {
    if (!valid(shape, path, tool === 'fog')) return say('Добавьте точки для контура')
    const l: Layer = {
      id: uid(),
      name:
        (tool === 'fog' ? 'Зона' : shapes[shape]) +
        ' ' +
        (1 + layers.filter((l) => l.kind === tool).length),
      path,
      shape,
      kind: tool === 'fog' ? 'fog' : 'ink',
      visible: tool === 'ink' && !edit,
      color,
    }
    change((b) => {
      const { v, r } = active(b)
      const list = edit ? (v.layers ??= []) : ((r.layers ??= {})[v.id] ??= [])
      list.push(l)
    })
    update({ focus: l.id })
    set('hand')
  }
  useEffect(() => {
    const clearSelection = () => {
      select([])
      update({ focus: '' })
    }
    return registerMap(map.current!, (code) => {
      if (code === 'Escape' && (tool !== 'hand' || drag || group.length || focus))
        return () => {
          set('hand')
          clearSelection()
        }
      if (code === 'Enter' && poly.length) return () => create(poly)
      if (code === 'Backspace' && poly.length) return () => add(poly.slice(0, -1))
      if (drag || poly.length) return
      if (code === 'KeyA') return clearSelection
      if (code === 'KeyW')
        return () => set(tool === 'box' ? 'lasso' : tool === 'lasso' ? 'circle' : 'box')
      if (code === 'KeyB') return () => set('box')
      if (code === 'KeyL') return () => set('lasso')
      if (code === 'KeyC') return () => set('circle')
    })
  })
  useEffect(() => {
    set('hand')
  }, [edit])
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || drag) return
    const target = e.target as Element
    if (target.closest('.zoneButton,.addNode')) return
    const box = map.current!.querySelector('.surface')!.getBoundingClientRect()
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      return
    const start = pointAt(e, box)
    if (draw && shape === 'polygon') {
      if (
        poly.length >= 3 &&
        Math.hypot((start.x - poly[0].x) * box.width, (start.y - poly[0].y) * box.height) < 12
      )
        create(poly)
      else if (poly.length < 4096) add([...poly, start])
      return
    }
    const id = target.closest<HTMLElement>('[data-point]')?.dataset.point || ''
    const layer =
      tool === 'hand'
        ? layers.find((l) => l.id === target.closest('[data-layer]')?.getAttribute('data-layer'))
        : undefined
    const vertex = Number(target.closest('[data-node]')?.getAttribute('data-node') ?? -1)
    e.currentTarget.setPointerCapture(e.pointerId)
    move({ start, last: start, id, box, base: cam, trail: [start], layer, vertex })
  }
  function sample(e: PointerEvent, d: Drag) {
    const p = pointAt(e, d.box)
    if (tool === 'ink' && e.shiftKey && (shape === 'line' || shape === 'arrow')) {
      if (Math.abs(p.x - d.start.x) > Math.abs(p.y - d.start.y)) p.y = d.start.y
      else p.x = d.start.x
    }
    const last = d.trail.at(-1)!
    const trace =
      ((draw && shape === 'free') || tool === 'lasso') &&
      d.trail.length < 4096 &&
      Math.hypot((last.x - p.x) * d.box.width, (last.y - p.y) * d.box.height) > 2
    return { ...d, last: p, trail: trace ? [...d.trail, p] : d.trail }
  }
  function slide(e: PointerEvent) {
    if (!drag) return
    const d = sample(e, drag)
    move(d)
    if (!d.id && !d.layer && tool === 'hand' && cam.zoom > 1)
      setCamera({
        ...cam,
        x: clamp(d.base.x + d.start.x - d.last.x),
        y: clamp(d.base.y + d.start.y - d.last.y),
      })
  }
  function trace(d: Drag) {
    if (tool === 'circle') {
      const t = Math.hypot((d.last.x - d.start.x) * d.box.width, (d.last.y - d.start.y) * d.box.height)
      return [-1, 1].map((sign) => ({
        x: d.start.x + (sign * t) / d.box.width,
        y: d.start.y + (sign * t) / d.box.height,
      }))
    }
    return (draw && shape === 'free') || tool === 'lasso' ? d.trail : [d.start, d.last]
  }
  const picking = tool === 'circle' ? 'ellipse' : tool === 'lasso' ? 'polygon' : 'rect'
  function up(e: PointerEvent) {
    if (!drag) return
    const d = sample(e, drag),
      { start, last: p, id, layer } = d
    const changed =
      Math.hypot((p.x - start.x) * d.box.width, (p.y - start.y) * d.box.height) > 4 || d.trail.length > 2
    move(undefined)
    if (draw) {
      if (changed) {
        let path = trace(d)
        if (shape === 'free') {
          const step = Math.max(1, Math.ceil(path.length / 64))
          path = path.filter((_, i) => i % step === 0 || i === path.length - 1)
        }
        create(path)
      }
      return
    }
    if (layer) {
      update({ focus: layer.id })
      if (changed && canMove(layer)) {
        const path = moved(d)
        if (valid(layer.shape, path, layer.kind === 'fog'))
          mutateLayer(layer, (l) => {
            l.path = path
          })
      }
      return
    }
    if (picker || e.shiftKey || e.altKey || e.ctrlKey) {
      const hit = v.points
        .filter((x) => !x.actor || (r.cast?.[s.id] ?? s.actors).includes(x.actor))
        .filter((x) =>
          changed ? inside(locate(x, r), { shape: picking, path: trace(d) }) : x.id === id,
        )
        .map((p) => p.id)
      select(
        e.altKey || e.ctrlKey
          ? group.filter((x) => !hit.includes(x))
          : e.shiftKey
            ? [...new Set([...group, ...hit])]
            : hit,
      )
      return
    }
    if (tool === 'point' && edit) {
      open('point', p.x + ',' + p.y)
      set('hand')
      return
    }
    if (id) {
      const point = v.points.find((p) => p.id === id)
      if (!point) return say('Объект больше не существует')
      if (changed) {
        if (!edit && !point.actor) return say('Для переноса улики включите правку')
        void execute({ id: 'map.moveToken', ...locationOf(b), point: id, x: p.x, y: p.y, author: edit })
        return
      }
      update({ focus: point.actor || id })
      if (point.actor) open('actor', point.actor)
      else open('point', id)
      return
    }
    select([])
    update({ focus: '' })
  }
  const zoom = (z: number) => setCamera(z <= 1 ? home : { ...cam, zoom: clamp(z, 1, 8) })
  const ids = group.filter((id) => v.points.some((p) => p.id === id))
  const showTree = () => {
    const el = document.querySelector<HTMLInputElement>('[data-area=index] input[type=search]')
    if (el) {
      el.focus()
      el.select()
    } else open('outline')
  }
  const mask = tool === 'fog'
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
        <Btn icon={ListTree} title="Дерево карты · Alt+T" onClick={showTree}>
          Объекты
        </Btn>
        <Btn
          icon={Grid2x2}
          title="Сетка"
          aria-pressed={v.grid}
          onClick={() => {
            change((b) => {
              active(b).v.grid = !v.grid
            })
          }}
        />
        <Btn
          icon={live ? Eye : EyeOff}
          aria-pressed={live}
          className={live ? 'live' : 'primary'}
          disabled={!src}
          title={
            live
              ? air?.plan
                ? 'Скрыть весь макет'
                : 'Скрыть карту у игроков'
              : 'Показать этот вид на экране игроков'
          }
          onClick={() => live ? execute({ id: 'screen.hide' }) : sendFrame(b, 'current')}
        >
          {live ? (air?.plan ? 'В макете' : connected && confirmed === revision ? 'В эфире' : 'В кадре') : 'Показать'}
        </Btn>
      </div>
      {draw && (
        <div className="row wrap subtools">
          <select
            className="grow"
            aria-label="Форма"
            value={shape}
            onChange={(e) => {
              add([])
              ;(mask ? fogType : inkType)(e.target.value as Shape)
            }}
          >
            {Object.entries(shapes)
              .filter(([k]) => !mask || !['line', 'arrow'].includes(k))
              .map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
          </select>
          {!mask &&
            tones.map((c) => (
              <button
                className="tone"
                key={c}
                aria-label={c}
                aria-pressed={c === color}
                style={{ background: c }}
                onClick={() => tint(c)}
              />
            ))}
          {shape === 'polygon' && (
            <>
              <Btn
                title="Убрать вершину"
                icon={Undo2}
                disabled={!poly.length}
                onClick={() => add(poly.slice(0, -1))}
              />
              <Btn icon={Check} disabled={poly.length < 3} onClick={() => create(poly)}>
                Замкнуть
              </Btn>
            </>
          )}
          <Btn icon={X} title="Отмена" onClick={() => set('hand')} />
          <small>
            {shape === 'polygon'
              ? 'Отметьте вершины и щёлкните первую или Enter'
              : mask
                ? 'Протяните контур для затемнения'
                : edit
                  ? 'Рисунок скрыт до нажатия на глаз'
                  : 'Рисунок сразу виден в эфире · Shift по оси'}{' '}
            · {edit ? 'В сцене' : 'В партии'}
          </small>
        </div>
      )}
      {picker && (
        <div className="row wrap subtools">
          {Object.entries(picks).map(([k, t]) => (
            <Btn aria-pressed={tool === k} key={k} onClick={() => set(k as Tool)}>
              {t}
            </Btn>
          ))}
          <small>Shift + · Ctrl − · A сброс</small>
        </div>
      )}
      <div
        className={'canvas ' + (tool === 'hand' ? '' : 'plot')}
        data-gesture={drag || poly.length ? true : undefined}
        ref={map}
        onPointerDown={down}
        onPointerMove={slide}
        onPointerUp={up}
        onPointerCancel={() => move(undefined)}
        onWheel={(e) => zoom(cam.zoom * Math.exp(-e.deltaY * 0.0018))}
        onContextMenu={(e) => {
          e.preventDefault()
          const target = e.target as Element,
            id = target.closest<HTMLElement>('[data-point]')?.dataset.point,
            l = target.closest('[data-layer]')?.getAttribute('data-layer')
          if (poly.length) {
            add(poly.slice(0, -1))
            return
          }
          const node = target.closest<HTMLElement>('[data-node]')
          if (
            node &&
            selected &&
            canMove(selected) &&
            (selected.shape === 'polygon' || selected.shape === 'free')
          ) {
            const path = selected.path.filter((_, i) => i !== Number(node.dataset.node))
            if (valid(selected.shape, path, selected.kind === 'fog'))
              mutateLayer(selected, (x) => {
                x.path = path
              })
            return
          }
          if (id) open('point', id)
          else if (l) update({ focus: l, modal: 'outline' })
          else set('hand')
        }}
      >
        <Plane src={src} cam={cam} fill={false} grid={v.grid}>
          <svg className="traces local" viewBox="0 0 1000 1000" preserveAspectRatio="none">
            {layers.map((l) => {
              const on = revealed(l, r),
                isFog = l.kind === 'fog',
                focused = focus === l.id
              const g = drag?.layer === l && canMove(l) ? { ...l, path: moved(drag) } : l
              return (
                <g
                  key={l.id}
                  data-layer={l.id}
                  className={
                    (isFog ? 'zone ' : 'drawing ') +
                    (isFog && !on ? 'veil ' : '') +
                    (focused ? 'focused' : '')
                  }
                  stroke={focused ? '#fff' : isFog ? '#adbdff' : l.color}
                  fill={isFog && !on ? '#0a1021' : 'none'}
                  fillOpacity=".69"
                  opacity={focused ? 1 : isFog && on ? 0.58 : !isFog && !on ? 0.45 : 1}
                  strokeWidth={focused ? 6 : 4}
                  strokeDasharray={isFog === on ? '11 8' : ''}
                >
                  <ShapePath g={g} closed={isFog} />
                </g>
              )
            })}
            {drag && (draw || picker) && (
              <g className="draftPath">
                <ShapePath g={{ shape: draw ? shape : picking, path: trace(drag) }} closed={mask} />
              </g>
            )}
            {poly.length > 0 && (
              <g className="draftPath">
                <ShapePath g={{ shape: 'polygon', path: poly }} />
                {poly.map((p, i) => (
                  <circle key={i} cx={p.x * 1000} cy={p.y * 1000} r={i ? 5 : 11} />
                ))}
              </g>
            )}
          </svg>
          {layers
            .filter((l) => l.kind === 'fog' && tool === 'hand' && focus !== l.id)
            .map((l) => {
              const { cx, y1, y2 } = bounds(l.path)
              return (
                <div
                  key={l.id}
                  style={place({ x: cx, y: y1 + (y2 - y1) * 0.21 })}
                  className="zoneButton"
                >
                  <LayerEye l={l} />
                </div>
              )
            })}
          {selected &&
            tool === 'hand' &&
            !drag &&
            canMove(selected) &&
            selected.path.length < 4096 &&
            (selected.shape === 'polygon' || selected.shape === 'free') &&
            selected.path.map((p, i, pts) => {
              const q = pts[(i + 1) % pts.length]
              if (i === pts.length - 1 && selected.kind === 'ink' && selected.shape === 'free')
                return null
              if (Math.hypot(p.x - q.x, p.y - q.y) * cam.zoom < 0.054) return null
              const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
              return (
                <Btn
                  key={'insert' + i}
                  title="Добавить вершину"
                  icon={Plus}
                  className="addNode"
                  style={place(m)}
                  onClick={() =>
                    mutateLayer(selected, (x) => {
                      x.path.splice(i + 1, 0, m)
                    })
                  }
                />
              )
            })}
          {selected &&
            tool === 'hand' &&
            canMove(selected) &&
            (drag?.layer === selected ? moved(drag) : selected.path).map((p, i) => (
              <div
                className="nodeHandle"
                key={i}
                data-layer={selected.id}
                data-node={i}
                style={place(p)}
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
      <div className="row foot wrap mapControls">
        <Btn
          icon={Hand}
          title="Перемещать карту"
          aria-pressed={tool === 'hand'}
          onClick={() => set('hand')}
        />
        <Btn
          icon={MousePointer2}
          title="Выделение · W"
          aria-pressed={picker}
          onClick={() => set(picker ? 'hand' : 'box')}
        >
          Выбор
        </Btn>
        {edit && (
          <Btn icon={MapPin} aria-pressed={tool === 'point'} onClick={() => set('point')}>
            Точка
          </Btn>
        )}
        <Btn icon={CloudFog} aria-pressed={mask} onClick={() => set(mask ? 'hand' : 'fog')}>
          Туман
        </Btn>
        <Btn
          icon={Pencil}
          aria-pressed={tool === 'ink'}
          onClick={() => set(tool === 'ink' ? 'hand' : 'ink')}
        >
          Рисовать
        </Btn>
        <div className="grow" />
        <Btn
          title="Передавать масштаб и центр вида игрокам"
          icon={Focus}
          aria-pressed={b.output.follow}
          onClick={() => {
            change((b) => {
              b.output.follow = !b.output.follow
            })
          }}
        >
          Моя камера
        </Btn>
        <div className="row zoomBar">
          <Btn icon={Minus} title="Отдалить" onClick={() => zoom(cam.zoom / 1.25)} />
          <Btn title="Вся карта" onClick={() => zoom(1)}>
            {Math.round(cam.zoom * 100)}%
          </Btn>
          <Btn icon={Plus} title="Приблизить" onClick={() => zoom(cam.zoom * 1.25)} />
        </div>
      </div>
      {ids.length > 0 && (
        <div className="row foot">
          <b>Выбрано · {ids.length}</b>
          <Group ids={ids} />
          <Btn onClick={() => select([])}>Снять</Btn>
        </div>
      )}
      {selected && !draw && (
        <div className="row foot wrap">
          <LayerEye l={selected} label />
          <small>{canMove(selected) ? 'Тяните узлы или контур' : 'F2 · правка'}</small>
          <div className="grow" />
          <Btn icon={PenLine} title="Свойства объекта" onClick={() => open('outline')} />
          <Btn icon={X} title="Снять выбор" onClick={() => update({ focus: '' })} />
        </div>
      )}
    </div>
  )
}
export function PointEditor() {
  const { b, detail, r, v, s, edit, world, air, paused, curtain, connected, confirmed, revision } = useDesk(),
    p = v.points.find((p) => p.id === detail),
    [x, y] = detail.includes(',') ? detail.split(',').map(Number) : [0.5, 0.5]
  const [a, set] = useState<Point>(
      p ? { ...p, ...locate(p, r) } : { id: uid(), x, y, name: '', tags: [], visible: false, note: '' },
    ),
    [tag, input] = useState('')
  const showing = connected && confirmed === revision && hasMap(air, v.id) && !paused && !curtain
  const link = s.views.find((w) => w.id === a.to),
    owner = world.actors.find((t) => t.id === r.items[a.id])
  function save() {
    change((b) => {
      const { v, r } = active(b)
      const next = { ...a, name: a.name || world.actors.find((x) => x.id === a.actor)?.name || 'Точка' }
      if (p) {
        const i = v.points.findIndex(x => x.id === p.id)
        if (i >= 0) v.points[i] = next
      } else v.points.push(next)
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
            {showing
              ? 'карта в эфире'
              : 'изменения для следующего показа'}
          </small>
          {p.collection && (
            <Btn icon={Layers} onClick={() => open('collection', p.collection)}>
              Карточки · {p.collection.split(' / ').at(-1)}
            </Btn>
          )}
          <div className="row wrap">
            <EyeBtn on={visible(p, r)} click={() => execute(visibilityCommand(b, [p.id]))} />
            {!visible(p, r)
              ? 'Скрыто'
              : masks(v, r).some((g) => inside(locate(p, r), g))
                ? 'Под туманом'
                : paused
                  ? 'Видимо после паузы'
                  : showing && air?.tokens.some(t => t.point === p.id) ? 'Видно на карте игроков' : 'Открыто для показа'}
            <Btn
              icon={ScanEye}
              disabled={!hasMap(air, v.id) || paused || curtain}
              onClick={() => flash([p.id])}
            >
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
                  journal(p.name + ' → ' + (world.actors.find((a) => a.id === id)?.name || 'Возвращено'),
                    { point: p.id, owner: id })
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
                    for (const run of b.runs) {
                      delete run.positions[p.id]
                      delete run.visible[p.id]
                      delete run.items[p.id]
                    }
                    for (const block of s.blocks) if (block.point === p.id) delete block.point
                  })
                  update({ focus: '', modal: undefined })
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
            }, fieldGesture(e.currentTarget))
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
