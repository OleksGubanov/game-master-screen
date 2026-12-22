import { createPortal } from 'react-dom'
import { useEffect, useState, type ReactNode } from 'react'
import {
  Volume2,
  Monitor,
  MonitorOff,
  Expand,
  ArrowLeftRight,
  Pause,
  Play,
  Map,
  Radio,
  GalleryHorizontalEnd,
  Users,
  Focus,
  MonitorUp,
  Square,
} from 'lucide-react'
import { asset, allowed, channel, clamp, home, type Camera, type Pos } from '../data/model'
import { project, type Frame } from '../engine/frame'
import { change, get, hide, open, publish, say, sync, update, useDesk } from '../engine/session'
import { Btn, useSize } from './parts'

let screenWindow: Window | null = null
export function fullscreen(w: Window = window) {
  if (w.document.fullscreenElement) void w.document.exitFullscreen()
  else void w.document.documentElement.requestFullscreen().catch(() => say('Нажмите F11 в нужном окне'))
}
export function connect() {
  if (screenWindow && !screenWindow.closed) {
    screenWindow.focus()
    return
  }
  const w = window.open('', '_blank', 'popup,width=1120,height=700')
  if (!w) return say('Разрешите открытие окна игроков')
  screenWindow = w
  w.document.title = 'Экран игроков'
  for (const s of document.querySelectorAll('style')) w.document.head.appendChild(s.cloneNode(true))
  w.document.body.className = 'audience'
  w.document.body.ondblclick = () => fullscreen(w)
  w.addEventListener('keydown', (e) => {
    if (e.altKey && e.code === 'KeyH') hide()
    if (e.altKey && e.key === 'Enter') fullscreen(w)
  })
  w.addEventListener(
    'pagehide',
    () => {
      screenWindow = null
      hide()
      update({ connected: false })
    },
    { once: true },
  )
  update({ connected: true })
}
export function Plane({
  src,
  cam,
  fill,
  grid,
  children,
}: {
  src: string
  cam: Camera
  fill: boolean
  grid: boolean
  children?: ReactNode
}) {
  const { ref, w, h } = useSize(),
    [aspect, set] = useState(1)
  const base = (fill ? Math.max : Math.min)(w / aspect, h) * cam.zoom,
    W = base * aspect,
    H = base
  const offset = (a: number, b: number, c: number) =>
    b <= a ? (a - b) / 2 : clamp(a / 2 - c * b, a - b, 0)
  return (
    <div className="plane" ref={ref}>
      <div
        className="surface"
        style={{ width: W, height: H, left: offset(w, W, cam.x), top: offset(h, H, cam.y) }}
      >
        {src && (
          <img
            alt=""
            draggable={false}
            onLoad={(e) => set(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
            src={src}
          />
        )}
        {grid && <div className="net" />}
        {children}
      </div>
    </div>
  )
}
export const place = (p: Pos) => ({ left: p.x * 100 + '%', top: p.y * 100 + '%' })
export function Picture({
  f,
  pulse = [],
  paused = false,
  muted = true,
  volume = 0.5,
}: {
  f?: Frame
  pulse?: Pos[]
  paused?: boolean
  muted?: boolean
  volume?: number
}) {
  return (
    <div className="picture">
      {f && (
        <>
          <div className="film">
            {f.kind === 'text' ? (
              <strong>{f.title}</strong>
            ) : f.kind === 'video' ? (
              <video
                loop
                playsInline
                src={f.src}
                muted={muted}
                ref={(node) => {
                  if (!node) return
                  node.volume = volume
                  if (paused) node.pause()
                  else if (node.paused) void node.play().catch(() => {})
                }}
              />
            ) : (
              <Plane src={f.src} cam={f.camera} fill={f.fill} grid={f.grid}>
                {f.tokens.map((t, i) => (
                  <div key={i} className={'publicToken ' + (!t.photo ? 'ring' : '')} style={place(t)}>
                    {t.photo && <img src={t.photo} />}
                  </div>
                ))}
                {pulse.map((p, i) => (
                  <i className="flash" key={i} style={place(p)} />
                ))}
                {f.fog.map((p, i) => (
                  <div
                    key={i}
                    className="veil"
                    style={{ ...place(p), width: p.w * 100 + '%', height: p.h * 100 + '%' }}
                  />
                ))}
              </Plane>
            )}
          </div>
          {!!f.roster.length && (
            <aside>
              {f.roster.map((a, i) => (
                <div key={i}>
                  {a.photo && <img src={a.photo} />} {a.name}
                </div>
              ))}
            </aside>
          )}
        </>
      )}
    </div>
  )
}
export function Projection() {
  const { air, pulse, paused, connected, b, world, videoAudio } = useDesk()
  const a = asset(world, air?.source || ''),
    gain = b.mix.channels.find((c) => c.id === (a ? channel(b.mix, a) : 'video'))?.gain || 0
  return connected && screenWindow
    ? createPortal(
        <Picture
          f={air}
          pulse={pulse}
          paused={paused}
          muted={!videoAudio}
          volume={b.mix.volume * gain}
        />,
        screenWindow.document.body,
      )
    : null
}
export function ScreenControl({ compact = false }: { compact?: boolean }) {
  const { b, connected, air, reserve, v, pulse, history, paused, world, s, videoAudio } = useDesk()
  const [size, setSize] = useState('16 / 9')
  useEffect(() => {
    if (!connected || !screenWindow) return
    const w = screenWindow,
      resize = () => setSize(w.innerWidth + ' / ' + w.innerHeight)
    resize()
    w.addEventListener('resize', resize)
    return () => w.removeEventListener('resize', resize)
  }, [connected])
  const screen = (
    <div className="preview" style={{ aspectRatio: size }}>
      <Picture f={air} pulse={pulse} paused={paused} />
      {!air && <MonitorOff size={compact ? 21 : 40} />}
    </div>
  )
  const pause = () => {
    update({ paused: !paused })
    if (paused && air?.follow) sync()
  }
  const buttons = (
    <div className="row wrap">
      {!connected && (
        <Btn icon={Monitor} onClick={connect}>
          Открыть экран
        </Btn>
      )}
      {compact && (
        <Btn icon={GalleryHorizontalEnd} title="Запас и кадры игроков" onClick={() => open('stage')}>
          Кадры
        </Btn>
      )}
      {!compact && v.image && (
        <Btn
          icon={MonitorUp}
          className="accent"
          title={'Показать игрокам · ' + v.name}
          onClick={() => publish(project(b))}
        >
          Показать карту
        </Btn>
      )}
      {air?.kind === 'video' && (
        <Btn
          icon={Volume2}
          title="Звук видео"
          aria-pressed={videoAudio}
          onClick={() => update({ videoAudio: !videoAudio })}
        >
          {compact ? '' : 'Звук видео'}
        </Btn>
      )}
      {reserve && (
        <Btn
          icon={ArrowLeftRight}
          title={'Поменять с запасом · ' + reserve.title}
          onClick={() => publish(reserve)}
        >
          Смена
        </Btn>
      )}
      {air && (air.kind === 'video' || air.follow) && (
        <Btn icon={paused ? Play : Pause} title={paused ? 'Продолжить' : 'Пауза'} onClick={pause} />
      )}
    </div>
  )
  if (compact)
    return (
      <div className="row compactScreen">
        <button className="screenButton" title="Эфир, запас и история" onClick={() => open('stage')}>
          {screen}
        </button>
        <div className="stack grow">
          <b>{air ? air.title : connected ? 'Чёрный экран' : 'Экран отключён'}</b>
          {buttons}
        </div>
      </div>
    )
  return (
    <div className="stack pad">
      <div className="row wrap">
        <Btn icon={Monitor} onClick={connect}>
          {connected ? 'К окну игроков' : 'Подключить экран'}
        </Btn>
        {connected && (
          <>
            <Btn icon={Expand} onClick={() => screenWindow && fullscreen(screenWindow)}>
              На весь экран
            </Btn>
            <Btn icon={Square} onClick={() => screenWindow?.close()}>
              Отключить
            </Btn>
          </>
        )}
        <Btn className="danger" icon={MonitorOff} onClick={hide}>
          Скрыть
        </Btn>
      </div>
      <div className="row">
        <Radio size={16} />
        <b>
          {connected ? 'Эфир' : 'Предпросмотр'} · {air?.title || 'Чёрный экран'}
        </b>
      </div>
      {screen}
      {buttons}
      <div className="row wrap">
        {(
          [
            ['roster', 'Участники', Users],
            ['follow', 'Моя камера', Focus],
            ['fill', 'Заполнить', Expand],
          ] as const
        ).map(([k, label, Icon]) => (
          <Btn
            key={k}
            icon={Icon}
            aria-pressed={b.output[k]}
            onClick={() => {
              change((b) => {
                b.output[k] = !b.output[k]
              })
              if (air?.source === v.id) update({ air: project(get().b), paused: false })
            }}
          >
            {label}
          </Btn>
        ))}
      </div>
      <h4>Запас · {reserve?.title || 'пусто'}</h4>
      <div className="row wrap">
        <Btn icon={Map} onClick={() => update({ reserve: project(b) })}>
          В запас · {v.name}
        </Btn>
        {allowed(world, s.art) && (
          <Btn
            onClick={() => {
              const a = asset(world, s.art)
              if (a)
                update({
                  reserve: {
                    ...project(b),
                    kind: 'image',
                    src: a.src,
                    title: a.name,
                    tokens: [],
                    roster: [],
                    fog: [],
                    camera: home,
                    source: a.id,
                    grid: false,
                    follow: false,
                  },
                })
            }}
          >
            В запас · обложка
          </Btn>
        )}
      </div>
      {reserve && (
        <button className="thumb" onClick={() => publish(reserve)}>
          <Picture f={reserve} paused />В эфир
        </button>
      )}
      <h4>
        <GalleryHorizontalEnd size={17} /> История показа
      </h4>
      <div className="strip">
        {history.map((f, i) => (
          <button className="thumb" key={i} onClick={() => publish(f)}>
            <Picture f={f} paused />
            {f.title}
          </button>
        ))}
      </div>
      <small>
        Двойной щелчок в окне игроков разворачивает его. Alt + H скрывает весь кадр. Видео звучит только
        в окне игроков.
      </small>
    </div>
  )
}
