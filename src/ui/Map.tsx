import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Cloud,
  CloudOff,
  DoorOpen,
  Eye,
  EyeOff,
  Focus,
  Hand,
  Map as MapIcon,
  MapPin,
  Minus,
  MousePointer2,
  Plus,
  Settings2,
  ScreenShare,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  type Point,
  type Mark,
  type Gate,
  type Fog,
  type Entity,
  type Of,
  physical,
  nameOf,
  privateToken,
  uid,
} from '../world/model'
import { inZone, gateEnd, address, position } from '../world/queries'
import { fog, move, tokenStyle } from '../world/space'
import { surface, mask } from '../world/frame'
import { type AreaId, type Camera } from '../app/layout'
import { useDesk, area, current, select, world, run, accept, drag, dropped, tell, show } from '../app/store'
import { Btn, Dialog, Field, Picker, Creator, NodeButton } from './elements'
import { Geography, Illustration, Health } from './Sheet'
import { Door, Ground, Mist, Stone } from './Output'
import { GateDialog, MarkDialog, newGate } from './MapDialogs'
import { Rose } from './brand'

const tools = {
  select: ['Выбор', MousePointer2],
  pan: ['Панорама', Hand],
  mark: ['Точка', MapPin],
  gate: ['Проход', DoorOpen],
  cover: ['Закрыть туманом', Cloud],
  clear: ['Раскрыть', CloudOff],
} satisfies Record<string, [string, LucideIcon]>
type Tool = keyof typeof tools
const home: Camera = { x: 0, y: 0, zoom: 1 }
function rect(p: Point, q: Point, cover: boolean): Fog {
  const a = Math.floor(p.x),
    b = Math.floor(q.x),
    c = Math.floor(p.y),
    d = Math.floor(q.y)
  return { x: Math.min(a, b), y: Math.min(c, d), w: Math.abs(a - b) + 1, h: Math.abs(c - d) + 1, cover }
}
function overview(w: ReturnType<typeof world>, ref?: string) {
  if (!ref || w.nodes[ref]?.kind !== 'zone') return ''
  return Object.values(w.edges)
    .filter((e) => e.kind === 'located' && e.b === ref && w.nodes[e.a].kind === 'group')
    .map((e) => nameOf(w.nodes[e.a]))
    .join(', ')
}
type Drag = { start: Point; cam: Camera; pan: boolean; preview?: Fog }
function Board({ id, m, z }: { id: AreaId; m: Of<'map'>; z: Of<'zone'> }) {
  const { ui, images } = useDesk(),
    a = ui.areas[id],
    w = world()
  const ref = useRef<SVGSVGElement>(null)
  const [tool, setTool] = useState<Tool>('select'),
    [mark, setMark] = useState<Mark>(),
    [gate, setGate] = useState<Gate>()
  const [pick, setPick] = useState<Point>(),
    [transfer, setTransfer] = useState<{ id: string; from: string; p: Point }>()
  const [dragging, setDrag] = useState<Drag>(),
    [ghost, setGhost] = useState<Point>()
  const [pan, setPan] = useState<Camera>()
  const cam = pan ?? a.cameras[m.id] ?? home
  const center = { x: z.cols / 2, y: z.rows / 2 }
  const view = surface(z, m, images)
  const mist = useMemo(() => mask(z, m.fog), [z, m.fog])
  const chosen = ui.selected ? w.nodes[ui.selected] : undefined
  const visible = chosen && address(w, chosen.id)?.b === z.id && m.tokens[chosen.id]?.visible
  const token = visible ? chosen : undefined
  const style = token ? m.tokens[token.id] : undefined
  function reset() {
    setDrag(undefined)
    setPan(undefined)
    setGhost(undefined)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') reset()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  function camera(next: Camera) {
    area(id, { cameras: { ...current().ui.areas[id].cameras, [m.id]: next } })
  }
  function zoom(by: number, p: Point = center) {
    const next = Math.min(15, Math.max(0.15, cam.zoom * by))
    camera({
      zoom: next,
      x: p.x - ((p.x - cam.x) * next) / cam.zoom,
      y: p.y - ((p.y - cam.y) * next) / cam.zoom,
    })
  }
  function raw(e: { clientX: number; clientY: number }): Point {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ref.current!.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }
  function point(e: { clientX: number; clientY: number }): Point {
    const p = raw(e)
    return { x: (p.x - cam.x) / cam.zoom, y: (p.y - cam.y) / cam.zoom }
  }
  function down(e: React.PointerEvent<SVGSVGElement>) {
    if (e.button !== 0 && e.button !== 1) return
    const p = point(e)
    if (tool === 'pan' || e.button === 1 || tool === 'select') {
      e.currentTarget.setPointerCapture(e.pointerId)
      setDrag({ start: raw(e), cam, pan: true })
    } else if (inZone(z, p)) {
      const pos = position(z, p)
      if (tool === 'mark') setMark({ id: uid(), title: '', hint: '', seen: false, ...pos })
      else if (tool === 'gate') {
        const other = Object.values(w.nodes).find((n) => n.kind === 'zone' && n.id !== z.id)
        if (!other) return tell('Создайте ещё одну зону для второго конца прохода')
        setGate(newGate(z.id, other.id, pos.x, pos.y))
      } else {
        e.currentTarget.setPointerCapture(e.pointerId)
        setDrag({ start: p, cam, pan: false, preview: rect(p, p, tool === 'cover') })
      }
    }
  }
  function motion(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragging) return
    if (dragging.pan) {
      const p = raw(e),
        { start, cam: c } = dragging
      setPan({ x: c.x + p.x - start.x, y: c.y + p.y - start.y, zoom: c.zoom })
    } else {
      const p = point(e)
      if (inZone(z, p)) setDrag({ ...dragging, preview: rect(dragging.start, p, tool === 'cover') })
    }
  }
  function up() {
    if (dragging?.preview) run(fog(m.id, dragging.preview))
    if (dragging?.pan && pan) camera(pan)
    reset()
  }
  function put(n: Entity, p: Point) {
    if (!physical(n)) return tell('Выберите существо, предмет или группу')
    if (!inZone(z, p)) return tell('Поместите фишку внутрь карты')
    const old = address(world(), n.id)
    if (old && old.b !== z.id) {
      setTransfer({ id: n.id, p, from: old.b })
      return
    }
    if (run(move(n.id, { to: z.id, point: p }, old?.b ?? null))) select(n.id)
  }
  const active = tool === 'select'
  const allFog = (
    <>
      <Btn
        title="Закрыть всю карту"
        onClick={() => run(fog(m.id, { x: 0, y: 0, w: z.cols, h: z.rows, cover: true }))}
      >
        <Cloud />
      </Btn>
      <Btn title="Раскрыть всю карту" onClick={() => run(fog(m.id))}>
        <CloudOff />
      </Btn>
    </>
  )
  return (
    <div className="stack board">
      {a.tools !== false && (
        <div className="row wrap maptools">
          {(Object.keys(tools) as Tool[]).map((k) => {
            const [title, Icon] = tools[k]
            return (
              <Btn title={title} key={k} className={tool === k ? 'active' : ''} onClick={() => setTool(k)}>
                <Icon />
              </Btn>
            )
          })}
          <Btn title="Поставить из Библиотеки" onClick={() => setPick(center)}>
            <UserPlus />
          </Btn>
          <span className="grow" />
          <Btn title="Уменьшить" onClick={() => zoom(0.8)}>
            <Minus />
          </Btn>
          <Btn title="Вписать целиком" onClick={() => camera(home)}>
            <Focus />
          </Btn>
          <Btn title="Увеличить" onClick={() => zoom(1.25)}>
            <Plus />
          </Btn>
        </div>
      )}
      <div className="map-holder grow">
        <svg
          aria-label={'Карта · ' + nameOf(m)}
          ref={ref}
          className={'viewport ' + tool}
          viewBox={'0 0 ' + z.cols + ' ' + z.rows}
          onWheel={(e) => zoom(Math.exp(-e.deltaY * 0.0015), raw(e))}
          onPointerDown={down}
          onPointerMove={motion}
          onPointerUp={up}
          onPointerCancel={reset}
          onDragOver={(e) => {
            accept(e)
            const p = point(e)
            if (inZone(z, p)) setGhost(position(z, p))
          }}
          onDragLeave={(e) => {
            if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
              setGhost(undefined)
          }}
          onDrop={(e) => {
            const n = dropped(e)
            if (n) put(n, point(e))
            reset()
          }}
        >
          <g transform={'translate(' + cam.x + ' ' + cam.y + ') scale(' + cam.zoom + ')'}>
            <Ground view={view} />
            <Mist fog={mist} privateView />
            <g pointerEvents={active ? 'all' : 'none'}>
              {m.marks.map((p) => {
                const label = [p.title || 'Точка', overview(w, p.ref)].filter(Boolean).join(' · ')
                return (
                  <g
                    className="hot"
                    key={p.id}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => setMark(p)}
                  >
                    <title>{label + ' · ' + p.hint}</title>
                    <path
                      d="M0 -.45L.4 0 0 .45 -.4 0Z"
                      transform={'translate(' + p.x + ' ' + p.y + ')'}
                      fill={p.seen ? '#80d7c2' : '#ffc371'}
                      stroke="#182123"
                      strokeWidth=".08"
                    />
                    <text
                      x={p.x}
                      y={p.y - 0.62}
                      textAnchor="middle"
                      stroke="#112022"
                      paintOrder="stroke"
                      strokeWidth=".15"
                      fontSize=".61"
                      fill="#fff4dc"
                    >
                      {label}
                    </text>
                  </g>
                )
              })}
              {Object.values(w.edges).map((e) => {
                if (e.kind !== 'gate' || (e.a !== z.id && e.b !== z.id)) return null
                return (
                  <g
                    className="hot"
                    key={e.id}
                    onPointerDown={(ev) => ev.stopPropagation()}
                    onClick={() => setGate(e)}
                  >
                    <title>Изменить проход</title>
                    <Door p={gateEnd(e, z.id)} open={e.open} />
                  </g>
                )
              })}
              {Object.values(w.edges).map((e) => {
                if (e.kind !== 'located' || e.b !== z.id || !e.point) return null
                const t = m.tokens[e.a] ?? privateToken,
                  n = w.nodes[e.a]
                if (!t.visible) return null
                const piece = {
                  x: 0,
                  y: 0,
                  size: 1,
                  label: nameOf(n),
                  image: t.portrait && n.image ? images[n.image] : undefined,
                }
                return (
                  <foreignObject
                    key={e.a}
                    x={e.point.x - t.size / 2}
                    y={e.point.y - t.size / 2}
                    width={t.size}
                    height={t.size}
                  >
                    <div
                      className="map-token"
                      draggable
                      title={piece.label}
                      onDragStart={(ev) => drag(ev, n)}
                      onDragEnd={reset}
                      onPointerDown={(ev) => ev.stopPropagation()}
                      onClick={() => select(n.id)}
                    >
                      <svg viewBox="-.5 -.5 1 1" width="100%" height="100%">
                        <Stone piece={piece} selected={token?.id === e.a} hidden={!t.public} />
                      </svg>
                    </div>
                  </foreignObject>
                )
              })}
            </g>
            {ghost && <circle pointerEvents="none" cx={ghost.x} cy={ghost.y} r=".5" fill="#f9bd6d99" />}
            {dragging?.preview && (
              <rect
                x={dragging.preview.x}
                y={dragging.preview.y}
                width={dragging.preview.w}
                height={dragging.preview.h}
                stroke="#e2c388"
                strokeWidth=".06"
                fill={dragging.preview.cover ? '#09101299' : '#9fe6cd77'}
              />
            )}
          </g>
        </svg>
        <div className="map-caption">
          {tools[tool][0]} · {z.cols} × {z.rows} · {Math.round(cam.zoom * 100)}%
        </div>
      </div>
      {a.params !== false && (
        <div className="column map-bottom">
          {token && style ? (
            <>
              <div className="row wrap">
                <NodeButton n={token} />
                {token.kind === 'creature' && <Health n={token} />}
              </div>
              <div className="row wrap">
                <Btn
                  title="Видимость фишки"
                  className={style.public ? 'active' : ''}
                  onClick={() => run(tokenStyle(m.id, token.id, { public: !style.public }))}
                >
                  {style.public ? <Eye /> : <EyeOff />}
                  {style.public ? 'Игрокам' : 'Скрыта'}
                </Btn>
                <Btn
                  title="Изображение или инициалы"
                  onClick={() => run(tokenStyle(m.id, token.id, { portrait: !style.portrait }))}
                >
                  {style.portrait ? 'Портрет' : 'Буквы'}
                </Btn>
                <label className="row">
                  Размер
                  <Field
                    label="Размер фишки"
                    number
                    value={style.size}
                    save={(v) =>
                      run(tokenStyle(m.id, token.id, { size: Math.max(0.25, Math.min(12, +v)) }))
                    }
                  />
                </label>
                <Btn
                  title="Снять фишку, сохранив адрес"
                  onClick={() => run(tokenStyle(m.id, token.id, { visible: false }))}
                >
                  <X />
                </Btn>
                {allFog}
              </div>
            </>
          ) : (
            <div className="row wrap">
              <span className="dim grow">
                {tool === 'mark'
                  ? 'Нажмите на место для точки'
                  : tool === 'gate'
                    ? 'Укажите вход на карте'
                    : tool === 'cover' || tool === 'clear'
                      ? 'Выделите прямоугольник'
                      : chosen && physical(chosen)
                        ? nameOf(chosen)
                        : 'Перетащите узел на карту'}
              </span>
              {chosen && physical(chosen) && (
                <Btn title="Поставить в центре" onClick={() => put(chosen, center)}>
                  Поставить
                </Btn>
              )}
              {allFog}
            </div>
          )}
        </div>
      )}
      {pick && (
        <Picker
          title="Поставить в центре карты"
          filter={physical}
          choose={(node) => put(w.nodes[node], pick)}
          close={() => setPick(undefined)}
        />
      )}
      {transfer && (
        <Dialog title="Сменить адрес?" close={() => setTransfer(undefined)}>
          <p>
            {nameOf(w.nodes[transfer.id])} · {nameOf(w.nodes[transfer.from])} → {nameOf(z)}
          </p>
          <Btn
            title="Перенести"
            className="primary"
            onClick={() => {
              if (run(move(transfer.id, { to: z.id, point: transfer.p }, transfer.from)))
                select(transfer.id)
              setTransfer(undefined)
            }}
          >
            Перенести
          </Btn>
        </Dialog>
      )}
      {mark && <MarkDialog initial={mark} map={m} close={() => setMark(undefined)} />}
      {gate && <GateDialog initial={gate} zone={z.id} close={() => setGate(undefined)} />}
    </div>
  )
}
export function MapArea({ id }: { id: AreaId }) {
  const { ui, source } = useDesk(),
    w = world()
  const [create, set] = useState(false),
    [settings, configure] = useState(false)
  const m = w.nodes[ui.areas[id].map ?? '']
  const map = m?.kind === 'map' ? m : undefined,
    z = map ? w.nodes[map.zone] : undefined
  const maps = Object.values(w.nodes).filter((v) => v.kind === 'map')
  return (
    <div className="stack">
      <div className="bar row">
        <select
          className="grow"
          aria-label="Выбор карты"
          value={map?.id ?? ''}
          onChange={(e) => area(id, { map: e.target.value })}
        >
          <option value="" disabled>
            Выберите карту
          </option>
          {maps.map((v) => (
            <option key={v.id} value={v.id}>
              {nameOf(v)}
            </option>
          ))}
        </select>
        <Btn title="Новая зона и карта" onClick={() => set(true)}>
          <Plus />
        </Btn>
        {map && (
          <>
            <Btn title="Настройки карты" onClick={() => configure(true)}>
              <Settings2 />
            </Btn>
            <Btn
              title="Показать эту карту"
              className={source === map.id ? 'active' : ''}
              onClick={() => show(map.id)}
            >
              <ScreenShare />
            </Btn>
          </>
        )}
      </div>
      {map && z?.kind === 'zone' ? (
        <Board key={map.id} id={id} z={z} m={map} />
      ) : (
        <div className="map-empty grow">
          <Rose />
          <h2>{maps.length ? 'Выберите место' : 'Карта мира'}</h2>
          <p>
            {maps.length
              ? 'В этой области можно открыть любую карту.'
              : 'Создайте зону с сеткой и добавьте фон, когда он понадобится.'}
          </p>
          <Btn title="Создать зону" onClick={() => set(true)}>
            <MapIcon />
            Создать зону
          </Btn>
        </div>
      )}
      {create && <Creator allow={['map']} close={() => set(false)} done={(map) => area(id, { map })} />}
      {settings && map && z?.kind === 'zone' && (
        <Dialog title={nameOf(map)} close={() => configure(false)}>
          <Geography z={z} />
          <Illustration n={map} />
          <NodeButton n={map} />
          <Btn title="Готово" onClick={() => configure(false)}>
            Готово
          </Btn>
        </Dialog>
      )}
    </div>
  )
}
