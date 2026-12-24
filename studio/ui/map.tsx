import { useMenu, usePanels, type Item } from './editor'
import { gridOf, snap } from '../engine/grid'
import { TokenLabel, GridFields } from './grid'
import { badge } from '../engine/frame'
import {
  Health,
  placementOptions,
  PlacementFields,
  ViewSettings,
  kinds,
  type Placement,
  copyPoint,
} from './tokenFields'
import { ActorCard } from './party'
import { onBoard } from '../engine/commands'
import { Users, CirclePlus } from 'lucide-react'
import { organize, execute, locationOf, sendFrame, visibilityCommand } from '../engine/commands'
import { registerEditor } from '../shortcuts'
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
  asset,
  clamp,
  locate,
  visible,
  uid,
  home,
  type Pos,
  type Point,
  type Layer,
  type Shape,
} from '../data/model'
import { journal, flash, open, say, setCamera, update, useDesk, view } from '../engine/session'
import { Btn, EyeBtn, PicSelect, Field, Delete, Num } from './parts'
import { Plane, place } from './display'
import { hasMap } from '../engine/frame'
import { masks, bounds, layerList, revealed, movePath, inside } from '../engine/layers'
import { ShapePath } from './shapes'
import { Index, LayerFields, Group, LayerEye, mutateLayer, tones } from './outline'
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
type Tool = Placement | 'pan' | 'hand' | 'point' | 'ink' | 'fog' | keyof typeof picks
type Drag = {
  start: Pos
  last: Pos
  id: string
  box: DOMRect
  base: Pos
  trail: Pos[]
  layer?: Layer
  pan: boolean
  vertex: number
}
const pointAt = (e: React.MouseEvent, d: DOMRect) => ({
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
  const {
      s,
      v,
      cam,
      world,
      r,
      focus,
      inspectPoint,
      party,
      edit,
      paused,
      air,
      curtain,
      b,
      connected,
      confirmed,
      revision,
    } = useDesk(),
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
  const panels = usePanels(world.id, ['Объекты', 'Свойства', 'Сетка', 'Вид'])
  const menu = useMenu()
  const [choice, pick] = useState('')
  const [anchor, anchorAt] = useState<Pos>()
  const [cursor, hover] = useState<Pos>()
  const [sheet, showSheet] = useState('')
  const grid = gridOf(v)
  const placing = tool in kinds ? (tool as Placement) : undefined
  const options = placementOptions(v, world.actors, s.views, r, party)
  const value =
    choice ||
    (placing === 'actor' ? options.actors[0]?.id : placing === 'door' ? options.views[0]?.id : '') ||
    ''
  const selectedPoint = v.points.find((p) => !r.removed?.[p.id] && (p.id === focus || p.actor === focus))
  const showTree = () => panels.show('Объекты')
  useEffect(() => {
    if (!inspectPoint || document.querySelector('.maparea') !== panels.root.current) return
    update({ inspectPoint: undefined })
    if (inspectPoint === 'new') {
      set('point')
      return
    }
    if (v.points.some((p) => p.id === inspectPoint)) {
      inspect(inspectPoint)
      center(inspectPoint)
    }
  }, [inspectPoint])
  function inspect(id: string, actor = '') {
    update({ focus: id })
    showSheet(actor)
    panels.show('Свойства')
  }
  function placeObject(kind: Placement, position: Pos, ref: string) {
    if ((kind === 'actor' || kind === 'door') && !ref) return say('Сначала выберите цель')
    if (kind === 'actor') {
      void onBoard(b, { id: 'map.placeActor', actor: ref, ...position }).then((result) => {
        if (result.status === 'ok') {
          set('hand')
          inspect(ref)
        }
      })
      return
    }
    const id = uid()
    const name =
      (kind === 'door' ? s.views.find((x) => x.id === ref) : asset(world, ref))?.name || kinds[kind]
    const point: Point = {
      id,
      name,
      ...position,
      tags: [],
      note: '',
      visible: false,
      token: kind === 'token',
      image: kind === 'token' && ref ? ref : undefined,
      to: kind === 'door' ? ref : undefined,
    }
    void onBoard(b, { id: 'map.savePoint', create: true, point }).then((result) => {
      if (result.status === 'ok') {
        set('hand')
        inspect(id)
      }
    })
  }
  function center(key: string) {
    const p = v.points.find((p) => p.id === key)
    const l = layers.find((l) => l.id === key)
    if (p) {
      const { x, y } = locate(p, r)
      setCamera({ x, y, zoom: Math.max(cam.zoom, 1.6) })
    } else if (l) {
      const { cx: x, cy: y } = bounds(l.path)
      setCamera({ x, y, zoom: Math.max(cam.zoom, 1.45) })
    }
  }
  function addItems(pos?: Pos): Item[] {
    return (Object.keys(kinds) as Placement[]).map((k, i) => ({
      label: kinds[k],
      key: ['P', 'K', 'I', 'J'][i],
      run: () => {
        if (pos && k === 'point') placeObject(k, pos, '')
        else {
          set(k)
          anchorAt(pos)
        }
      },
    }))
  }
  function objectItems(key: string): Item[] {
    const p = v.points.find((x) => x.id === key)
    const l = layers.find((x) => x.id === key)
    if (!p && !l) return addItems()
    const items: Item[] = [
      { label: 'Свойства', run: () => inspect(key) },
      { label: 'К объекту', key: 'F', run: () => center(key) },
    ]
    const actor = p?.actor
    if (actor)
      items.push(
        { label: 'Лист персонажа', run: () => inspect(key, actor) },
        { label: 'Здоровье и состояния', run: () => inspect(key) },
      )
    if (p?.to) items.push({ label: 'Открыть переход', run: () => view(p.to!) })
    const on = p ? visible(p, r) : revealed(l!, r)
    items.push({
      label:
        l?.kind === 'fog'
          ? on
            ? 'Закрыть туманом'
            : 'Открыть участок'
          : on
            ? 'Скрыть у игроков'
            : 'Показать игрокам',
      key: 'H',
      run: () => execute(visibilityCommand(b, [key])),
    })
    if (p) {
      items.push({
        label: 'Мигнуть игрокам',
        disabled: !live || paused || !air?.tokens.some((t) => t.point === key),
        run: () => flash([key]),
      })
      if (!actor)
        items.push({
          label: 'Дублировать',
          run: () =>
            onBoard(b, { id: 'map.savePoint', point: copyPoint(p, locate(p, r), uid()), create: true }),
        })
      items.push({
        label: actor ? 'Убрать с карты' : 'Удалить объект',
        run: () => onBoard(b, { id: 'map.removePoint', key }),
      })
    } else if (l && canMove(l)) {
      items.push(
        {
          label: 'Дублировать',
          run: () =>
            onBoard(b, {
              id: 'map.saveLayer',
              create: true,
              layer: { ...l, id: uid(), shortcut: undefined, name: l.name + ' · 2', visible: false },
            }),
        },
        { label: 'Удалить контур', run: () => onBoard(b, { id: 'map.removeLayer', key }) },
      )
    }
    return items
  }
  function context(e: React.MouseEvent, key: string) {
    update({ focus: key })
    menu.show(e, objectItems(key))
  }
  const target = selectedPoint?.id || selected?.id || ''
  const shortcuts: Record<string, Tool> = {
    KeyP: 'actor',
    KeyK: 'token',
    KeyI: 'point',
    KeyJ: 'door',
    KeyD: 'ink',
    KeyG: 'fog',
    KeyV: 'hand',
    KeyM: 'pan',
  }
  function zoom(z: number, e?: React.WheelEvent) {
    const zoom = clamp(z, 0.01, 8)
    const box = map.current?.querySelector('.surface')?.getBoundingClientRect()
    if (!e || !box) return setCamera({ ...cam, zoom })
    const x = (e.clientX - box.left) / box.width,
      y = (e.clientY - box.top) / box.height
    setCamera({ x: x - ((x - cam.x) * cam.zoom) / zoom, y: y - ((y - cam.y) * cam.zoom) / zoom, zoom })
  }
  const viewItems: Item[] = [
    { label: 'Вписать карту', key: 'Home', run: () => setCamera(home) },
    { label: 'Масштаб 100%', run: () => zoom(1) },
    { label: 'Центр карты', run: () => setCamera({ ...home, zoom: cam.zoom }) },
    { label: 'К выделению', key: 'F', disabled: !target, run: () => center(target) },
    { label: 'Объекты', key: 'Alt+T', run: showTree },
    { label: 'Сетка', run: () => panels.show('Сетка') },
    { label: 'Вид игроков', run: () => panels.show('Вид') },
  ]
  function set(t: Tool) {
    move(undefined)
    add([])
    anchorAt(undefined)
    pick('')
    hover(undefined)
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
    void onBoard(b, { id: 'map.saveLayer', layer: l, create: true })
    update({ focus: l.id })
    set('hand')
  }
  useEffect(() => {
    const clearSelection = () => {
      select([])
      update({ focus: '' })
    }
    return registerEditor(map.current!, (code) => {
      if (code === 'Escape' && (tool !== 'hand' || drag || group.length || focus))
        return () => {
          set('hand')
          clearSelection()
        }
      if (code === 'Enter' && poly.length) return () => create(poly)
      if (code === 'Backspace' && poly.length) return () => add(poly.slice(0, -1))
      if (drag || poly.length) return
      if (code === 'KeyN') return panels.toggle
      if (code === 'KeyT') return panels.tools
      if (code === 'Tree') return showTree
      if (code === 'Home') return () => setCamera(home)
      if (code === 'KeyF' && target) return () => center(target)
      if (code === 'KeyH' && target) return () => execute(visibilityCommand(b, [target]))
      if (shortcuts[code]) return () => set(shortcuts[code])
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
    if (e.button > 1 || drag) return
    e.currentTarget.focus({ preventScroll: true })
    const target = e.target as Element
    if (target.closest('.zoneButton,.addNode')) return
    const box = map.current!.querySelector('.surface')!.getBoundingClientRect()
    if (e.button === 1 || tool === 'pan') {
      e.preventDefault()
      const start = { x: e.clientX, y: e.clientY }
      e.currentTarget.setPointerCapture(e.pointerId)
      move({ start, last: start, box, id: '', trail: [], base: cam, vertex: -1, pan: true })
      return
    }
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      return
    const start = pointAt(e, box)
    if (placing) {
      placeObject(placing, snap(grid, start, box.width / box.height), value)
      return
    }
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
    move({ start, last: start, id, box, pan: false, base: cam, trail: [start], layer, vertex })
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
    if (!drag) {
      if (poly.length) hover(pointAt(e, map.current!.querySelector('.surface')!.getBoundingClientRect()))
      return
    }
    if (drag.pan) {
      setCamera({
        ...cam,
        x: drag.base.x + (drag.start.x - e.clientX) / drag.box.width,
        y: drag.base.y + (drag.start.y - e.clientY) / drag.box.height,
      })
      return
    }
    move(sample(e, drag))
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
    if (drag.pan) {
      move(undefined)
      return
    }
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
        .filter((x) => !r.removed?.[x.id])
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
    if (id) {
      const point = v.points.find((p) => p.id === id)
      if (!point) return say('Объект больше не существует')
      if (changed) {
        void execute({
          id: 'map.moveToken',
          ...locationOf(b),
          point: id,
          ...snap(grid, p, d.box.width / d.box.height),
          author: edit,
        })
        return
      }
      update({ focus: id })
      showSheet('')
      return
    }
    select([])
    update({ focus: '' })
  }
  const ids = group.filter((id) => v.points.some((p) => p.id === id && !r.removed?.[id]))
  const mask = tool === 'fog'
  return (
    <div className="column maparea" ref={panels.root}>
      {menu.menu}
      {panels.title(
        <>
          <Btn onClick={(e) => menu.show(e, viewItems)}>Вид</Btn>
          <Btn
            onClick={(e) =>
              menu.show(e, [
                ...Object.entries(picks).map(([k, label], i) => ({
                  label,
                  key: ['B', 'L', 'C'][i],
                  run: () => set(k as Tool),
                })),
                {
                  label: 'Снять выбор',
                  key: 'A',
                  run: () => {
                    select([])
                    update({ focus: '' })
                  },
                },
              ])
            }
          >
            Выбор
          </Btn>
          <Btn onClick={(e) => menu.show(e, addItems())}>Добавить</Btn>
          <Btn disabled={!target} onClick={(e) => menu.show(e, objectItems(target))}>
            Объект
          </Btn>
        </>,
        true,
      )}
      <div className="row toolbar">
        <select
          title={v.name}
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
        <Btn icon={PenLine} title="Виды и фон карты" onClick={() => inspect('')} />
        <Btn icon={ListTree} title="Дерево карты · Alt+T" onClick={showTree} />
        <Btn
          icon={Grid2x2}
          title="Параметры сетки"
          aria-pressed={v.grid}
          onClick={() => panels.show('Сетка')}
        />
        <div className="grow" />
        <div className="row zoomBar">
          <Btn icon={Minus} title="Отдалить" onClick={() => zoom(cam.zoom / 1.25)} />
          <Btn title="Вся карта" onClick={() => setCamera(home)}>
            {Math.round(cam.zoom * 100)}%
          </Btn>
          <Btn icon={Plus} title="Приблизить" onClick={() => zoom(cam.zoom * 1.25)} />
        </div>
        <Btn
          title="Передавать мой масштаб и центр игрокам"
          icon={Focus}
          aria-pressed={b.output.follow}
          onClick={() => onBoard(b, { id: 'map.follow', value: !b.output.follow })}
        >
          Мой вид
        </Btn>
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
          onClick={() => (live ? execute({ id: 'screen.hide' }) : sendFrame(b, 'current'))}
        >
          {live
            ? air?.plan
              ? 'В макете'
              : connected && confirmed === revision
                ? 'В эфире'
                : 'В кадре'
            : 'Показать'}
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
              ? 'Щелчок · вершина, Enter · замкнуть, Backspace · назад, Esc · отмена'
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
      {placing && (
        <div className="row wrap subtools">
          <PlacementFields kind={placing} value={value} set={pick} />
          {anchor && (
            <Btn className="accent" onClick={() => placeObject(placing, anchor, value)}>
              Поставить здесь
            </Btn>
          )}
          <Btn title="Отменить · Esc" icon={X} onClick={() => set('hand')} />
        </div>
      )}
      <div className="editorRow">
        <div className="toolRail" hidden={!panels.left}>
          <Btn
            icon={MousePointer2}
            title="Курсор · V"
            aria-pressed={tool === 'hand'}
            onClick={() => set('hand')}
          >
            Курсор
          </Btn>
          <Btn
            icon={Hand}
            title="Перемещать карту"
            aria-pressed={tool === 'pan'}
            onClick={() => set('pan')}
          >
            Вид
          </Btn>
          <Btn
            icon={Focus}
            title="Выделение · W"
            aria-pressed={picker}
            onClick={() => set(picker ? 'hand' : 'box')}
          >
            Группа
          </Btn>
          <Btn
            icon={Users}
            title="Персонаж · P"
            aria-pressed={tool === 'actor'}
            onClick={() => set('actor')}
          >
            Герой
          </Btn>
          <Btn
            icon={CirclePlus}
            title="Токен · K"
            aria-pressed={tool === 'token'}
            onClick={() => set('token')}
          >
            Токен
          </Btn>
          <Btn
            icon={MapPin}
            title="Точка · I"
            aria-pressed={tool === 'point'}
            onClick={() => set('point')}
          >
            Точка
          </Btn>
          <Btn
            icon={ArrowRight}
            title="Переход · J"
            aria-pressed={tool === 'door'}
            onClick={() => set('door')}
          >
            Переход
          </Btn>
          <Btn
            icon={CloudFog}
            title="Туман войны · G"
            aria-pressed={mask}
            onClick={() => set(mask ? 'hand' : 'fog')}
          >
            Туман
          </Btn>
          <Btn
            icon={Pencil}
            title="Рисовать · D"
            aria-pressed={tool === 'ink'}
            onClick={() => set('ink')}
          >
            Рисовать
          </Btn>
        </div>
        <div
          tabIndex={0}
          className={'canvas ' + (tool === 'hand' ? '' : 'plot')}
          data-gesture={drag || poly.length ? true : undefined}
          ref={map}
          onPointerDown={down}
          onPointerMove={slide}
          onPointerUp={up}
          onPointerCancel={() => move(undefined)}
          onWheel={(e) => {
            if (!drag) zoom(cam.zoom * Math.exp(-e.deltaY * 0.0018), e)
          }}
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
            if (id || l) context(e, (id || l)!)
            else {
              const rect = map.current!.querySelector('.surface')!.getBoundingClientRect()
              const pos = snap(grid, pointAt(e, rect), rect.width / rect.height)
              menu.show(e, addItems(pos))
            }
          }}
        >
          <Plane src={src} cam={cam} fill={false} grid={v.grid} mesh={grid}>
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
              {drag && !drag.pan && (draw || picker) && (
                <g className="draftPath">
                  <ShapePath g={{ shape: draw ? shape : picking, path: trace(drag) }} closed={mask} />
                </g>
              )}
              {poly.length > 0 && (
                <g className="draftPath">
                  <ShapePath g={{ shape: 'polygon', path: cursor ? [...poly, cursor] : poly }} />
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
                photo = asset(world, a?.photo || p.image || '')?.src
              if (r.removed?.[p.id]) return null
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
                  style={place(drag?.id === p.id ? drag.last : locate(p, r))}
                  title={(a?.name || p.name) + ' · ' + (on ? 'виден' : 'скрыт') + ' · ПКМ для свойств'}
                  onDoubleClick={() => inspect(p.id)}
                  onClick={(e) => {
                    if (!e.detail) inspect(p.id)
                  }}
                >
                  {photo ? (
                    <img src={photo} draggable={false} />
                  ) : p.to ? (
                    <ArrowRight size={18} />
                  ) : (
                    i + 1
                  )}
                  {(a || p.token) && <TokenLabel data={badge(v, r, p, a, 'master')} />}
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
                inspect('')
              }}
            >
              Выбрать карту
            </Btn>
          </div>
        )}
        {panels.sidebar(
          panels.tab === 'Объекты' ? (
            <Index inspectPoint={inspect} context={context} add={() => set('point')} />
          ) : panels.tab === 'Сетка' ? (
            <GridFields />
          ) : panels.tab === 'Вид' ? (
            <ViewSettings />
          ) : selected ? (
            <LayerFields key={selected.id} l={selected} />
          ) : selectedPoint ? (
            <div className="stack">
              {sheet && sheet === selectedPoint.actor ? (
                <ActorCard key={sheet} id={sheet} />
              ) : (
                <>
                  <PointEditor
                    key={JSON.stringify([selectedPoint, r.positions[selectedPoint.id]])}
                    point={selectedPoint}
                  />
                </>
              )}
            </div>
          ) : (
            <ViewEditor />
          ),
        )}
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
          <Btn icon={PenLine} title="Свойства объекта" onClick={() => inspect(selected.id)} />
          <Btn icon={X} title="Снять выбор" onClick={() => update({ focus: '' })} />
        </div>
      )}
    </div>
  )
}
export function PointEditor({ point }: { point?: Point } = {}) {
  const {
      b,
      detail,
      r,
      v,
      s,
      edit,
      world,
      party,
      air,
      paused,
      curtain,
      connected,
      confirmed,
      revision,
    } = useDesk(),
    p = point ?? v.points.find((p) => p.id === detail),
    [x, y] = detail.includes(',') ? detail.split(',').map(Number) : [0.5, 0.5]
  const [a, set] = useState<Point>(
      p ? { ...p, ...locate(p, r) } : { id: uid(), x, y, name: '', tags: [], visible: false, note: '' },
    ),
    [tag, input] = useState('')
  const showing = connected && confirmed === revision && hasMap(air, v.id) && !paused && !curtain
  const link = s.views.find((w) => w.id === a.to),
    owner = world.actors.find((t) => t.id === r.items[a.id])
  const actor = world.actors.find((x) => x.id === p?.actor)
  function save() {
    const next = { ...a, name: a.name || actor?.name || 'Точка' }
    void onBoard(b, { id: 'map.savePoint', create: !p, point: next }).then((result) => {
      if (result.status === 'ok') {
        update({ inspectPoint: undefined, focus: a.id })
        say('Объект сохранён')
      }
    })
  }
  const fields = (
    <>
      {actor && <Health a={actor} />}
      {a.token && (
        <PicSelect value={a.image || ''} set={(id) => set({ ...a, image: id || undefined })} />
      )}
      {p && (
        <>
          <small>
            Точка · {v.name} — {showing ? 'карта в эфире' : 'изменения для следующего показа'}
          </small>
          {p.collection && (
            <Btn icon={Layers} onClick={() => open('collection', p.collectionId || p.collection)}>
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
                  : showing && air?.tokens.some((t) => t.point === p.id)
                    ? 'Видно на карте игроков'
                    : 'Открыто для показа'}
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
                  journal(
                    p.name + ' → ' + (world.actors.find((a) => a.id === id)?.name || 'Возвращено'),
                    { point: p.id, owner: id },
                  )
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
      {(edit || point) && (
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
              {party
                .filter((x) => !v.points.some((pt) => pt.actor === x.id && pt.id !== a.id))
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
                void onBoard(b, { id: 'map.addTag', name: tag.trim() })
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
                  void onBoard(b, { id: 'map.removePoint', key: p.id })
                  update({ focus: '', inspectPoint: undefined })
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
    </>
  )
  return <div className="stack">{fields}</div>
}
function ViewEditor() {
  const { b, v, edit } = useDesk()
  if (!edit)
    return (
      <div className="stack">
        <b>{v.name}</b>
        <Btn onClick={() => update({ edit: true })}>Правка карты · F2</Btn>
      </div>
    )
  const fields = (
    <>
      <Field label="Название">
        <input
          value={v.name}
          onChange={(e) => void onBoard(b, { id: 'map.rename', name: e.target.value })}
        />
      </Field>
      <Field label="Карта или иллюстрация">
        <PicSelect
          value={v.image}
          set={(file) => void organize(b, { id: 'asset.link', file, target: 'map' })}
        />
      </Field>
      <small>Добавить свои изображения можно в «Материалах».</small>
      <Btn icon={Plus} onClick={() => void onBoard(b, { id: 'map.newView' })}>
        Создать ещё один вид
      </Btn>
    </>
  )
  return <div className="stack">{fields}</div>
}
