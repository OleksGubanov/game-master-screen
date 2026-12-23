import { fieldGesture } from './parts'
import { useState, type PointerEvent, type DragEvent } from 'react'
import {
  BookOpen,
  Map,
  Users,
  NotebookPen,
  FolderOpen,
  Dices,
  Monitor,
  Volume2,
  ListTree,
  Contact,
  ChevronDown,
  Maximize2,
  Minimize2,
  Columns2,
  Rows2,
  PanelsTopLeft,
  SlidersHorizontal,
  Copy,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Timer,
  Zap,
  Trash2,
  Swords,
  LayoutDashboard,
  Radio,
} from 'lucide-react'
import {
  active,
  uid,
  leaves,
  split,
  pane,
  replace,
  remove,
  clamp,
  type Tree,
  type Layout,
  type Tool,
} from '../data/model'
import { layouts } from '../data/demo'
import { change, layout as activate, open, tree, update, useDesk } from '../engine/session'
import { Btn, Modal, Delete, Field, useSize } from './parts'
import { Story, Journal } from './story'
import { MapArea, Actions, Index } from './map'
import { Party } from './party'
import { Files, Card } from './library'
import { ScreenControl } from './display'
import { Music } from './music'
import { Music2 } from 'lucide-react'
import { Dice, Sound, Clock } from './tools'
const areas = {
  story: ['Сценарий', BookOpen, Story],
  map: ['Карта', Map, MapArea],
  party: ['Участники', Users, Party],
  journal: ['Журнал', NotebookPen, Journal],
  files: ['Библиотека', FolderOpen, Files],
  dice: ['Броски', Dices, Dice],
  output: ['Экран игроков', Monitor, ScreenControl],
  audio: ['Микшер', Volume2, Sound],
  music: ['Фонотека', Music2, Music],
  index: ['Дерево карты', ListTree, Index],
  card: ['Свойства', Contact, Card],
} as const
const tools = {
  display: ['Экран игроков', Monitor, ScreenControl],
  sound: ['Звуки сцены', Volume2, Sound],
  roll: ['Кубики', Dices, Dice],
  time: ['Время', Timer, Clock],
  actions: ['Зоны и группы', Zap, Actions],
} as const
const keys = <T extends object>(obj: T) => Object.keys(obj) as Array<keyof T>
const tabIcons: Record<string, typeof Map> = {
  play: BookOpen,
  field: Map,
  fight: Swords,
  prep: FolderOpen,
  tv: Radio,
  music: Music2,
}
export function Tabs() {
  const { desk } = useDesk()
  return (
    <nav>
      {desk.layouts.map((l) => (
        <Btn
          key={l.id}
          icon={tabIcons[l.id] || LayoutDashboard}
          aria-pressed={l.id === desk.active}
          onClick={() => activate(l.id)}
        >
          {l.name}
        </Btn>
      ))}
      <Btn title="Настроить раскладки" icon={PanelsTopLeft} onClick={() => open('layout')} />
    </nav>
  )
}
export function LayoutEditor() {
  const { layout, desk } = useDesk()
  function add(l: Layout) {
    const id = uid()
    change((b) => {
      b.desk.layouts.push({ ...l, id, name: l.name + ' · копия' })
      b.desk.active = id
    })
    update({ max: '', tab: '' })
  }
  return (
    <Modal title="Рабочие пространства">
      <div className="row wrap">
        {desk.layouts.map((l) => (
          <Btn
            key={l.id}
            aria-pressed={l.id === layout.id}
            onClick={() => {
              change((b) => {
                b.desk.active = l.id
              })
              update({ max: '', tab: '' })
            }}
          >
            {l.name}
          </Btn>
        ))}
      </div>
      <Field label="Имя раскладки">
        <input
          value={layout.name}
          onChange={(e) =>
            change((b) => {
              active(b).layout.name = e.target.value
            }, fieldGesture(e.currentTarget))
          }
        />
      </Field>
      <div className="row wrap">
        <Btn icon={Copy} onClick={() => add(layout)}>
          Скопировать
        </Btn>
        {desk.layouts.length > 1 && (
          <Delete
            run={() => {
              change((b) => {
                b.desk.layouts = b.desk.layouts.filter((x) => x.id !== layout.id)
                b.desk.active = b.desk.layouts[0].id
              })
              update({ max: '', tab: '' })
            }}
          />
        )}
      </div>
      <h4>Создать из шаблона</h4>
      <div className="row wrap">
        <Btn
          icon={BookOpen}
          onClick={() =>
            add({
              id: 'read',
              name: 'Чтение',
              tree: split(pane('story'), split(pane('party'), pane('journal'), 0.55, 'y'), 0.63),
              tools: ['sound', 'roll'],
              height: 114,
            })
          }
        >
          Без карты
        </Btn>
        {layouts().map((l) => (
          <Btn key={l.id} icon={tabIcons[l.id]} onClick={() => add(l)}>
            {l.name}
          </Btn>
        ))}
      </div>
      <small>
        Тяните разделитель для изменения размеров. Заголовок можно переместить на другое окно для обмена
        или на разделитель для вставки между соседями.
      </small>
      <Btn icon={SlidersHorizontal} onClick={() => open('tools')}>
        Состав пульта
      </Btn>
    </Modal>
  )
}
export function AreaEditor() {
  const { layout, area } = useDesk(),
    list = leaves(layout.tree),
    leaf = list.find((x) => x.id === area)!
  const [action, set] = useState('replace')
  if (!leaf) return null
  return (
    <Modal title="Область рабочего пространства">
      <div className="row wrap">
        {(
          [
            ['replace', 'Сменить тип', Copy],
            ['x', 'Справа', Columns2],
            ['y', 'Снизу', Rows2],
          ] as const
        ).map(([id, t, I]) => (
          <Btn key={id} aria-pressed={id === action} icon={I} onClick={() => set(id)}>
            {t}
          </Btn>
        ))}
      </div>
      <div className="selection">
        {keys(areas).map((k) => {
          const [label, I] = areas[k]
          return (
            <Btn
              key={k}
              icon={I}
              aria-pressed={action === 'replace' && k === leaf.type}
              onClick={() => {
                tree((t) =>
                  replace(t, area, (n) =>
                    action === 'replace'
                      ? { id: area, type: k }
                      : split(n, pane(k), 0.5, action === 'x' ? 'x' : 'y'),
                  ),
                )
                update({ max: '', modal: undefined, tab: '' })
              }}
            >
              {label}
            </Btn>
          )
        })}
      </div>
      {list.length > 1 && (
        <Btn
          icon={Trash2}
          onClick={() => {
            tree((t) => remove(t, area))
            update({ modal: undefined, max: '', tab: '' })
          }}
        >
          Закрыть область
        </Btn>
      )}
    </Modal>
  )
}
function start(e: DragEvent, name: string) {
  e.dataTransfer.setData('text/plain', name)
  e.dataTransfer.effectAllowed = 'move'
}
function over(e: DragEvent) {
  e.preventDefault()
  e.currentTarget.classList.add('over')
}
function leave(e: DragEvent) {
  e.currentTarget.classList.remove('over')
}
function grab(e: PointerEvent, fn: (x: number, y: number, gesture: symbol) => void) {
  e.preventDefault()
  const el = e.currentTarget as HTMLElement
  el.setPointerCapture(e.pointerId)
  const gesture = Symbol()
  el.onpointermove = (e) => fn(e.clientX, e.clientY, gesture)
  el.onlostpointercapture = () => {
    el.onpointermove = null
  }
}
function Node({ n }: { n: Tree }) {
  const { max } = useDesk()
  if ('type' in n) {
    const [label, I, Component] = areas[n.type]
    return (
      <section
        className="pane"
        data-area={n.type}
        onDragOver={over}
        onDragLeave={leave}
        onDrop={(e) => {
          leave(e)
          const id = e.dataTransfer.getData('text/plain')
          tree((t) => {
            const moving = leaves(t).find((x) => x.id === id)
            if (!moving) return t
            return replace(
              replace(t, id, () => ({ ...moving, type: n.type })),
              n.id,
              () => ({ ...n, type: moving.type }),
            )
          })
        }}
      >
        <header
          draggable
          onDragStart={(e) => start(e, n.id)}
          onDoubleClick={() => update({ max: max ? '' : n.id })}
        >
          <Btn
            icon={I}
            onClick={() => update({ area: n.id, modal: 'area' })}
            title="Сменить тип или разделить область"
          >
            {label}
            <ChevronDown size={13} />
          </Btn>
          <div className="grow" />
          <Btn
            icon={max ? Minimize2 : Maximize2}
            title={max ? 'Вернуть раскладку' : 'Развернуть область'}
            onClick={() => update({ max: max ? '' : n.id })}
          />
        </header>
        <div className="body">
          <Component />
        </div>
      </section>
    )
  }
  const horizontal = n.axis === 'x',
    dim = horizontal ? 'width' : 'height'
  return (
    <div className={'split ' + n.axis}>
      <div style={{ [dim]: 'calc(' + n.ratio * 100 + '% - 3px)' }}>
        <Node n={n.a} />
      </div>
      <div
        role="separator"
        aria-label="Граница окон"
        className="divider"
        onDragOver={over}
        onDragLeave={leave}
        onDrop={(e) => {
          leave(e)
          const id = e.dataTransfer.getData('text/plain')
          tree((t) => {
            const moving = leaves(t).find((x) => x.id === id)
            if (!moving || n.a.id === id || n.b.id === id) return t
            return replace(remove(t, id), n.id, (old) =>
              'axis' in old ? split(old.a, split(moving, old.b, 0.5, n.axis), 1 / 3, n.axis) : old,
            )
          })
        }}
        onPointerDown={(e) => {
          const box = e.currentTarget.parentElement!.getBoundingClientRect()
          grab(e, (x, y, gesture) =>
            change((b) => {
              const l = active(b).layout
              l.tree = replace(l.tree, n.id, (o) => ({
                ...o,
                ratio: clamp(
                  horizontal ? (x - box.left) / box.width : (y - box.top) / box.height,
                  0.13,
                  0.87,
                ),
              }))
            }, gesture),
          )
        }}
      />
      <div className="grow">
        <Node n={n.b} />
      </div>
    </div>
  )
}
export function Workspace() {
  const { layout, max, tab } = useDesk(),
    { w, ref } = useSize(),
    list = leaves(layout.tree)
  const solo = list.find((x) => x.id === max)
  const compact = w > 1 && w < Math.min(1000, Math.max(600, list.length * 218))
  return (
    <main ref={ref}>
      {compact && !solo && (
        <nav>
          {list.map((l) => (
            <Btn
              key={l.id}
              icon={areas[l.type][1]}
              aria-pressed={(tab || list[0].id) === l.id}
              onClick={() => update({ tab: l.id })}
            >
              {areas[l.type][0]}
            </Btn>
          ))}
        </nav>
      )}
      <div className="work">
        <Node n={solo || (compact ? list.find((x) => x.id === tab) || list[0] : layout.tree)} />
      </div>
    </main>
  )
}
export function ToolEditor() {
  const { layout } = useDesk()
  return (
    <Modal title="Пульт этой раскладки">
      <Btn
        icon={Columns2}
        onClick={() =>
          change((b) => {
            const l = active(b).layout
            l.widths = {}
            l.height = 114
          })
        }
      >
        Восстановить размеры
      </Btn>
      {keys(tools).map((k) => {
        const [name, I] = tools[k],
          at = layout.tools.indexOf(k)
        return (
          <div className="row" key={k}>
            <Btn
              className="start grow"
              icon={I}
              aria-pressed={at >= 0}
              onClick={() =>
                change((b) => {
                  const list = active(b).layout.tools
                  if (at < 0) list.push(k)
                  else list.splice(at, 1)
                })
              }
            >
              {name}
              {at >= 0 ? <Eye size={16} /> : <EyeOff size={16} />}
            </Btn>
            {at >= 0 &&
              [-1, 1].map((d) => (
                <Btn
                  key={d}
                  title={d === 1 ? 'Позже' : 'Раньше'}
                  icon={d === 1 ? ArrowDown : ArrowUp}
                  disabled={!layout.tools[at + d]}
                  onClick={() =>
                    change((b) => {
                      const list = active(b).layout.tools
                      list.splice(at, 1)
                      list.splice(at + d, 0, k)
                    })
                  }
                />
              ))}
          </div>
        )
      })}
      <small>Порядок слева направо. Высота меняется перетаскиванием верхней границы пульта.</small>
    </Modal>
  )
}
export function Shelf() {
  const { layout } = useDesk()
  return (
    <footer style={{ height: layout.tools.length ? layout.height : 0 }}>
      {layout.tools.length > 0 && (
        <div
          role="separator"
          aria-label="Высота пульта"
          className="resize"
          onPointerDown={(e) =>
            grab(e, (_, y, gesture) =>
              change((b) => {
                active(b).layout.height = clamp(innerHeight - y, 92, innerHeight * 0.45)
              }, gesture),
            )
          }
        />
      )}
      <div className="shelf">
        {layout.tools.map((k, i) => {
          const [name, I, C] = tools[k]
          return (
            <div
              key={k}
              className={'cell ' + k}
              style={{ flexGrow: layout.widths?.[k] ?? (k === 'display' ? 1.15 : 1) }}
            >
              {i > 0 && (
                <div
                  className="sash"
                  role="separator"
                  aria-label="Ширина пульта"
                  onPointerDown={(e) => {
                    const current = e.currentTarget.parentElement!,
                      prev = current.previousElementSibling!,
                      x0 = e.clientX
                    const a = prev.getBoundingClientRect().width,
                      b = current.getBoundingClientRect().width,
                      other = layout.tools[i - 1]
                    const weight =
                      parseFloat(getComputedStyle(current).flexGrow) +
                      parseFloat(getComputedStyle(prev).flexGrow)
                    grab(e, (x, _, gesture) =>
                      change((book) => {
                        const l = active(book).layout
                        const w = clamp((a + x - x0) / (a + b), 0.15, 0.85) * weight
                        l.widths = { ...l.widths, [other]: w, [k]: weight - w }
                      }, gesture),
                    )
                  }}
                />
              )}
              <section
                className={'tool ' + k}
                onDragOver={over}
                onDragLeave={leave}
                onDrop={(e) => {
                  leave(e)
                  const id = e.dataTransfer.getData('text/plain') as Tool
                  change((b) => {
                    const list = active(b).layout.tools,
                      from = list.indexOf(id),
                      to = list.indexOf(k)
                    if (from >= 0) {
                      list.splice(from, 1)
                      list.splice(to, 0, id)
                    }
                  })
                }}
              >
                <Btn
                  className="toolhead"
                  icon={I}
                  draggable
                  onDragStart={(e) => start(e, k)}
                  onClick={() =>
                    open(
                      k === 'display'
                        ? 'stage'
                        : k === 'roll'
                          ? 'roll'
                          : k === 'time'
                            ? 'clock'
                            : k === 'sound'
                              ? 'sound'
                              : 'tools',
                    )
                  }
                >
                  {name}
                  <ChevronDown size={13} />
                </Btn>
                <C compact />
              </section>
            </div>
          )
        })}
      </div>
    </footer>
  )
}
