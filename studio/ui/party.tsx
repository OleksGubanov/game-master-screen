import { execute, locationOf, sendFrame } from '../engine/commands'
import { nextTurn, combat, membership } from '../engine/game'
import { useState } from 'react'
import {
  Plus,
  Minus,
  Heart,
  ArrowRight,
  Swords,
  Dices,
  MonitorUp,
  UserPlus,
  Check,
  MapPin,
} from 'lucide-react'
import { active, uid, type Actor } from '../data/model'
import { change, open, roll, say, update, useDesk } from '../engine/session'
import { Btn, Avatar, Field, Modal, PicSelect, Num } from './parts'
export function HP({ a }: { a: Actor }) {
  const { r, b } = useDesk(),
    hp = r.hp[a.id] ?? a.hp
  function adjust(by: number) {
    void execute({ id: 'actor.adjustHP', ...locationOf(b), actor: a.id, delta: by })
  }
  return (
    <div className="row hp">
      <Btn title={'−1 хит · ' + a.name} icon={Minus} onClick={() => adjust(-1)} />
      <span>
        <Heart size={13} />
        {hp}
        <small>/{a.hp}</small>
      </span>
      <Btn title={'+1 хит · ' + a.name} icon={Plus} onClick={() => adjust(1)} />
    </div>
  )
}
export function Party() {
  const { r, party, focus } = useDesk(),
    fighting = r.turn && party.some((x) => x.id === r.turn)
  return (
    <div className="column">
      {fighting && (
        <div className="row foot">
          <b className="gold grow">Раунд {r.round}</b>
          <Btn icon={ArrowRight} className="accent" onClick={() => change(nextTurn)}>
            Следующий ход
          </Btn>
        </div>
      )}
      <div className="scroll people">
        {party.map((a) => (
          <div
            className={'personRow ' + (a.id === r.turn ? 'turn' : a.id === focus ? 'chosen' : '')}
            key={a.id}
          >
            {fighting && (
              <Num
                min={-20}
                max={60}
                value={r.initiative[a.id] || 0}
                set={(v) =>
                  change((b) => {
                    active(b).r.initiative[a.id] = v
                  })
                }
              />
            )}
            <button
              className="row grow start"
              onClick={() => {
                update({ focus: a.id })
                open('actor', a.id)
              }}
            >
              <Avatar a={a} />
              <span className="stack">
                <b>{a.name}</b>
                <small>
                  {a.role} · КД {a.ac}
                </small>
              </span>
            </button>
            <HP a={a} />
          </div>
        ))}
        {!party.length && <small className="pad">Добавьте персонажей в сцену</small>}
      </div>
      <div className="row foot wrap">
        <Btn icon={UserPlus} onClick={() => open('roster')}>
          Состав
        </Btn>
        <div className="grow" />
        <Btn icon={Swords} onClick={() => change(combat)} disabled={!party.length}>
          {fighting ? 'Завершить бой' : 'Начать бой'}
        </Btn>
      </div>
    </div>
  )
}
export function Roster() {
  const { b, s, world, r, edit } = useDesk(),
    ids = edit ? s.actors : (r.cast?.[s.id] ?? s.actors)
  return (
    <Modal title="Участники сцены">
      <small>{edit ? 'Исходный состав для новых партий' : 'Состав только для этой партии'}</small>
      {world.actors.map((a) => (
        <button
          key={a.id}
          className="row start"
          aria-pressed={ids.includes(a.id)}
          onClick={() => execute({ id: 'scene.setMember', ...locationOf(b), actor: a.id,
            author: edit, include: !ids.includes(a.id) })}
        >
          <Avatar a={a} />
          <b>{a.name}</b>
          {ids.includes(a.id) && <Check size={18} />}
        </button>
      ))}
      <Btn
        icon={Plus}
        onClick={() => {
          update({ edit: true })
          open('actor', 'new')
        }}
      >
        Новый персонаж
      </Btn>
    </Modal>
  )
}
export function ActorCard({ id }: { id: string }) {
  const { b, world, r, edit, s, v } = useDesk(),
    a = world.actors.find((a) => a.id === id)
  const [obj, set] = useState<Actor>(
    a || { id: uid(), name: '', role: 'Герой', photo: '', hp: 10, ac: 10, bonus: 0, bio: '' },
  )
  const items = world.scenes.flatMap((s) =>
    s.views.flatMap((v) => v.points.filter((p) => r.items[p.id] === id)),
  )
  function save() {
    change((b) => {
      if (a) {
        const index = b.world.actors.findIndex(x => x.id === id)
        if (index < 0) return
        b.world.actors[index] = obj
        for (const run of b.runs) if (run.hp[id] > obj.hp) run.hp[id] = obj.hp
      }
      else {
        b.world.actors.push(obj)
        membership(b, obj.id, true)
      }
    })
    update({ focus: obj.id, modal: undefined })
    say('Карточка сохранена')
  }
  return (
    <div className="stack">
      {a && (
        <>
          <div className="row wrap">
            <Avatar a={a} />
            <div className="grow">
              <h2>{a.name}</h2>
              <small>
                {a.role} · КД {a.ac}
              </small>
            </div>
            <HP a={a} />
          </div>
          {r.conditions?.[a.id] && <b>Состояние · {r.conditions[a.id]}</b>}
          <p>{a.bio}</p>
          {!!items.length && <div>Предметы · {items.map((x) => x.name).join(', ')}</div>}
          <div className="row wrap">
            <Btn
              icon={Dices}
              onClick={() => {
                roll(20, { name: a.name, count: 1, modifier: a.bonus })
                open('roll')
              }}
            >
              Проверка {a.bonus >= 0 ? '+' : ''}
              {a.bonus}
            </Btn>
            {a.photo && (
              <Btn icon={MonitorUp} onClick={() => sendFrame(b, { asset: a.photo })}>
                Показать портрет
              </Btn>
            )}
            {edit && s.actors.includes(id) && !v.points.some((p) => p.actor === id) && (
              <Btn
                icon={MapPin}
                onClick={() =>
                  change((b) => {
                    active(b).v.points.push({
                      id: uid(),
                      name: a.name,
                      actor: id,
                      x: 0.5,
                      y: 0.5,
                      tags: [],
                      visible: false,
                      note: '',
                    })
                  })
                }
              >
                Добавить фигуру
              </Btn>
            )}
          </div>
        </>
      )}
      {edit && (
        <>
          <Field label="Имя">
            <input
              autoFocus={!a}
              value={obj.name}
              onChange={(e) => set({ ...obj, name: e.target.value })}
            />
          </Field>
          <Field label="Роль">
            <input value={obj.role} onChange={(e) => set({ ...obj, role: e.target.value })} />
          </Field>
          <Field label="Портрет">
            <PicSelect value={obj.photo} set={(photo) => set({ ...obj, photo })} />
          </Field>
          <div className="row">
            <Field label="Хиты">
              <Num min={1} value={obj.hp} set={(hp) => set({ ...obj, hp })} />
            </Field>
            <Field label="КД">
              <Num min={0} value={obj.ac} set={(ac) => set({ ...obj, ac })} />
            </Field>
            <Field label="Бонус">
              <Num value={obj.bonus} set={(bonus) => set({ ...obj, bonus })} />
            </Field>
          </div>
          <textarea
            rows={4}
            placeholder="Биография, тайны, цели"
            value={obj.bio}
            onChange={(e) => set({ ...obj, bio: e.target.value })}
          />
          <Btn className="accent" disabled={!obj.name.trim()} onClick={save}>
            Сохранить
          </Btn>
        </>
      )}
    </div>
  )
}
