import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Maximize, Monitor, MonitorOff, ScreenShare, ScreenShareOff } from 'lucide-react'
import { type Surface, type PublicFrame, type Piece, frame } from '../world/frame'
import { type Fog, type Point, nameOf } from '../world/model'
import { useDesk, world, openPlayer, closePlayer, hide, show } from '../app/store'
import { Dialog, Btn, Picker } from './elements'

export function Ground({ view }: { view: Surface }) {
  const id = useId()
  return (
    <>
      <rect width={view.cols} height={view.rows} fill="#364648" />
      {view.background && (
        <image width={view.cols} height={view.rows} preserveAspectRatio="none" href={view.background} />
      )}
      {view.grid && (
        <>
          <defs>
            <pattern id={id} width={1} height={1} patternUnits="userSpaceOnUse">
              <path
                d="M0 1V0H1"
                stroke={view.background ? '#eef2df' : '#bbd0c5'}
                strokeOpacity={view.background ? 0.64 : 0.4}
                strokeWidth=".065"
                fill="none"
              />
            </pattern>
          </defs>
          <rect width={view.cols} height={view.rows} fill={'url(#' + id + ')'} />
        </>
      )}
    </>
  )
}
export function Mist({ fog, privateView = false }: { fog: Fog[]; privateView?: boolean }) {
  return (
    <path
      pointerEvents="none"
      d={fog.map((f) => 'M' + f.x + ' ' + f.y + 'h' + f.w + 'v' + f.h + 'h-' + f.w + 'Z').join(' ')}
      opacity={privateView ? 0.62 : 1}
      fill={privateView ? '#070e15' : '#000'}
    />
  )
}
export function Door({ p, open = true }: { p: Point; open?: boolean }) {
  return (
    <g transform={'translate(' + p.x + ' ' + p.y + ')'}>
      <path
        d="M-.35 .36V-.04a.35 .35 0 1 1 .7 0V.36Z"
        fill="#132226"
        stroke={open ? '#84e2c3' : '#de896d'}
        strokeWidth=".09"
      />
      <path
        d={open ? 'M-.15 0H.15M0 -.16L.16 0 0 .16' : 'M-.14 .02H.14'}
        fill="none"
        stroke="white"
        strokeWidth=".06"
      />
    </g>
  )
}
export function Stone({
  piece,
  selected = false,
  hidden = false,
}: {
  piece: Piece
  selected?: boolean
  hidden?: boolean
}) {
  const { x, y, size, label, image } = piece,
    id = useId()
  const initials = label
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x.charAt(0))
    .join('')
    .toUpperCase()
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + size + ')'}>
      <title>{label}</title>
      <circle r=".47" fill={hidden ? '#463c51' : '#254849'} />
      {image ? (
        <>
          <clipPath id={id}>
            <circle r=".44" />
          </clipPath>
          <image
            href={image}
            x={-0.45}
            y={-0.45}
            width={0.9}
            height={0.9}
            clipPath={'url(#' + id + ')'}
            preserveAspectRatio="xMidYMid slice"
          />
        </>
      ) : (
        <text
          fill="#fff"
          fontSize=".4"
          fontWeight={650}
          fontFamily="sans-serif"
          textAnchor="middle"
          y=".14"
        >
          {initials}
        </text>
      )}
      <circle
        r=".465"
        fill="none"
        stroke={selected ? '#ffcf79' : hidden ? '#d7aef3' : '#8de3ce'}
        strokeWidth={selected ? 0.11 : 0.067}
        strokeDasharray={hidden ? '.17 .06' : undefined}
      />
    </g>
  )
}
function FrameView({ data }: { data: PublicFrame | null }) {
  return (
    <div
      style={{
        height: '100%',
        width: '100%',
        background: '#000',
        display: 'grid',
        placeItems: 'center',
        overflow: 'hidden',
      }}
    >
      {data?.kind === 'map' ? (
        <svg width="100%" height="100%" viewBox={'0 0 ' + data.cols + ' ' + data.rows}>
          <Ground view={data} />
          {data.gates.map((p, i) => (
            <Door key={i} p={p} />
          ))}
          {data.pieces.map((p, i) => (
            <Stone key={i} piece={p} />
          ))}
          <Mist fog={data.fog} />
        </svg>
      ) : data?.kind === 'card' ? (
        <div
          style={{
            boxSizing: 'border-box',
            maxWidth: '100%',
            maxHeight: '100%',
            overflow: 'auto',
            textAlign: 'center',
            padding: '5%',
            color: '#f9efd9',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            font: 'clamp(12px,3.5cqw,58px)/1.45 Georgia,serif',
          }}
        >
          {data.image && (
            <img
              alt=""
              src={data.image}
              style={{ display: 'block', margin: '0 auto 3%', maxWidth: '90%', maxHeight: '42cqh' }}
            />
          )}
          {data.text}
        </div>
      ) : null}
    </div>
  )
}
function Monitors() {
  const [data, set] = useState<{ current: number; displays: { id: number; name: string }[] }>()
  const host = window.gmsHost
  useEffect(() => {
    if (!host) return
    const refresh = () => void host.list().then(set)
    refresh()
    return host.monitors(refresh)
  }, [host])
  return host && data ? (
    <div className="row">
      <select
        className="grow"
        aria-label="Монитор"
        value={data.current}
        onChange={async (e) => {
          await host.move(+e.target.value)
          set(await host.list())
        }}
      >
        <option value={0}>Автовыбор монитора</option>
        {data.displays.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
      <Btn title="Полный экран · F11" onClick={() => void host.full()}>
        <Maximize />
      </Btn>
    </div>
  ) : null
}
export function Output() {
  const { player, source, project, images } = useDesk()
  const data = useMemo(
    () => (source ? frame(project.book.world, source, images) : null),
    [source, project, images],
  )
  const [settings, set] = useState(false),
    [pick, setPick] = useState(false)
  const active = player && !player.closed
  const label = source ? nameOf(world().nodes[source]) : 'Экран игроков'
  const audience: ReactNode = active
    ? createPortal(
        <div style={{ width: '100vw', height: '100vh', containerType: 'size' }}>
          <FrameView key={source} data={data} />
        </div>,
        player.document.body,
      )
    : null
  return (
    <div className="row output">
      <Btn title="Экран игроков" className={data ? 'active' : ''} onClick={() => set(true)}>
        <Monitor />
        <span className="cut">{label}</span>
      </Btn>
      <Btn title="Скрыть экран" disabled={!source} className={source ? 'danger' : ''} onClick={hide}>
        <ScreenShareOff />
        Скрыть
      </Btn>
      {audience}
      {settings && (
        <Dialog title="Экран игроков" close={() => set(false)}>
          <div className="frame-preview">
            <FrameView key={source} data={data} />
          </div>
          <div className="row wrap">
            <strong className="grow cut">{data ? label : active ? 'Показ скрыт' : 'Окно закрыто'}</strong>
            {active ? (
              <Btn title="Закрыть окно" onClick={closePlayer}>
                <MonitorOff />
                Закрыть окно
              </Btn>
            ) : (
              <Btn title="Открыть чёрный экран" onClick={openPlayer}>
                <Monitor />
                Открыть окно
              </Btn>
            )}
          </div>
          <Monitors />
          <div className="row">
            <Btn title="Выбрать показ" className="primary" onClick={() => setPick(true)}>
              <ScreenShare />
              Выбрать показ
            </Btn>
            <Btn title="Погасить" disabled={!source} onClick={hide}>
              Скрыть
            </Btn>
          </div>
          {pick && (
            <Picker
              title="Карты и общие карточки"
              close={() => setPick(false)}
              choose={show}
              filter={(n) =>
                !n.archived && (n.kind === 'map' || (n.kind === 'material' && !!n.publicText.trim()))
              }
            />
          )}
        </Dialog>
      )}
    </div>
  )
}
