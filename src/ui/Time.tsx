import { useState } from 'react'
import { Bookmark, Check, Clock3, Eye, Flag, Link2, Pause, Play, Plus, Square, X } from 'lucide-react'
import { type Session, nameOf, uid } from '../world/model'
import { type Operation, firstOpen } from '../world/history'
import { sessionOf } from '../world/queries'
import { fact, sessionChange } from '../world/commands'
import {
  accept,
  add,
  dropped,
  world,
  useDesk,
  run,
  select,
  snapshot,
  layout,
  current,
  show,
  tell,
  flush,
} from '../app/store'
import { Btn, Picker, NameForm, Dialog, Empty, NodeButton } from './elements'

export const statusText = {
  active: 'Идёт игра',
  paused: 'Пауза',
  cancelled: 'Отменена',
  ended: 'Завершена',
}
function change(status: Session['status'], title?: string) {
  if (run(sessionChange(status, title))) layout({ nature: status === 'active' ? 'play' : 'plan' })
}
export function Controls({ compact = false }: { compact?: boolean }) {
  useDesk()
  const s = sessionOf(world())
  const [ask, set] = useState<'start' | 'end'>()
  const close = () => set(undefined)
  return (
    <div className="row controls">
      {!s ? (
        <Btn title="Начать сессию" className="live" onClick={() => set('start')}>
          <Play />
          {compact ? 'Начать' : 'Начать сессию'}
        </Btn>
      ) : (
        <>
          <span className="live">
            № {s.number} · {statusText[s.status]}
          </span>
          {s.status === 'active' ? (
            <Btn title="Пауза" onClick={() => change('paused')}>
              <Pause />
            </Btn>
          ) : (
            <Btn title="Продолжить" onClick={() => change('active')}>
              <Play />
            </Btn>
          )}
          <Btn title="Закрыть сессию" onClick={() => set('end')}>
            <Square />
          </Btn>
        </>
      )}
      {ask === 'start' && (
        <Dialog title="Начать сессию" close={close}>
          <NameForm
            placeholder="Название встречи"
            initial={'Сессия ' + (world().sessions.length + 1)}
            action="Начать"
            submit={(value) => {
              change('active', value)
              close()
            }}
          />
        </Dialog>
      )}
      {ask === 'end' && s && (
        <Dialog title={'Сессия № ' + s.number} close={close}>
          <p>В обоих случаях изменения мира сохранятся. Следующая сессия получит новый номер.</p>
          <div className="row wrap">
            <Btn
              title="Завершить сессию"
              className="primary"
              onClick={() => {
                change('ended')
                close()
              }}
            >
              Завершить
            </Btn>
            <Btn
              title="Отменить сессию"
              onClick={() => {
                change('cancelled')
                close()
              }}
            >
              Отменить сессию
            </Btn>
          </div>
        </Dialog>
      )}
    </div>
  )
}
export function SessionPanel() {
  const {
      ui,
      project: { book },
    } = useDesk(),
    w = book.world,
    s = sessionOf(w)
  const [value, set] = useState('')
  const [pick, setPick] = useState(false)
  const n = w.nodes[ui.selected ?? '']
  function write(label: string) {
    const body = value.trim()
    if (!body) return
    if (label === 'Заметка') add('material', body.slice(0, 55), { body, role: label })
    else {
      const id = uid()
      if (!run(fact(id, label, body))) return
      select(id)
    }
    set('')
  }
  return (
    <div className="scroll pad">
      <Controls />
      <h2>{s?.title ?? 'Между встречами'}</h2>
      <div className="row">
        <strong className="grow">Сейчас</strong>
        <Btn title="Добавить в контекст" onClick={() => setPick(true)}>
          <Plus />
        </Btn>
      </div>
      <div className="row wrap">
        {ui.now.map((id) => (
          <div key={id} className="row">
            <NodeButton n={w.nodes[id]} />
            <Btn
              title="Убрать из контекста"
              onClick={() => layout({ now: ui.now.filter((x) => x !== id) })}
            >
              <X />
            </Btn>
          </div>
        ))}
      </div>
      {pick && (
        <Picker
          close={() => setPick(false)}
          filter={(v) => !ui.now.includes(v.id)}
          choose={(id) => layout({ now: [id, ...ui.now] })}
        />
      )}
      <section className="slice column">
        <textarea
          placeholder="Что произошло за столом?"
          rows={4}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
        <div className="row wrap">
          <Btn
            title="Создать материал из заметки"
            disabled={!value.trim()}
            onClick={() => write('Заметка')}
          >
            В материалы
          </Btn>
          {s && (
            <>
              <Btn title="Записать разговор" disabled={!value.trim()} onClick={() => write('Разговор')}>
                Разговор
              </Btn>
              <Btn title="Записать событие" disabled={!value.trim()} onClick={() => write('Событие')}>
                <Flag />
                Событие
              </Btn>
            </>
          )}
        </div>
        {s && n && (
          <div className="row wrap">
            <NodeButton n={n} />
            <Btn title="Отметить как произошедшее" onClick={() => run(fact(n.id, 'Произошло'))}>
              <Check />
              Произошло
            </Btn>
          </div>
        )}
      </section>
      {s && (
        <>
          <h3>Отметки встречи</h3>
          {book.ops
            .filter((o) => o.session === s.id && o.fact)
            .reverse()
            .map((o) => (
              <RecordRow key={o.id} o={o} />
            ))}
        </>
      )}
      <h3>Все сессии</h3>
      {w.sessions
        .slice()
        .reverse()
        .map((v) => (
          <p key={v.id}>
            № {v.number} · {v.title} · {statusText[v.status]}
          </p>
        ))}
    </div>
  )
}
function description(value: unknown, o: Operation): string {
  if (value == null) return '—'
  if (typeof value === 'string')
    return (
      o.targets.find((t) => t.id === value)?.name ??
      (Object.hasOwn(statusText, value) ? statusText[value as Session['status']] : value)
    )
  if (typeof value === 'boolean') return value ? 'Да' : 'Нет'
  if (Array.isArray(value)) return value.map((v) => description(v, o)).join(' ')
  if (typeof value === 'object') {
    if ('x' in value && 'y' in value) return '(' + value.x + ', ' + value.y + ')'
    if ('kind' in value && value.kind === 'located' && 'b' in value)
      return description(value.b, o) + ('point' in value ? ' ' + description(value.point, o) : '')
    if ('role' in value) return String(value.role)
    if ('target' in value) return description(value.target, o)
    if ('name' in value && 'value' in value) return String(value.name) + ' · ' + String(value.value)
    if ('point' in value) return description(value.point, o)
    if ('title' in value) return String(value.title)
    if ('edge' in value) return '⛓'
    if ('open' in value) return value.open ? 'Проход открыт' : 'Проход закрыт'
    if ('visible' in value) return value.visible ? 'На карте' : 'Снята'
    return 'Запись'
  }
  return String(value)
}
const fields: Record<string, string> = {
  hp: 'HP',
  maxHp: 'Максимум HP',
  title: 'Название',
  note: 'Текст',
  tags: 'Теги',
  roles: 'Роли',
  conditions: 'Состояния',
  archived: 'Архив',
  publicText: 'Общая сторона',
  privateText: 'Личное',
  public: 'Видимость',
  size: 'Размер',
  status: 'Статус',
}
function RecordRow({ o }: { o: Operation }) {
  return (
    <details className={'record ' + o.nature}>
      <summary>
        <small>
          № {o.seq}　{new Date(o.time).toLocaleTimeString('ru')} ·{' '}
          {o.nature === 'plan' ? 'Планирование' : 'Игра'}
        </small>
        <b>{o.targets[0]?.name}</b> {o.label}
      </summary>
      {o.after.map((p, i) => {
        const old = o.before.find((x) => JSON.stringify(x.path) === JSON.stringify(p.path))
        const key = String(p.path.at(-1))
        return (
          <p key={i}>
            {fields[key] ?? 'Изменение'} · {description(old?.value, o)} → {description(p.value, o)}
          </p>
        )
      })}
      {o.targets.map((t) => (
        <div className="row wrap" key={t.id}>
          {t.name}
          {world().nodes[t.id] && (
            <Btn title="Выбрать актуальный узел" onClick={() => select(t.id)}>
              <Link2 />
              Сейчас · {nameOf(world().nodes[t.id])}
            </Btn>
          )}
        </div>
      ))}
    </details>
  )
}
export function HistoryPanel() {
  const {
      project: { book },
      ui,
    } = useDesk(),
    w = book.world
  const [session, setSession] = useState(''),
    [node, setNode] = useState(''),
    [pick, setPick] = useState(false),
    [manual, setManual] = useState(false),
    [range, setRange] = useState('')
  const shot = book.shots.find((s) => s.id === range)
  const ops = book.ops.filter(
    (o) =>
      (!node || o.targets.some((t) => t.id === node)) &&
      (!session || o.session === session) &&
      (!shot || (o.seq >= shot.first && o.seq <= shot.last)),
  )
  return (
    <div className="stack pad">
      <div className="row wrap">
        <select
          aria-label="Фильтр сессии"
          className="grow"
          value={session}
          onChange={(e) => setSession(e.target.value)}
        >
          <option value="">Все сессии</option>
          {w.sessions.map((s) => (
            <option key={s.id} value={s.id}>
              № {s.number} · {s.title}
            </option>
          ))}
        </select>
        <Btn title="Фильтр по узлу" onClick={() => setPick(true)}>
          {node ? nameOf(w.nodes[node]) : 'Узел'}
        </Btn>
        {node ? (
          <Btn title="Сбросить узел" onClick={() => setNode('')}>
            <X />
          </Btn>
        ) : (
          ui.selected && (
            <Btn title="Только выделенный" onClick={() => setNode(ui.selected!)}>
              Выделение
            </Btn>
          )
        )}
      </div>
      <div className="row">
        <select
          aria-label="Слепки"
          className="grow"
          value={range}
          onChange={(e) => setRange(e.target.value)}
        >
          <option value="">Весь журнал · {book.ops.length}</option>
          {book.shots
            .slice()
            .reverse()
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.first}–{s.last} · {s.reason}
              </option>
            ))}
        </select>
        <Btn
          title="Создать слепок"
          disabled={firstOpen(book) > book.ops.length}
          onClick={() => setManual(true)}
        >
          <Bookmark />
          Слепок
        </Btn>
      </div>
      <div className="scroll">
        {ops.length === 0 ? (
          <Empty icon={Clock3} title="Нет записей" />
        ) : (
          ops.reverse().map((o) => <RecordRow o={o} key={o.id} />)
        )}
      </div>
      {pick && <Picker close={() => setPick(false)} choose={setNode} />}
      {manual && (
        <Dialog title="Зафиксировать серию" close={() => setManual(false)}>
          <NameForm
            placeholder="Причина фиксации"
            action="Сохранить"
            submit={(name) => {
              snapshot(name)
              setManual(false)
              tell('Слепок создан')
            }}
          />
        </Dialog>
      )}
    </div>
  )
}
export function Deck() {
  const { ui } = useDesk()
  const [index, set] = useState<number>()
  function slot(i: number, id: string | null) {
    const slots = current().ui.slots.slice()
    slots[i] = id
    layout({ slots })
  }
  return (
    <div className="scroll pad">
      {ui.slots.map((id, i) => {
        const n = id ? world().nodes[id] : undefined
        return (
          <div
            className="slot row"
            key={i}
            onDragOver={accept}
            onDrop={(e) => {
              const n = dropped(e)
              if (n) slot(i, n.id)
            }}
          >
            <small>{i + 1}</small>
            {n ? (
              <>
                <NodeButton n={n} />
                <span className="grow" />
                {((n.kind === 'material' && n.publicText.trim()) || n.kind === 'map') && (
                  <Btn
                    title="Показать"
                    onClick={() => {
                      flush()
                      show(n.id)
                    }}
                  >
                    <Eye />
                  </Btn>
                )}
                <Btn title="Освободить ячейку" onClick={() => slot(i, null)}>
                  <X />
                </Btn>
              </>
            ) : (
              <Btn className="grow" title="Назначить узел" onClick={() => set(i)}>
                <Plus />
                Назначить
              </Btn>
            )}
          </div>
        )
      })}
      {index !== undefined && <Picker close={() => set(undefined)} choose={(id) => slot(index, id)} />}
    </div>
  )
}
