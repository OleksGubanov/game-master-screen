import { log } from '../engine/diagnostics'
import { execute, sendFrame, bindOutput } from '../engine/commands'
import { installShortcuts } from '../shortcuts'
import { createPortal } from 'react-dom'
import { useLayoutEffect, useEffect, useState, type ReactNode } from 'react'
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
  Users,
  Focus,
  Square,
  Eye,
  EyeOff,
  PanelsTopLeft,
  History,
} from 'lucide-react'
import { allowed, channel, clamp, type Camera, type Pos } from '../data/model'
import { project, refresh, hasMap, type Frame } from '../engine/frame'
import { change, hide, get, open, say, update, useDesk, prepareFile } from '../engine/session'
import { Mosaic, Composer } from './composer'
import { Drawings } from './shapes'
import { Btn, useSize } from './parts'

let screenWindow: Window | null = null
export function fullscreen(w: Window = window) {
  if (w.document.fullscreenElement) void w.document.exitFullscreen()
  else void w.document.documentElement.requestFullscreen().catch(() => say('Нажмите F11 в нужном окне'))
}
bindOutput({
  open: connect,
  close: () => {
    hide()
    screenWindow?.close()
  },
})
function connect() {
  if (screenWindow && !screenWindow.closed) {
    screenWindow.focus()
    return
  }
  const w = window.open('', '_blank', 'popup,width=1120,height=700')
  if (!w) throw Error('Window blocked')
  hide()
  screenWindow = w
  w.document.title = 'Экран игроков'
  for (const s of document.querySelectorAll('style')) w.document.head.appendChild(s.cloneNode(true))
  w.document.body.className = 'audience'
  w.document.body.style.visibility = 'hidden'
  w.addEventListener('error', () => {
    if (w === screenWindow) {
      log('screen', 'player-error', 'error')
      hide()
    }
  })
  w.document.body.ondblclick = () => fullscreen(w)
  installShortcuts(w, 'player', () => fullscreen(w))
  const disconnect = () => {
    clearInterval(watch)
    if (screenWindow !== w) return
    log('screen', 'disconnect', 'warning')
    screenWindow = null
    hide()
    update({ connected: false })
  }
  const watch = window.setInterval(() => {
    if (w.closed) disconnect()
  }, 300)
  w.addEventListener('pagehide', disconnect, { once: true })
  log('screen', 'connect', 'ok')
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
      {f?.plan ? (
        <Mosaic t={f.plan} f={f} paused={paused} pulse={pulse} />
      ) : (
        f && (
          <>
            <div className="film">
              {f.kind === 'text' ? (
                <strong>{f.title}</strong>
              ) : f.kind === 'video' ? (
                <video
                  style={{ objectFit: f.fill ? 'cover' : 'contain' }}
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
                  <Drawings lines={f.ink} />
                  {f.tokens.map((t, i) => (
                    <div key={i} className={'publicToken ' + (!t.photo ? 'ring' : '')} style={place(t)}>
                      {t.photo && <img src={t.photo} />}
                    </div>
                  ))}
                  {pulse.map((p, i) => (
                    <i className="flash" key={i} style={place(p)} />
                  ))}
                  <Drawings lines={f.fog} fog />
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
        )
      )}
    </div>
  )
}
function useConfirmation(w: Window | null, revision: number, showing: boolean) {
  useLayoutEffect(() => {
    if (!w || w.closed) return
    const body = w.document.body
    const current = () => w === screenWindow && !w.closed && revision === get().revision
    if (!showing) {
      body.style.visibility = 'hidden'
      body.querySelectorAll('video').forEach((v) => v.pause())
      return
    }
    let cancelled = false
    const timeout = window.setTimeout(() => {
      if (current()) {
        log('screen', 'confirmation', 'warning', undefined, revision)
        update({ pendingError: true })
      }
    }, 2000)
    const abort = new AbortController()
    const images = [...body.querySelectorAll('img')]
    const videos = [...body.querySelectorAll('video')]
    // Keep already loaded resources visible during live camera and geometry updates.
    if (images.some((img) => !img.complete || !img.naturalWidth) || videos.some((v) => v.readyState < 2))
      body.style.visibility = 'hidden'
    const media = [...images, ...videos]
    const ready = media.map(
      (node) =>
        new Promise<void>((resolve, reject) => {
          const options = { once: true, signal: abort.signal }
          node.addEventListener('error', reject, options)
          if (node.tagName === 'IMG') {
            const image = node as HTMLImageElement
            if (image.complete && !image.naturalWidth) return reject()
            image.decode().then(resolve, reject)
          } else {
            const video = node as HTMLVideoElement
            if (video.error) return reject()
            if (video.readyState >= 2) resolve()
            else video.addEventListener('loadeddata', () => resolve(), options)
          }
        }),
    )
    Promise.all(ready)
      .then(() => {
        if (cancelled || !current()) return
        w.requestAnimationFrame(() => {
          if (cancelled || !current()) return
          body.style.visibility = ''
          w.requestAnimationFrame(() => {
            if (cancelled || !current()) return
            clearTimeout(timeout)
            if (get().pendingError) log('screen', 'confirmation', 'recovered', undefined, revision)
            log('screen', 'confirmation', 'confirmed', undefined, revision)
            update({ confirmed: revision, pendingError: false })
          })
        })
      })
      .catch(() => {
        if (cancelled || !current()) return
        log('media', 'projection', 'error', undefined, revision)
        hide()
        say('Не удалось загрузить кадр. Экран скрыт')
      })
    return () => {
      cancelled = true
      clearTimeout(timeout)
      abort.abort()
    }
  }, [w, revision, showing])
}
export function Projection() {
  const { air, curtain, pulse, paused, connected, b, world, videoAudio, revision } = useDesk()
  useConfirmation(connected ? screenWindow : null, revision, !!air && !curtain)
  const a = allowed(world, air?.source || ''),
    gain = b.mix.channels.find((c) => c.id === (a ? channel(b.mix, a) : 'video'))?.gain || 0
  return connected && screenWindow && !screenWindow.closed
    ? createPortal(
        <Picture
          f={curtain ? undefined : air}
          pulse={pulse}
          paused={paused}
          muted={!videoAudio}
          volume={b.mix.muted?.includes(a ? channel(b.mix, a) : 'video') ? 0 : b.mix.volume * gain}
        />,
        screenWindow.document.body,
      )
    : null
}
export function ScreenControl({ compact = false }: { compact?: boolean }) {
  const {
    b,
    connected,
    air,
    reserve,
    v,
    pulse,
    history,
    paused,
    curtain,
    world,
    s,
    videoAudio,
    revision,
    confirmed,
    pendingError,
    detail,
    modal,
  } = useDesk()
  const [query, search] = useState('')
  const files = world.assets.filter(
    (a) =>
      a.kind !== 'audio' &&
      !a.private &&
      (a.name + ' ' + a.folder).toLowerCase().includes(query.trim().toLowerCase()),
  )
  const [size, setSize] = useState('16 / 9'),
    [tab, set] = useState(modal === 'stage' && detail === 'reserve' ? 'reserve' : 'live')
  const [monitors, outputs] = useState<{ id: number; name: string }[]>([]),
    [monitor, pick] = useState(0)
  useEffect(() => {
    if (!connected || !screenWindow) return
    const w = screenWindow,
      resize = () => setSize(w.innerWidth + ' / ' + w.innerHeight)
    resize()
    w.addEventListener('resize', resize)
    return () => w.removeEventListener('resize', resize)
  }, [connected])
  useEffect(() => {
    if (!window.studioOutput) return
    let request = 0
    const refresh = () => {
      const id = ++request
      void window.studioOutput
        ?.list()
        .then((o) => {
          if (request !== id) return
          outputs(o.displays)
          pick(o.current)
        })
        .catch(() => {
          if (request === id) {
            log('screen', 'list', 'error')
            say('Не получен список дисплеев')
          }
        })
    }
    refresh()
    const unsubscribe = window.studioOutput.monitors(refresh)
    window.addEventListener('focus', refresh)
    return () => {
      request++
      unsubscribe()
      window.removeEventListener('focus', refresh)
    }
  }, [connected])
  const active = air && !curtain ? air : undefined,
    standby = reserve && refresh(b, reserve)
  const isMap = hasMap(active, v.id)
  const verified = connected && revision === confirmed
  const label = !connected
    ? 'Кадр'
    : verified
      ? 'Эфир'
      : pendingError
        ? 'Нет подтверждения'
        : 'Отправлен'
  const title = active
    ? label + (active.plan ? ' · Макет' : ' · ' + active.title)
    : connected
      ? air?.plan ? 'Макет скрыт' : 'Чёрный экран'
      : 'Экран отключён'
  const swap = (
    <Btn
      icon={ArrowLeftRight}
      title={'Поменять с запасом · ' + (reserve?.title || 'пусто')}
      disabled={!standby}
      onClick={() => standby && sendFrame(b, 'reserve')}
    />
  )
  const playback = (
    <>
      {active?.kind === 'video' && (
        <Btn
          disabled={!connected}
          icon={Volume2}
          title="Звук видео"
          aria-pressed={videoAudio}
          onClick={() => update({ videoAudio: !videoAudio })}
        />
      )}
      {(active?.kind === 'video' || active?.kind === 'map') && (
        <Btn
          icon={paused ? Play : Pause}
          aria-pressed={paused}
          title={paused ? 'Продолжить' : 'Пауза'}
          onClick={() => execute({ id: 'screen.pause', value: !paused })}
        />
      )}
    </>
  )
  const output = (
    <Btn
      icon={connected ? Monitor : MonitorOff}
      aria-pressed={connected}
      title={connected ? 'Перейти к окну игроков' : 'Открыть экран игроков'}
      onClick={() => execute({ id: 'screen.connect' })}
    >
      {connected ? (compact ? '' : 'К окну игроков') : 'Открыть экран'}
    </Btn>
  )
  const full = (
    <Btn
      icon={Expand}
      title="Весь экран игроков"
      disabled={!connected}
      onClick={() =>
        window.studioOutput ? window.studioOutput.full() : screenWindow && fullscreen(screenWindow)
      }
    />
  )
  // When a second preview mounts mid-video, follow the visible player window.
  useEffect(() => {
    if (
      !connected ||
      !active ||
      !(active.kind === 'video' || Object.values(active.media || {}).some((x) => x.video))
    )
      return
    const id = window.setInterval(() => {
      const source = screenWindow?.document.querySelectorAll('video')
      if (!source?.length) return
      document.querySelectorAll<HTMLVideoElement>('.monitorBox.broadcast video').forEach((el) => {
        const original = Array.from(source).find((v) => v.src === el.src)
        if (original && el.readyState > 0 && Math.abs(original.currentTime - el.currentTime) > 0.18)
          el.currentTime = original.currentTime
      })
    }, 500)
    return () => clearInterval(id)
  }, [active, connected])
  const item = (f: Frame | undefined, live: boolean) => (
    <div
      className={live ? 'monitorBox broadcast' : 'monitorBox'}
      style={{
        aspectRatio: size,
        width: compact ? 'min(100cqw,calc((100cqh - 20px) * ' + size + '))' : undefined,
      }}
    >
      <Picture f={f} pulse={live ? pulse : []} paused={!live || paused} />
      {!f && <MonitorOff size={19} />}
    </div>
  )
  if (compact)
    return (
      <div className="row compactCast">
        <button className="slot" title="Эфир, запас и история" onClick={() => open('stage')}>
          {item(verified ? active : undefined, true)}
          <span className={active && verified ? 'onAir' : ''}>
            {paused && active ? 'Пауза · ' : ''}
            {title}
          </span>
        </button>
        {swap}
        <button className="slot" title="Подготовить запас" onClick={() => open('stage', 'reserve')}>
          {item(standby, false)}
          <span>Запас · {standby?.plan ? 'Макет' : standby?.title || '+'}</span>
        </button>
        <div className="row wrap transport">
          {output}
          {connected && full}
          {playback}
        </div>
      </div>
    )
  return (
    <div className="stack pad deskOutput">
      <div className="row wrap">
        {output}
        {connected && (
          <>
            {full}
            <Btn icon={Square} onClick={() => execute({ id: 'screen.disconnect' })}>
              Отключить
            </Btn>
          </>
        )}
        {monitors.length > 0 && (
          <select
            className="grow"
            aria-label="Дисплей игроков"
            value={monitor}
            onChange={async (e) => {
              const id = Number(e.target.value)
              hide()
              if (await window.studioOutput?.move(id).catch(() => false)) pick(id)
              else {
                log('screen', 'move', 'error')
                say('Дисплей недоступен')
              }
            }}
          >
            <option value={0}>Автовыбор</option>
            {monitors.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        )}
        <Btn
          icon={active ? Eye : EyeOff}
          disabled={!air}
          title={active ? 'Скрыть у игроков' : 'Вернуть кадр'}
          aria-pressed={!!active}
          onClick={() => (active ? execute({ id: 'screen.hide' }) : execute({ id: 'screen.reveal' }))}
        >
          {active ? (verified ? 'Виден' : label) : air?.plan ? 'Вернуть макет' : 'Скрыт'}
        </Btn>
      </div>
      <div className="row wrap outputTabs">
        <Btn icon={Radio} aria-pressed={tab === 'live'} onClick={() => set('live')}>
          Эфир и запас
        </Btn>
        <Btn icon={ArrowLeftRight} aria-pressed={tab === 'reserve'} onClick={() => set('reserve')}>
          Подготовить запас
        </Btn>
        <Btn icon={PanelsTopLeft} aria-pressed={tab === 'layout'} onClick={() => set('layout')}>
          Компоновщик
        </Btn>
      </div>
      {tab === 'layout' ? (
        <Composer key={s.id} aspect={size} />
      ) : tab === 'reserve' ? (
        <>
          <div className="row wrap">
            <Btn
              icon={Map}
              onClick={() => {
                update({ reserve: project(b) })
                set('live')
              }}
            >
              Карта · {v.name}
            </Btn>
            {allowed(world, s.art) && (
              <Btn
                onClick={() => {
                  prepareFile(s.art)
                  set('live')
                }}
              >
                Обложка сцены
              </Btn>
            )}
            <small>Выбор меняет только запас</small>
          </div>
          {!!history.length && (
            <>
              <h4>Недавний эфир</h4>
              <div className="strip">
                {history.map((f, i) => {
                  const recent = refresh(b, f)
                  return (
                    recent && (
                      <button
                        className="thumb"
                        title={'В запас · ' + recent.title}
                        key={i}
                        onClick={() => {
                          update({ reserve: recent })
                          set('live')
                        }}
                      >
                        <Picture f={recent} paused />
                        {recent.plan ? 'Макет' : recent.title}
                      </button>
                    )
                  )
                })}
              </div>
            </>
          )}
          <input
            type="search"
            placeholder="Изображение, видео или папка"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div className="gallery">
            {files.map((a) => (
              <button
                className="sourceChip"
                key={a.id}
                aria-pressed={standby?.source === a.id}
                onClick={() => {
                  prepareFile(a.id)
                  set('live')
                }}
              >
                {a.kind === 'image' ? <img loading="lazy" src={a.src} /> : <span>Видео</span>}
                <small>{a.folder}</small>
                {a.name}
              </button>
            ))}
            {!files.length && <small>Нет подходящих общедоступных файлов</small>}
          </div>
        </>
      ) : (
        <>
          <div className="castPair">
            <section>
              <h4>
                {title}
                {paused ? ' · Пауза' : ''}
              </h4>
              {item(verified ? active : undefined, true)}
            </section>
            {swap}
            <section>
              <h4>Запас · {standby?.plan ? 'Макет' : standby?.title || 'пусто'}</h4>
              <button
                className="prepareSlot"
                title="Выбрать файл в запас"
                onClick={() => set('reserve')}
              >
                {item(standby, false)}
                {!standby && <span>Выбрать материал</span>}
              </button>
            </section>
          </div>
          <div className="row wrap">
            {playback}
            {(
              [
                ['roster', 'Участники', Users],
                ['follow', 'Моя камера', Focus],
                ['fill', 'Заполнить', Expand],
              ] as const
            ).map(([k, t, I]) => (
              <Btn
                key={k}
                icon={I}
                aria-pressed={b.output[k]}
                disabled={isMap && !!active?.plan && k === 'roster'}
                onClick={() => {
                  change((b) => {
                    b.output[k] = !b.output[k]
                  })
                }}
              >
                {t}
              </Btn>
            ))}
          </div>
          <div className="row wrap">
            <Btn icon={Map} className="primary" onClick={() => update({ reserve: project(b) })}>
              В запас · {v.name}
            </Btn>
            {allowed(world, s.art) && <Btn onClick={() => prepareFile(s.art)}>В запас · обложка</Btn>}
            {!isMap && v.image && (
              <Btn icon={Radio} onClick={() => sendFrame(b, 'map')}>
                В эфир · {v.name}
              </Btn>
            )}
          </div>
          <small>
            {isMap
              ? 'Без паузы изменения карты передаются в окно игроков.'
              : 'Настройки для следующего показа карты.'}{' '}
            Смена меняет кадры местами. Новое видео без звука.
          </small>
          <h4>
            <History size={16} /> Недавний эфир → в запас
          </h4>
          <div className="strip">
            {history.map((f, i) => {
              const recent = refresh(b, f)
              return (
                recent && (
                  <button
                    className="thumb"
                    title={'В запас · ' + recent.title}
                    key={i}
                    onClick={() => update({ reserve: recent })}
                  >
                    <Picture f={recent} paused />
                    {recent.plan ? 'Макет' : recent.title}
                  </button>
                )
              )
            })}
          </div>
          {!history.length && (
            <small>Здесь будут показанные материалы. Выбор сохранит текущий эфир.</small>
          )}
        </>
      )}
    </div>
  )
}
