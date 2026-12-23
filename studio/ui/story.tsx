import { fieldGesture } from './parts'
import { sendFrame } from '../engine/commands'
import { useEffect, useRef, useState } from 'react'
import {
  Bookmark,
  MapPin,
  Plus,
  ChevronLeft,
  ChevronRight,
  Send,
  PenLine,
  BookOpen,
  Quote,
  EyeOff,
  Dices,
  ArrowDown,
  ArrowUp,
  Flag,
  Check,
} from 'lucide-react'
import { active, allowed, clamp, makeScene, uid, type Block } from '../data/model'
import {
  change,
  followPoint,
  journal,
  mark,
  open,
  roll,
  scene,
  update,
  useDesk,
} from '../engine/session'
import { Btn, Delete, Field, Modal, Num, PicSelect } from './parts'
const labels = { read: 'Прочитать вслух', text: 'Событие', check: 'Проверка', secret: 'Только мастеру' }
export function Story() {
  const { b, s, world, r, desk, edit } = useDesk(),
    num = world.scenes.indexOf(s),
    img = allowed(world, s.art)

  const box = useRef<HTMLDivElement>(null)
  const resume = () => {
    requestAnimationFrame(() => box.current?.querySelector('.here')?.scrollIntoView({ block: 'center' }))
  }
  useEffect(() => {
    if (box.current) box.current.scrollTop = 0
    if (s.blocks.findIndex((x) => x.id === r.marks[s.id]) > 1) resume()
  }, [s.id, r.id])
  return (
    <div className="column">
      <div className="scroll" ref={box}>
        <div className="cover">
          {img && <img src={img.src} />}
          <div className="row">
            <Btn className="overline" onClick={() => open('scenes')}>
              Сцена {String(num + 1).padStart(2, '0')} / {String(world.scenes.length).padStart(2, '0')}
            </Btn>
            <span className="grow" />
            <Btn
              title="Предыдущая сцена"
              disabled={!num}
              icon={ChevronLeft}
              onClick={() => scene(world.scenes[num - 1].id)}
            />
            <Btn
              title="Следующая сцена"
              disabled={!world.scenes[num + 1]}
              icon={ChevronRight}
              onClick={() => scene(world.scenes[num + 1].id)}
            />
          </div>
          <h1>{s.name}</h1>
        </div>
        <div className="story" style={{ fontSize: desk.reader }}>
          {edit && (
            <div className="row wrap">
              <Btn icon={PenLine} onClick={() => open('scenes')}>
                Сцена
              </Btn>
              <Btn icon={Plus} onClick={() => open('block')}>
                Абзац
              </Btn>
            </div>
          )}
          {s.blocks.map((x) => (
            <article key={x.id} className={x.kind + (r.marks[s.id] === x.id ? ' here' : '')}>
              <Btn
                className="pin"
                icon={r.marks[s.id] === x.id ? Bookmark : Flag}
                title="Отметить место чтения"
                onClick={() => mark(x.id)}
              />
              {edit && (
                <Btn
                  className="floatRight"
                  icon={PenLine}
                  title="Редактировать абзац"
                  onClick={() => open('block', x.id)}
                />
              )}
              {(x.kind !== 'text' || x.title) && (
                <h4>
                  {x.kind === 'read' ? (
                    <Quote size={16} />
                  ) : x.kind === 'secret' ? (
                    <EyeOff size={16} />
                  ) : x.kind === 'check' ? (
                    <Dices size={18} />
                  ) : null}
                  {x.title || labels[x.kind]}
                  {x.kind === 'check' && <em>СЛ {x.dc || 10}</em>}
                </h4>
              )}
              <p>{x.text}</p>
              {x.collection && (
                <Btn icon={BookOpen} onClick={() => open('collection', x.collection)}>
                  Карточки · {x.collection.split(' / ').at(-1)}
                </Btn>
              )}
              {(x.point || x.kind === 'check') && (
                <div className="row wrap">
                  {x.kind === 'check' && (
                    <Btn
                      icon={Dices}
                      onClick={() => {
                        roll(20, {
                          count: 1,
                          modifier: 0,
                          mode: 'обычно',
                          name: x.title + ' · СЛ ' + (x.dc || 10),
                        })
                        open('roll')
                      }}
                    >
                      Бросить d20
                    </Btn>
                  )}
                  {x.point && (
                    <Btn icon={MapPin} onClick={() => followPoint(x.point!)}>
                      К улике
                    </Btn>
                  )}
                </div>
              )}
            </article>
          ))}
          {!s.blocks.length && (
            <Btn
              icon={Plus}
              onClick={() => {
                update({ edit: true })
                open('block')
              }}
            >
              Написать начало сцены
            </Btn>
          )}
        </div>
      </div>
      <div className="row foot">
        <Btn icon={Bookmark} disabled={!r.marks[s.id]} onClick={resume}>
          К закладке
        </Btn>
        <div className="grow" />
        {img && (
          <Btn title="Показать обложку игрокам" onClick={() => sendFrame(b, { asset: img.id })}>
            Показать обложку
          </Btn>
        )}
        <Btn
          title="Уменьшить шрифт"
          onClick={() =>
            change((b) => {
              b.desk.reader = clamp(desk.reader - 1, 13, 30)
            })
          }
        >
          А−
        </Btn>
        <Btn
          title="Увеличить шрифт"
          onClick={() =>
            change((b) => {
              b.desk.reader = clamp(desk.reader + 1, 13, 30)
            })
          }
        >
          А+
        </Btn>
      </div>
    </div>
  )
}
export function Scenes() {
  const { s, world, edit } = useDesk()
  return (
    <Modal title="Сцены">
      {world.scenes.map((x, i) => (
        <Btn key={x.id} aria-pressed={x === s} icon={BookOpen} onClick={() => scene(x.id)}>
          {i + 1}. {x.name}
        </Btn>
      ))}
      {edit ? (
        <>
          <Field label="Текущая сцена">
            <input
              value={s.name}
              onChange={(e) =>
                change((b) => {
                  active(b).s.name = e.target.value
                }, fieldGesture(e.currentTarget))
              }
            />
          </Field>
          <Field label="Обложка">
            <PicSelect
              value={s.art}
              set={(v) =>
                change((b) => {
                  active(b).s.art = v
                })
              }
            />
          </Field>
          <Btn
            icon={Plus}
            onClick={() => {
              const x = makeScene('Новая сцена')
              change((b) => {
                b.world.scenes.push(x)
                active(b).r.scene = x.id
                active(b).r.turn = ''
                active(b).r.round = 0
              })
              update({ focus: '' })
            }}
          >
            Добавить сцену
          </Btn>
        </>
      ) : (
        <small>Меняется место действия партии. Эфир остаётся прежним.</small>
      )}
    </Modal>
  )
}
export function BlockEditor() {
  const { s, detail } = useDesk(),
    i = s.blocks.findIndex((x) => x.id === detail)
  const [x, set] = useState<Block>(s.blocks[i] || { id: uid(), kind: 'text', text: '', title: '' })
  function save(offset = 0) {
    change((b) => {
      const list = active(b).s.blocks
      if (i >= 0) list.splice(i, 1)
      list.splice(i === -1 ? list.length : i + offset, 0, x)
    })
    open()
  }
  return (
    <Modal title="Абзац сценария">
      <div className="row wrap">
        {Object.entries(labels).map(([k, v]) => (
          <Btn
            key={k}
            aria-pressed={k === x.kind}
            onClick={() => set({ ...x, kind: k as Block['kind'] })}
          >
            {v}
          </Btn>
        ))}
      </div>
      <input
        placeholder="Заголовок"
        value={x.title}
        onChange={(e) => set({ ...x, title: e.target.value })}
      />
      <textarea
        autoFocus
        rows={6}
        placeholder="Текст"
        value={x.text}
        onChange={(e) => set({ ...x, text: e.target.value })}
      />
      {x.kind === 'check' && (
        <Field label="Сложность">
          <Num value={x.dc || 10} set={(dc) => set({ ...x, dc })} />
        </Field>
      )}
      <Field label="Связанная точка">
        <select
          value={x.point || ''}
          onChange={(e) => set({ ...x, point: e.target.value || undefined })}
        >
          <option value="">Без точки</option>
          {s.views.map((v) => (
            <optgroup key={v.id} label={v.name}>
              {v.points.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Field>
      <div className="row wrap">
        {i >= 0 && (
          <>
            <Delete
              run={() => {
                change((b) => {
                  active(b).s.blocks.splice(i, 1)
                })
                open()
              }}
            />
            <Btn title="Сохранить и поднять" icon={ArrowUp} disabled={!i} onClick={() => save(-1)} />
            <Btn
              title="Сохранить и опустить"
              icon={ArrowDown}
              disabled={i === s.blocks.length - 1}
              onClick={() => save(1)}
            />
          </>
        )}
        <div className="grow" />
        <Btn className="accent" icon={Check} onClick={() => save()}>
          Сохранить
        </Btn>
      </div>
    </Modal>
  )
}
export function Journal() {
  const { r, s } = useDesk(),
    text = r.draft || '',
    set = (t: string) =>
      change((b) => {
        active(b).r.draft = t
      }, false),
    [only, filter] = useState(false)
  function send() {
    if (text.trim()) {
      journal(text)
      set('')
    }
  }
  const notes = r.notes.filter((x) => !only || x.scene === s.name)
  return (
    <div className="column pad">
      <div className="composer">
        <textarea
          aria-label="Заметка"
          placeholder="Записать событие…"
          value={text}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
        />
        <Btn
          icon={Send}
          className="accent"
          title="Записать в журнал · Enter"
          disabled={!text.trim()}
          onClick={send}
        />
      </div>
      <div className="row">
        <small>{r.notes.length} записей</small>
        <div className="grow" />
        <Btn aria-pressed={only} onClick={() => filter(!only)}>
          Эта сцена
        </Btn>
      </div>
      <div className="scroll">
        {notes.map((x) => (
          <div className="note" key={x.id}>
            <small>
              {x.time} · {x.scene}
            </small>
            <p>{x.text}</p>
          </div>
        ))}
        {!notes.length && <small>Только мастеру · Enter для записи</small>}
      </div>
    </div>
  )
}
