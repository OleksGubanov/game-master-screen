import { fieldGesture } from './parts'
import { useState, useRef, useEffect } from 'react'
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Repeat,
  Repeat1,
  ArrowDown,
  ArrowUp,
  Pin,
  Trash2,
  FolderPlus,
  FilePlus,
  Save,
  Plus,
  Music2,
  Headphones,
  Search,
  Check,
  Folder,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { active, asset, channel, uid, type Asset } from '../data/model'
import { media } from '../data/io'
import { change, get, update, layout, say, sound, useDesk } from '../engine/session'
import { pauseMusic, peak, queue, playhead, seek, skip, stopMusic, useSong } from '../engine/audio'
import { Btn, Delete } from './parts'
export function Meter({ id }: { id: string }) {
  const bar = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let level = 0
    const tick = setInterval(() => {
      if (!bar.current) return
      level = Math.max(peak(id), level - 0.06)
      bar.current.style.width = 100 * level + '%'
    }, 60)
    return () => clearInterval(tick)
  }, [id])
  return (
    <div className="meter" title="Пиковый уровень сигнала">
      <span ref={bar} />
    </div>
  )
}
export function Mute({ id }: { id: string }) {
  const { b } = useDesk(),
    muted = b.mix.muted?.includes(id)
  return (
    <Btn
      icon={muted ? VolumeX : Volume2}
      title={muted ? 'Включить канал' : 'Заглушить канал'}
      aria-pressed={!!muted}
      onClick={() =>
        change((b) => {
          const m = b.mix
          m.muted = muted ? m.muted?.filter((x) => x !== id) : [...(m.muted || []), id]
        })
      }
    />
  )
}
export function pin(id: string) {
  change((b) => {
    const { s } = active(b)
    s.sounds = s.sounds.includes(id) ? s.sounds.filter((x) => x !== id) : [...s.sounds, id]
  })
}
function timer(n: number) {
  return Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
}
function Scrubber() {
  const [{ elapsed, duration }, time] = useState(playhead)
  useEffect(() => {
    const i = setInterval(() => time(playhead()), 300)
    return () => clearInterval(i)
  }, [])
  return (
    <div className="row">
      <small>{timer(elapsed)}</small>
      <input
        aria-label="Позиция трека"
        type="range"
        min={0}
        max={duration || 1}
        value={elapsed}
        step=".05"
        onChange={(e) => {
          seek(+e.target.value)
          time(playhead())
        }}
      />
      <small>{timer(duration)}</small>
    </div>
  )
}
function start(list: Asset[], id?: string) {
  const tracks = list.filter((a) => a.src)
  if (!tracks.length) return say('Добавьте аудиофайл или выберите быстрый звук')
  queue(
    tracks,
    Math.max(
      0,
      tracks.findIndex((a) => a.id === id),
    ),
    get().b.mix,
  )
}
export function Transport({ mini = false, fallback }: { mini?: boolean; fallback?: Asset[] }) {
  const { s, world, b } = useDesk(),
    song = useSong(),
    track = song.list[song.index],
    mode = b.mix.repeat || 'all'
  const playlist = b.mix.lists?.find((l) => l.id === s.playlist)
  const sources = fallback || playlist?.tracks.map((id) => asset(world, id)).filter((a) => !!a) || []
  const playing = !!track && !song.paused
  const title = track ? track.name : playlist?.name || 'Музыка'
  return (
    <div className={'player ' + (mini ? 'tiny' : '')}>
      <div className="row">
        <Btn icon={SkipBack} title="Предыдущий трек" disabled={!track} onClick={() => skip(-1)} />
        <Btn
          icon={playing ? Pause : Play}
          className="accent"
          title={playing ? 'Пауза музыки' : track ? 'Продолжить музыку' : 'Запустить плейлист'}
          disabled={!track && !sources.some((a) => a.src)}
          onClick={() => (track ? pauseMusic() : start(sources))}
        />
        <Btn icon={SkipForward} title="Следующий трек" disabled={!track} onClick={() => skip(1)} />
        <div className="grow trackLabel">
          <b>{title}</b>
          {!mini && (
            <small>
              {track
                ? (song.paused ? 'Пауза' : 'Сейчас играет') +
                  ' · ' +
                  (song.index + 1) +
                  ' / ' +
                  song.list.length
                : 'Выберите композицию'}
            </small>
          )}
        </div>
        {!mini && (
          <Btn
            icon={mode === 'one' ? Repeat1 : Repeat}
            aria-pressed={mode !== 'none'}
            title="Повтор очереди"
            onClick={() =>
              change((b) => {
                b.mix.repeat = mode === 'all' ? 'one' : mode === 'one' ? 'none' : 'all'
              })
            }
          >
            {mode === 'one' ? 'Один' : mode === 'all' ? 'Все' : 'Без повтора'}
          </Btn>
        )}
        <Btn icon={Square} title="Остановить музыку" disabled={!track} onClick={stopMusic} />
      </div>
      {!mini && <Scrubber />}
      {song.error && <small className="danger">{song.error}</small>}
    </div>
  )
}
export function Music() {
  const { b, world, s, playing } = useDesk(),
    mix = b.mix,
    song = useSong()
  const [listId, setList] = useState(''),
    [q, setQ] = useState(''),
    [path, folder] = useState(''),
    [route, setRoute] = useState(''),
    [name, input] = useState(''),
    [sel, select] = useState<string[]>([]),
    [loading, progress] = useState(''),
    [limit, more] = useState(80),
    [order, sort] = useState('queue')
  const addFiles = useRef<HTMLInputElement>(null),
    addFolder = useRef<HTMLInputElement>(null)
  const list = mix.lists?.find((l) => l.id === listId)
  const tracks = world.assets.filter((a) => a.kind === 'audio')
  const index = new Map(tracks.map((x) => [x.id, x]))
  const subset = list ? list.tracks.map((id) => index.get(id)).filter((a) => !!a) : tracks
  const folders = [
    ...new Set(
      tracks.flatMap((a) =>
        a.folder.split(' / ').map((_, i) =>
          a.folder
            .split(' / ')
            .slice(0, i + 1)
            .join(' / '),
        ),
      ),
    ),
  ]
  const visible = subset.filter(
    (a) =>
      (!path || a.folder === path || a.folder.startsWith(path + ' / ')) &&
      (!route || channel(mix, a) === route) &&
      (a.folder + ' ' + a.name).toLowerCase().includes(q.toLowerCase()),
  )
  if (order === 'name') visible.sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }))
  const selection = new Set(sel)
  const checked = visible.filter((a) => selection.has(a.id)).map((a) => a.id)
  const chosen = new Set(checked)
  function go(id: string) {
    setList(id)
    folder('')
    setQ('')
    setRoute('')
    select([])
    more(80)
    sort('queue')
  }
  function make() {
    if (!name.trim()) return
    const id = uid(),
      ids = (checked.length ? checked : visible.map((x) => x.id)).filter((i) => index.get(i)?.src)
    change((b) => {
      ;(b.mix.lists ??= []).push({ id, name: name.trim(), tracks: ids })
    })
    input('')
    go(id)
  }
  async function readFiles(el: HTMLInputElement) {
    const files = Array.from(el.files || []).filter((f) => f.type.startsWith('audio/'))
    el.value = ''
    if (!files.length) return say('Нет поддерживаемых аудиофайлов')
    const imported: Asset[] = []
    const id = world.id
    const total = [...world.assets.map((a) => a.binary?.size || 0), ...files.map((f) => f.size)].reduce(
      (sum, n) => sum + n,
      0,
    )
    if (total >= 768 * 1024 ** 2 || world.assets.filter((a) => a.binary).length + files.length > 2496)
      return say('Папка не поместится в архив проекта. Выберите меньше файлов')
    try {
      for (const f of files) {
        if (get().b.world.id !== id) return
        progress('Импорт · ' + (imported.length + 1) + ' / ' + files.length)
        const relative = f.webkitRelativePath.split('/').slice(0, -1).join(' / ')
        imported.push(await media(f, relative || path || 'Музыка'))
      }
      if (get().b.world.id !== id) return
      change((b) => {
        b.world.assets.push(...imported)
        for (const a of imported) {
          const root = a.folder.split(' / ')[0]
          if (!Object.hasOwn(b.mix.folders, root) && !(root in Object.prototype))
            b.mix.folders[root] = 'music'
        }
        const to = b.mix.lists?.find((x) => x.id === listId)
        to?.tracks.push(...imported.map((a) => a.id))
      })
      go(listId)
      say('Добавлено файлов · ' + imported.length)
    } catch {
      say('Не удалось прочитать аудиофайлы')
    } finally {
      progress('')
    }
  }
  function send(to: string) {
    if (!to) return
    change((b) => {
      const target = b.mix.lists?.find((l) => l.id === to)!
      const existing = new Set(target.tracks)
      for (const id of checked) if (index.get(id)?.src && !existing.has(id)) target.tracks.push(id)
    })
    say('Добавлено в плейлист')
    select([])
  }
  const playingId = song.list[song.index]?.id
  function shift(id: string, d: number) {
    change((b) => {
      const tracks = b.mix.lists!.find((x) => x.id === listId)!.tracks,
        i = tracks.indexOf(id)
      tracks.splice(i, 1)
      tracks.splice(i + d, 0, id)
    })
  }
  return (
    <div className="column musicArea">
      <Transport fallback={visible} />
      <div className="row wrap musicBar">
        <Btn icon={FilePlus} onClick={() => addFiles.current?.click()} disabled={!!loading}>
          Файлы
        </Btn>
        <Btn icon={FolderPlus} onClick={() => addFolder.current?.click()} disabled={!!loading}>
          Папка
        </Btn>
        <input
          hidden
          type="file"
          multiple
          accept="audio/*"
          ref={addFiles}
          onChange={(e) => void readFiles(e.target)}
        />
        <input
          hidden
          type="file"
          multiple
          {...{ webkitdirectory: '' }}
          ref={addFolder}
          onChange={(e) => void readFiles(e.target)}
        />
        <div className="grow" />
        {loading ? (
          <small>{loading}</small>
        ) : (
          <Btn icon={Play} disabled={!visible.some((x) => x.src)} onClick={() => start(visible)}>
            Играть выборку · {visible.filter((a) => a.src).length}
          </Btn>
        )}
      </div>
      <div className="musicBody">
        <div className="browserRail">
          <Btn icon={Music2} aria-pressed={!listId && !path} onClick={() => go('')}>
            Все · {tracks.length}
          </Btn>
          <h4>Плейлисты</h4>
          {mix.lists?.map((l) => (
            <Btn
              icon={l.id === s.playlist ? Pin : Headphones}
              key={l.id}
              aria-pressed={l.id === listId}
              onClick={() => go(l.id)}
            >
              <span>{l.name}</span>
              <small>{l.tracks.length}</small>
            </Btn>
          ))}
          <h4>Папки</h4>
          {folders.map((f) => (
            <Btn
              key={f}
              title={f}
              icon={Folder}
              aria-pressed={f === path}
              onClick={() => {
                go('')
                folder(f)
              }}
              style={{ paddingLeft: 6 + 12 * (f.split(' / ').length - 1) }}
            >
              <span>{f.split(' / ').at(-1)}</span>
            </Btn>
          ))}
        </div>
        <div className="column musicTable">
          {list && (
            <div className="row wrap opt">
              <input
                className="grow"
                title="Название плейлиста"
                value={list.name}
                onChange={(e) =>
                  change((b) => {
                    b.mix.lists!.find((x) => x.id === list.id)!.name = e.target.value
                  }, fieldGesture(e.currentTarget))
                }
              />
              <Btn
                icon={Pin}
                aria-pressed={s.playlist === list.id}
                onClick={() =>
                  change((b) => {
                    active(b).s.playlist = s.playlist === list.id ? undefined : list.id
                  })
                }
              >
                {s.playlist === list.id ? 'У сцены' : 'Для сцены'}
              </Btn>
              <Delete
                key={list.id}
                run={() => {
                  change((b) => {
                    b.mix.lists = b.mix.lists?.filter((l) => l.id !== list.id)
                    for (const sc of b.world.scenes) if (sc.playlist === list.id) delete sc.playlist
                  })
                  go('')
                }}
              />
            </div>
          )}
          {path && (
            <label className="row opt">
              Канал папки
              <select
                className="grow"
                value={mix.folders[path] || ''}
                onChange={(e) =>
                  change((b) => {
                    if (e.target.value) b.mix.folders[path] = e.target.value
                    else delete b.mix.folders[path]
                  })
                }
              >
                <option value="">Наследовать</option>
                {mix.channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="row wrap opt">
            <Search size={16} />
            <input
              className="grow"
              type="search"
              value={q}
              placeholder="Трек или папка"
              onChange={(e) => {
                setQ(e.target.value)
                select([])
              }}
            />
            <select
              aria-label="Фильтр по каналу"
              className="grow"
              value={route}
              onChange={(e) => {
                setRoute(e.target.value)
                select([])
              }}
            >
              <option value="">Все каналы</option>
              {mix.channels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Btn
              aria-pressed={order === 'name'}
              onClick={() => sort(order === 'name' ? 'queue' : 'name')}
            >
              А–Я
            </Btn>
          </div>
          <div className="row wrap opt batch">
            <Btn
              icon={Check}
              disabled={!visible.length}
              aria-pressed={!!visible.length && checked.length === visible.length}
              onClick={() => select(checked.length === visible.length ? [] : visible.map((x) => x.id))}
            >
              {checked.length ? 'Выбрано · ' + checked.length : 'Выбрать все'}
            </Btn>
            {!!checked.length && (
              <>
                <select
                  className="grow"
                  aria-label="Назначить канал выбранным"
                  value=""
                  onChange={(e) => {
                    change((b) => {
                      for (const id of checked)
                        if (e.target.value === 'inherit') delete b.mix.routing[id]
                        else b.mix.routing[id] = e.target.value
                    })
                    select([])
                  }}
                >
                  <option disabled value="">
                    Назначить канал
                  </option>
                  <option value="inherit">По папке</option>
                  {mix.channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {!!mix.lists?.length && (
                  <select
                    className="grow"
                    aria-label="В плейлист"
                    value=""
                    onChange={(e) => send(e.target.value)}
                  >
                    <option value="">В плейлист</option>
                    {mix.lists.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                )}
                {list && (
                  <Btn
                    icon={Trash2}
                    title="Убрать из плейлиста"
                    onClick={() => {
                      change((b) => {
                        const t = b.mix.lists!.find((x) => x.id === list.id)!
                        t.tracks = t.tracks.filter((id) => !chosen.has(id))
                      })
                      select([])
                    }}
                  />
                )}
              </>
            )}
          </div>
          <div className="scroll tracks">
            {visible.slice(0, limit).map((a) => {
              const i = list?.tracks.indexOf(a.id) ?? 0,
                isNow = playingId === a.id
              return (
                <div
                  key={a.id}
                  draggable
                  onDragStart={(e) => {
                    e.stopPropagation()
                    e.dataTransfer.setData('application/x-shirma-track', a.id)
                  }}
                  className={'row track ' + (isNow ? 'now' : '')}
                >
                  <input
                    type="checkbox"
                    aria-label={'Выбрать · ' + a.name}
                    checked={chosen.has(a.id)}
                    onChange={() =>
                      select(chosen.has(a.id) ? sel.filter((id) => id !== a.id) : [...sel, a.id])
                    }
                  />
                  <Btn
                    icon={isNow && !song.paused ? Pause : Play}
                    title={(isNow && !song.paused ? 'Пауза · ' : 'Играть · ') + a.name}
                    aria-pressed={(isNow && !song.paused) || playing.includes(a.id)}
                    onClick={() => (!a.src ? sound(a.id) : isNow ? pauseMusic() : start(visible, a.id))}
                  />
                  <button
                    className="grow trackLabel"
                    title={a.folder + ' / ' + a.name}
                    onClick={() =>
                      select(chosen.has(a.id) ? sel.filter((id) => id !== a.id) : [...sel, a.id])
                    }
                  >
                    <b>{a.name}</b>
                    <small>
                      {a.folder} · {mix.channels.find((c) => c.id === channel(mix, a))?.name}
                    </small>
                  </button>
                  {list && order === 'queue' && (
                    <>
                      <Btn
                        icon={ArrowUp}
                        title="Выше"
                        disabled={i === 0}
                        onClick={() => shift(a.id, -1)}
                      />
                      <Btn
                        icon={ArrowDown}
                        title="Ниже"
                        disabled={i === list.tracks.length - 1}
                        onClick={() => shift(a.id, 1)}
                      />
                    </>
                  )}
                  {a.src && (
                    <Btn
                      icon={playing.includes(a.id) ? Square : Volume2}
                      title="Эффект поверх музыки"
                      aria-pressed={playing.includes(a.id)}
                      onClick={() => sound(a.id)}
                    />
                  )}
                  <Btn
                    icon={Pin}
                    title={(s.sounds.includes(a.id) ? 'Убрать с пульта · ' : 'На пульт · ') + a.name}
                    aria-pressed={s.sounds.includes(a.id)}
                    onClick={() => pin(a.id)}
                  />
                </div>
              )
            })}
            {limit < visible.length && (
              <Btn icon={Plus} onClick={() => more(limit + 80)}>
                Ещё · {visible.length - limit}
              </Btn>
            )}
            {!visible.length && <small>Нет совпадений. Добавьте аудиофайлы или измените фильтр.</small>}
          </div>
          <div className="row opt">
            <input
              value={name}
              placeholder="Новый плейлист"
              onChange={(e) => input(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') make()
              }}
            />
            <Btn icon={Save} disabled={!name.trim()} onClick={make}>
              {checked.length ? 'Из выбранных' : 'Из выборки'}
            </Btn>
          </div>
        </div>
      </div>
    </div>
  )
}
export function openMusic() {
  const b = get().b
  const l = b.desk.layouts.find((l) => l.id === 'music')
  if (!l)
    change((b) => {
      b.desk.layouts.push({
        id: 'music',
        name: 'Музыка',
        tree: { id: uid(), type: 'music' },
        tools: ['display', 'sound'],
        height: 126,
      })
    })
  update({ modal: undefined })
  layout('music')
}
