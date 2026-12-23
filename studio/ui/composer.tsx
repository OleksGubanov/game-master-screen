import { sendFrame } from '../engine/commands'
import { useState, type PointerEvent } from 'react'
import { Columns2, Rows2, Trash2, Expand, Radio, ArrowDownToLine } from 'lucide-react'
import { active, uid, clamp, type Composition, type Pos } from '../data/model'
import { compose, zones, still, type Frame } from '../engine/frame'
import { useDesk, change, update, say } from '../engine/session'
import { Picture } from './display'
import { Btn } from './parts'

type Leaf = Extract<Composition, { kind: string }>
const leaf = (kind: Leaf['kind'] = 'blank'): Leaf => ({ id: uid(), kind })
const pair = (a: Composition, b: Composition, axis: 'x' | 'y' = 'x', ratio = 0.5): Composition => ({
  id: uid(),
  a,
  b,
  axis,
  ratio,
})
const label = { map: 'Карта', cast: 'Состав', asset: 'Файл', blank: 'Чёрный' }
function patch(t: Composition, id: string, edit: (old: Composition) => Composition): Composition {
  if (id === t.id) return edit(t)
  if ('kind' in t) return t
  return { ...t, a: patch(t.a, id, edit), b: patch(t.b, id, edit) }
}
function drop(t: Composition, id: string): Composition {
  if ('kind' in t) return t
  if (t.a.id === id) return t.b
  if (t.b.id === id) return t.a
  return { ...t, a: drop(t.a, id), b: drop(t.b, id) }
}
type Preview = {
  active: string
  select: (id: string) => void
  resize: (id: string, ratio: number, gesture: symbol) => void
}
export function Mosaic({
  t,
  f,
  preview,
  paused,
  pulse,
}: {
  t: Composition
  f: Frame
  preview?: Preview
  paused: boolean
  pulse: Pos[]
}) {
  if ('axis' in t) {
    const horizontal = t.axis === 'x'
    const dim = horizontal ? 'width' : 'height'
    function start(e: PointerEvent<HTMLDivElement>) {
      const el = e.currentTarget,
        box = el.parentElement!.getBoundingClientRect()
      el.setPointerCapture(e.pointerId)
      const gesture = Symbol()
      el.onpointermove = (e) =>
        preview?.resize(
          t.id,
          clamp(
            horizontal ? (e.clientX - box.left) / box.width : (e.clientY - box.top) / box.height,
            0.1,
            0.9,
          ),
          gesture,
        )
      el.onlostpointercapture = () => {
        el.onpointermove = null
      }
    }
    return (
      <div className={'mosaic ' + t.axis}>
        <div style={{ [dim]: 100 * t.ratio + '%' }}>
          <Mosaic t={t.a} f={f} preview={preview} pulse={pulse} paused={paused} />
        </div>
        {preview && (
          <div
            role="separator"
            aria-label="Разделить зоны игроков"
            onPointerDown={start}
            style={{ [horizontal ? 'left' : 'top']: 100 * t.ratio + '%' }}
          />
        )}
        <div className="grow">
          <Mosaic t={t.b} f={f} preview={preview} pulse={pulse} paused={paused} />
        </div>
      </div>
    )
  }
  const a = f.media?.[t.id]
  const content =
    t.kind === 'map'
      ? { ...f, plan: undefined, fill: t.fill ?? f.fill }
      : a
        ? { ...still(a.video ? 'video' : 'image', '', a.src), fill: t.fill || false }
        : undefined
  return (
    <div className={'mosaic leaf ' + (preview?.active === t.id ? 'target' : '')}>
      {t.kind === 'cast' ? (
        <div className="castZone">
          {f.cast?.map((x, i) => (
            <div key={i}>
              {x.photo && <img src={x.photo} />}
              <strong>{x.name}</strong>
            </div>
          ))}
        </div>
      ) : (
        content && <Picture f={content} paused={paused} pulse={t.kind === 'map' ? pulse : []} />
      )}
      {preview && (
        <button className="selectZone" onClick={() => preview.select(t.id)}>
          <span>{label[t.kind]}</span>
        </button>
      )}
    </div>
  )
}
export function Composer({ aspect }: { aspect: string }) {
  const { s, b, world } = useDesk()
  const [first] = useState(() => leaf('map')),
    [id, set] = useState(''),
    [q, search] = useState('')
  const t = s.stage || first,
    list = zones(t),
    zone = list.find((l) => l.id === id) || list[0]
  const draft = compose(b, t)
  function write(plan: Composition, record: boolean | symbol = true) {
    change((b) => {
      active(b).s.stage = plan
    }, record)
  }
  const media = world.assets.filter(
    (a) =>
      a.kind !== 'audio' &&
      !a.private &&
      (a.folder + ' ' + a.name).toLowerCase().includes(q.toLowerCase()),
  )
  function assign(next: Leaf) {
    write(patch(t, zone.id, () => next))
  }
  function divide(axis: 'x' | 'y') {
    const fresh = leaf()
    write(patch(t, zone.id, (l) => pair(l, fresh, axis)))
    set(fresh.id)
  }
  return (
    <div className="composition">
      <div className="row wrap">
        <h4 className="grow">Черновик · {s.name}</h4>
        <Btn onClick={() => write(leaf('map'))}>Карта</Btn>
        <Btn onClick={() => write(pair(leaf('map'), leaf('cast'), 'x', 0.8))}>С отрядом</Btn>
        <Btn onClick={() => write(pair(leaf('map'), pair(leaf(), leaf(), 'y'), 'x', 0.68))}>
          Три зоны
        </Btn>
      </div>
      <div className="stagePaper">
        <div
          className="monitorBox"
          style={{ aspectRatio: aspect, width: 'min(100cqw, calc(100cqh * ' + aspect + '))' }}
        >
          <Mosaic
            t={t}
            f={draft}
            pulse={[]}
            paused
            preview={{
              active: zone.id,
              select: set,
              resize: (key, ratio, gesture) =>
                write(
                  patch(t, key, (n) => ({ ...n, ratio })),
                  gesture,
                ),
            }}
          />
        </div>
      </div>
      <div className="stack sources">
        <div className="row wrap">
          <select
            className="grow"
            aria-label="Источник зоны"
            value={zone.kind}
            onChange={(e) => assign({ id: zone.id, kind: e.target.value as Leaf['kind'] })}
          >
            {Object.entries(label).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <Btn
            disabled={zone.kind !== 'map' && zone.kind !== 'asset'}
            icon={Expand}
            title="Заполнить зону"
            aria-pressed={zone.fill ?? (zone.kind === 'map' && b.output.fill)}
            onClick={() =>
              assign({ ...zone, fill: !(zone.fill ?? (zone.kind === 'map' && b.output.fill)) })
            }
          />
          <Btn
            title="Разделить справа"
            icon={Columns2}
            disabled={list.length >= 8}
            onClick={() => divide('x')}
          />
          <Btn
            title="Разделить снизу"
            icon={Rows2}
            disabled={list.length >= 8}
            onClick={() => divide('y')}
          />
          <Btn
            title="Удалить зону"
            icon={Trash2}
            disabled={list.length === 1}
            onClick={() => write(drop(t, zone.id))}
          />
        </div>
        {zone.kind === 'asset' && (
          <>
            <input
              type="search"
              placeholder="Имя или папка"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <div className="gallery">
              {!media.length && <small>Нет доступных изображений или видео</small>}
              {media.map((x) => (
                <button
                  className="sourceChip"
                  key={x.id}
                  aria-pressed={zone.asset === x.id}
                  onClick={() => assign({ ...zone, asset: x.id })}
                >
                  {x.kind === 'image' ? <img src={x.src} /> : <span>Видео</span>}
                  <small>{x.folder}</small>
                  {x.name}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="row wrap">
        <Btn
          icon={ArrowDownToLine}
          onClick={() => {
            update({ reserve: draft })
            say('Композиция в запасе')
          }}
        >
          В запас
        </Btn>
        <Btn icon={Radio} className="accent" onClick={() => sendFrame(b, { plan: t })}>
          Показать макет
        </Btn>
        <small>Видео в зонах без звука</small>
      </div>
    </div>
  )
}
