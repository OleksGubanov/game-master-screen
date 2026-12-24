import { ChooseAsset } from './assets'
import { organize } from '../engine/commands'
import { active } from '../data/model'
import { useEffect, useState } from 'react'
import {
  Play,
  Pause,
  Square,
  Plus,
  RotateCcw,
  Timer,
  Dices,
  Volume2,
  MonitorUp,
  Music2,
  CloudRain,
  DoorOpen,
  CloudLightning,
  SlidersHorizontal,
  Bookmark,
  Send,
  Trash2,
} from 'lucide-react'
import { asset, channel, clamp, uid, type Roll, type Desk } from '../data/model'
import { silence, useSong } from '../engine/audio'
import { Meter, Mute, Transport, openMusic } from './music'
import { sendFrame } from '../engine/commands'
import {
  change,
  journal,
  open,
  resultText,
  roll,
  say,
  sound,
  startWatch,
  update,
  useDesk,
} from '../engine/session'
import { Btn, Num } from './parts'
export function Result({ x }: { x: Roll }) {
  const { b } = useDesk()
  return (
    <div className="stack result">
      <div className="row">
        <div className="outcome" key={x.id}>
          {x.total}
        </div>
        <div className="stack">
          <b>{x.name}</b>
          <small>
            {x.values.join(' · ')}{' '}
            {x.modifier ? (x.modifier > 0 ? '+' : '−') + Math.abs(x.modifier) : ''}
          </small>
        </div>
      </div>
      <div className="row wrap">
        <Btn icon={MonitorUp} onClick={() => sendFrame(b, { roll: x.id })}>
          Игрокам
        </Btn>
        <Btn
          icon={Send}
          onClick={() => {
            journal(resultText(x))
            say('Записано в журнал')
          }}
        >
          В журнал
        </Btn>
      </div>
    </div>
  )
}
const dice = [4, 6, 8, 10, 12, 20, 100]
function Die({ d }: { d: number }) {
  const n = d === 4 ? 3 : d === 6 ? 4 : d === 8 ? 4 : d === 10 ? 5 : 6
  const a = Array.from({ length: n }, (_, i) => (2 * Math.PI * i) / n + (d === 6 ? Math.PI / 4 : 0)),
    r = d === 6 ? 22 : 19
  return (
    <svg viewBox="0 0 44 44" width={38} height={38}>
      <polygon
        points={a
          .map((t) => [22 + Math.sin(t) * r, (n === 3 ? 25 : 22) - Math.cos(t) * r].join(','))
          .join(' ')}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity=".08"
      />
      <text
        fontSize={d === 100 ? 12 : 14}
        x={22}
        y={n === 3 ? 30 : 27}
        fill="currentColor"
        textAnchor="middle"
        fontWeight={650}
      >
        {d}
      </text>
    </svg>
  )
}
export function Dice({ compact = false }: { compact?: boolean }) {
  const { r, desk } = useDesk(),
    d = desk.dice,
    x = r.rolls[0]
  const [name, input] = useState(''),
    [last, set] = useState(20)
  const setDice = (patch: Partial<Desk['dice']>) =>
    change((b) => {
      Object.assign(b.desk.dice, patch)
    })
  return (
    <div className={'stack dice ' + (compact ? 'mini' : 'pad')}>
      <div className="row diceRow">
        {dice.map((side) => (
          <button
            className="die"
            title={'Бросить d' + side}
            key={side}
            onClick={() => {
              roll(side)
              set(side)
            }}
          >
            <Die d={side} />
          </button>
        ))}
        {compact && (
          <Btn className="lastResult" title="Последний бросок и история" onClick={() => open('roll')}>
            {x?.total ?? '—'}
          </Btn>
        )}
      </div>
      <div className="row wrap">
        <label className="row">
          ×
          <input
            type="number"
            min={1}
            max={40}
            title="Количество кубиков"
            disabled={d.mode !== 'обычно'}
            value={d.mode === 'обычно' ? d.count : 2}
            onChange={(e) => setDice({ count: clamp(Math.round(+e.target.value), 1, 40) })}
          />
        </label>
        <label className="row">
          ±<Num min={-99} max={99} value={d.modifier} set={(modifier) => setDice({ modifier })} />
        </label>
        <select
          className="grow"
          aria-label="Тип броска"
          value={d.mode}
          onChange={(e) => setDice({ mode: e.target.value as typeof d.mode })}
        >
          {['обычно', 'преимущество', 'помеха'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {!compact && (
        <>
          {x && <Result x={x} />}
          <div className="row">
            <input placeholder="Имя набора" value={name} onChange={(e) => input(e.target.value)} />
            <select className="sides" value={last} onChange={(e) => set(+e.target.value)}>
              {dice.map((side) => (
                <option key={side} value={side}>
                  d{side}
                </option>
              ))}
            </select>
            <Btn
              title="Сохранить обычный бросок"
              disabled={!name.trim()}
              icon={Bookmark}
              onClick={() => {
                change((b) => {
                  b.desk.presets.push({ name, sides: last, count: d.count, modifier: d.modifier })
                })
                input('')
              }}
            />
          </div>
          {desk.presets.map((p, i) => (
            <div key={i} className="row">
              <Btn className="grow" icon={Dices} onClick={() => roll(p.sides, { ...p, mode: 'обычно' })}>
                {p.name} · {p.count}d{p.sides} {p.modifier >= 0 ? '+' : ''}
                {p.modifier}
              </Btn>
              <Btn
                title="Удалить набор"
                icon={Trash2}
                onClick={() =>
                  change((b) => {
                    b.desk.presets.splice(i, 1)
                  })
                }
              />
            </div>
          ))}
          <h4>История бросков</h4>
          {r.rolls.slice(1).map((x) => (
            <button key={x.id} className="row start" onClick={() => open('roll', x.id)}>
              <small>{x.time}</small>
              {resultText(x)}
            </button>
          ))}
        </>
      )}
    </div>
  )
}
export function Sound({ compact = false }: { compact?: boolean }) {
  const song = useSong()
  const { b, playing, s, world } = useDesk(),
    mix = b.mix
  return (
    <div className={'stack ' + (compact ? '' : 'pad')}>
      {!compact&&<ChooseAsset accept={['audio']} label="Добавить звук на пульт" pick={a=>void organize(b,{id:'asset.link',file:a.id,target:'sound'})}/>}
      {compact && (
        <div
          className="row wrap soundPad"
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/x-shirma-track')) {
              e.stopPropagation()
              e.preventDefault()
              e.currentTarget.classList.add('receiver')
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
              e.currentTarget.classList.remove('receiver')
          }}
          onDrop={(e) => {
            e.currentTarget.classList.remove('receiver')
            const id = e.dataTransfer.getData('application/x-shirma-track')
            if (asset(world, id)?.kind !== 'audio') return
            e.preventDefault()
            e.stopPropagation()
            const before = (e.target as Element).closest<HTMLElement>('[data-voice]')?.dataset.voice
            if (before === id) return
            change((b) => {
              const items = active(b).s.sounds
              const old = items.indexOf(id)
              if (old >= 0) items.splice(old, 1)
              items.splice(before ? items.indexOf(before) : items.length, 0, id)
            })
          }}
        >
          {s.sounds
            .map((id) => asset(world, id))
            .filter((a) => !!a)
            .map((a) => (
              <Btn
                key={a.id}
                data-voice={a.id}
                draggable
                title={(playing.includes(a.id) ? 'Остановить · ' : 'Воспроизвести · ') + a.name}
                onDragStart={(e) => {
                  e.stopPropagation()
                  e.dataTransfer.setData('application/x-shirma-track', a.id)
                }}
                aria-pressed={playing.includes(a.id)}
                icon={
                  playing.includes(a.id)
                    ? Square
                    : { rain: CloudRain, lute: Music2, knock: DoorOpen, thunder: CloudLightning }[
                        a.id
                      ] || Play
                }
                onClick={() => sound(a.id)}
              >
                {a.name}
              </Btn>
            ))}
          <Btn icon={Plus} title="Добавить звук из фонотеки" onClick={openMusic} />
        </div>
      )}
      {compact && (!!song.list.length || s.playlist) && <Transport mini />}
      <div className="row mixerMaster">
        <Volume2 size={16} />
        <input
          aria-label="Общая громкость"
          type="range"
          value={mix.volume}
          step=".01"
          min="0"
          max="1"
          onChange={(e) =>
            change((b) => {
              b.mix.volume = +e.target.value
            }, false)
          }
        />
        <small>{Math.round(mix.volume * 100)}%</small>
        <Btn icon={Square} title="Остановить музыку и эффекты" onClick={silence}>
          Стоп
        </Btn>
        {compact && (
          <Btn icon={SlidersHorizontal} title="Настроить микшер" onClick={() => open('sound')} />
        )}
      </div>
      {!compact && (
        <>
          <h4>Каналы</h4>
          {mix.channels.map((c, i) => (
            <div className="stack channel" key={c.id}>
              <div className="row">
                <Mute id={c.id} />
                <input
                  aria-label="Имя канала"
                  value={c.name}
                  onChange={(e) =>
                    change((b) => {
                      b.mix.channels[i].name = e.target.value
                    }, false)
                  }
                />
                <small>{Math.round(c.gain * 100)}%</small>
              </div>
              <input
                aria-label={c.name}
                type="range"
                min="0"
                max="1"
                step=".01"
                value={c.gain}
                onChange={(e) =>
                  change((b) => {
                    b.mix.channels[i].gain = +e.target.value
                  }, false)
                }
              />
              {c.id !== 'video' && <Meter id={c.id} />}
              {playing
                .map((id) => asset(world, id))
                .filter((a) => a && channel(mix, a) === c.id)
                .map((a) => (
                  <Btn icon={Square} key={a!.id} onClick={() => sound(a!.id)}>
                    {a!.name}
                  </Btn>
                ))}
            </div>
          ))}
          <Btn
            icon={Plus}
            onClick={() =>
              change((b) => {
                b.mix.channels.push({ id: uid(), name: 'Новый канал', gain: 0.5 })
              })
            }
          >
            Добавить канал
          </Btn>
          <Btn icon={Music2} onClick={openMusic}>
            Фонотека и плейлисты
          </Btn>
          <small>Булавка у трека закрепляет его на пульте. Alt + M выключает звук.</small>
        </>
      )}
    </div>
  )
}
export function clock(ms: number) {
  return [Math.floor(ms / 60000), Math.floor(ms / 1000) % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
}
export function useNow() {
  const [now, set] = useState(Date.now())
  useEffect(() => {
    const i = setInterval(() => set(Date.now()), 500)
    return () => clearInterval(i)
  }, [])
  return now
}
export function Clock({ small = false }: { small?: boolean }) {
  const { alarm, stopwatch, elapsed } = useDesk(),
    now = useNow(),
    [min, set] = useState(5)
  const timer = clock(Math.max(0, alarm - now + 999)),
    watch = clock(elapsed + (stopwatch ? now - stopwatch : 0))
  if (small)
    return (
      <Btn icon={Timer} onClick={() => open('clock')}>
        {alarm
          ? timer
          : stopwatch
            ? watch
            : new Date(now).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
      </Btn>
    )
  return (
    <div className="stack">
      <div className="row wrap">
        <b>Таймер {alarm ? timer : ''}</b>
        {[1, 3, 5, 10, 15].map((x) => (
          <Btn key={x} onClick={() => update({ alarm: Date.now() + x * 60000 })}>
            {x} мин
          </Btn>
        ))}
      </div>
      <div className="row">
        <Num value={min} min={1} max={1440} set={set} />
        <Btn icon={Play} onClick={() => update({ alarm: Date.now() + min * 60000 })}>
          Запустить
        </Btn>
        <Btn icon={Square} onClick={() => update({ alarm: 0 })}>
          Стоп
        </Btn>
      </div>
      <div className="row">
        <b className="grow">Секундомер · {watch}</b>
        <Btn title="Пуск / пауза" icon={stopwatch ? Pause : Play} onClick={startWatch} />
        <Btn title="Обнулить" icon={RotateCcw} onClick={() => update({ stopwatch: 0, elapsed: 0 })} />
      </div>
    </div>
  )
}
