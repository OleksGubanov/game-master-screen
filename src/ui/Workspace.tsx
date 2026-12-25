import { useEffect, useRef, useState, type PointerEvent as Pointer } from 'react'
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Compass,
  Download,
  FolderOpen,
  Layers,
  Minus,
  PanelBottom,
  PenLine,
  Plus,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react'
import { type AreaId, type Editor, editors, initialLayout } from '../app/layout'
import {
  area,
  current,
  layout,
  save,
  hide,
  useDesk,
  world,
  focusNow,
  newWorld,
  openWorld,
  importFile,
  download,
  flush,
} from '../app/store'
import { Brand, Atlas } from './brand'
import { Library, Btn, Dialog, NameForm, NodeButton, Picker, fileInput, editorIcons } from './elements'
import { Properties } from './Sheet'
import { Canvas } from './Canvas'
import { Tree, Web } from './Graph'
import { MapArea } from './Map'
import { SessionPanel, HistoryPanel, Deck, Controls } from './Time'
import { Output } from './Output'

function Worlds({ close }: { close?: () => void }) {
  const { worlds, project, busy } = useDesk()
  function after(ok: boolean) {
    if (ok) close?.()
  }
  return (
    <div className="column worlds">
      <NameForm
        placeholder="Название мира"
        action="Создать мир"
        submit={(title) => void newWorld(title).then(after)}
      />
      <div className="row wrap">
        <Btn
          title="Открыть ZIP как копию"
          disabled={busy}
          onClick={() => fileInput('.zip', (file) => void importFile(file).then(after))}
        >
          <Upload />
          Открыть ZIP как копию
        </Btn>
        {project.key && (
          <Btn title="Экспорт в ZIP" disabled={busy} onClick={() => void download()}>
            <Download />
            Экспорт в ZIP
          </Btn>
        )}
      </div>
      {!!worlds.length && (
        <>
          <h3>Миры на этом устройстве</h3>
          <div className="scroll">
            {worlds.map((p) => (
              <Btn
                key={p.key}
                className="row world-link"
                title={p.title}
                disabled={busy || project.key === p.key}
                onClick={() => void openWorld(p.key).then(after)}
              >
                <FolderOpen />
                <span className="grow cut">{p.title}</span>
                <small>
                  {new Date(p.updated).toLocaleString('ru')} · {p.key.slice(0, 5)}
                </small>
                {p.key === project.key && <Check />}
              </Btn>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
function Welcome() {
  return (
    <main className="welcome">
      <Atlas />
      <div className="intro">
        <div className="wordmark">
          <Brand /> GMS <span>Next</span>
        </div>
        <div className="welcome-body">
          <div className="eyebrow">Мастерская миров</div>
          <h1>Новый мир</h1>
          <p>Дайте миру имя. Начать можно с заметки, персонажа или места на карте.</p>
          <Worlds />
        </div>
        <small>GMS Next　·　{__EXPERIMENT__}　 /　 Локальный профиль</small>
      </div>
    </main>
  )
}
const panels = {
  canvas: Canvas,
  map: MapArea,
  library: Library,
  properties: Properties,
  tree: Tree,
  web: Web,
  session: SessionPanel,
  history: HistoryPanel,
  deck: Deck,
}

const letters = { a: 'А', b: 'Б', c: 'В', d: 'Г' }
function Pane({ id }: { id: AreaId }) {
  const { ui } = useDesk(),
    a = ui.areas[id]
  const Icon = editorIcons[a.editor],
    Panel = panels[a.editor]
  const vertical = id === 'c' || id === 'd'
  const collapsible = vertical && ui.split
  const name = editors[a.editor]
  const collapsed = a.collapsed
  return (
    <section
      className={'pane ' + (collapsed ? 'collapsed ' : '') + (collapsible ? 'horizontal' : '')}
      aria-label={name + ' · ' + letters[id]}
      data-area={id}
    >
      <div className="pane-title row">
        {collapsed ? (
          <Btn
            title={'Восстановить ' + name}
            className="restore"
            onClick={() => area(id, { collapsed: false })}
          >
            <Icon />
            {name}
          </Btn>
        ) : (
          <>
            <label className="editor-select row">
              <Icon />
              <span className="cut">{name}</span>
              <ChevronDown size={13} />
              <select
                aria-label={'Редактор ' + letters[id]}
                value={a.editor}
                onChange={(e) => area(id, { editor: e.target.value as Editor })}
              >
                {(Object.keys(editors) as Editor[]).map((k) => (
                  <option key={k} value={k}>
                    {editors[k]}
                  </option>
                ))}
              </select>
            </label>
            <span className="grow" />
            {a.editor === 'map' && (
              <>
                <Btn
                  title="Инструменты · T"
                  className={a.tools === false ? '' : 'on'}
                  onClick={() => area(id, { tools: a.tools === false })}
                >
                  T
                </Btn>
                <Btn
                  title="Параметры · N"
                  className={a.params === false ? '' : 'on'}
                  onClick={() => area(id, { params: a.params === false })}
                >
                  N
                </Btn>
              </>
            )}
            {id === 'c' && (
              <Btn
                title={ui.split ? 'Объединить правую колонку' : 'Разделить правую колонку'}
                onClick={() => layout({ split: !ui.split })}
              >
                <PanelBottom />
              </Btn>
            )}
            <Btn title={'Свернуть ' + name} onClick={() => area(id, { collapsed: true })}>
              {collapsible ? <ChevronUp /> : <ChevronLeft />}
            </Btn>
          </>
        )}
      </div>
      <div hidden={collapsed} className="pane-content">
        <Panel id={id} />
      </div>
    </section>
  )
}
function separator(e: Pointer<HTMLDivElement>, idx: number) {
  const el = e.currentTarget,
    parent = el.parentElement!
  const before = el.previousElementSibling as HTMLElement,
    after = el.nextElementSibling as HTMLElement
  const vertical = idx === 2
  const extent = (item: HTMLElement) => (vertical ? item.offsetHeight : item.offsetWidth)
  const size = extent(before),
    combined = size + extent(after),
    origin = vertical ? e.clientY : e.clientX
  const min = Math.min(combined * 0.4, vertical ? 108 : 235)
  const ui = current().ui
  if (size < 60 || extent(after) < 60) return
  el.setPointerCapture(e.pointerId)
  function motion(e: PointerEvent) {
    const amount = Math.min(
      combined - min,
      Math.max(min, size + (vertical ? e.clientY : e.clientX) - origin),
    )
    if (vertical) layout({ height: amount / combined })
    else {
      const widths = ui.widths.slice() as typeof ui.widths
      const total = widths[idx] + widths[idx + 1]
      widths[idx] = (total * amount) / combined
      widths[idx + 1] = total - widths[idx]
      layout({ widths })
    }
  }
  el.onpointermove = motion
  el.onlostpointercapture = () => {
    el.onpointermove = null
    el.onlostpointercapture = null
    parent.classList.remove('resizing')
  }
  parent.classList.add('resizing')
}
function Desk() {
  const { ui } = useDesk()
  const { areas, widths, split, height } = ui
  const columns = widths
    .map((size, i) =>
      [areas.a.collapsed, areas.b.collapsed, !split && areas.c.collapsed][i]
        ? '34px'
        : 'minmax(0,' + size + 'fr)',
    )
    .join(' 5px ')
  const rows = split
    ? (areas.c.collapsed ? '34px' : 'minmax(0,' + height + 'fr)') +
      ' 5px ' +
      (areas.d.collapsed ? '34px' : 'minmax(0,' + (1 - height) + 'fr)')
    : 'minmax(0,1fr)'
  return (
    <main className="desk" style={{ gridTemplateColumns: columns }}>
      <Pane id="a" />
      <div className="sep" onPointerDown={(e) => separator(e, 0)} />
      <Pane id="b" />
      <div className="sep" onPointerDown={(e) => separator(e, 1)} />
      <div className="sidebar" style={{ gridTemplateRows: rows }}>
        <Pane id="c" />
        {split && (
          <>
            <div className="sep bottom" onPointerDown={(e) => separator(e, 2)} />
            <Pane id="d" />
          </>
        )}
      </div>
    </main>
  )
}
function Context({ close }: { close: () => void }) {
  const { ui } = useDesk(),
    [pick, set] = useState(false)
  return (
    <Dialog title="Сейчас" close={close}>
      <p>Здесь можно собрать участников, места и приключения. В поиске они и их соседи появятся первыми.</p>
      {ui.now.map((id) => (
        <div className="row" key={id}>
          <NodeButton n={world().nodes[id]} />
          <Btn title="Убрать" onClick={() => focusNow(id)}>
            <X />
          </Btn>
        </div>
      ))}
      <Btn title="Добавить в «Сейчас»" onClick={() => set(true)}>
        <Plus />
        Добавить
      </Btn>
      {pick && <Picker filter={(n) => !ui.now.includes(n.id)} choose={focusNow} close={() => set(false)} />}
    </Dialog>
  )
}
function Top() {
  const { ui, project } = useDesk()
  const [dialog, set] = useState<'world' | 'now'>()
  const close = () => set(undefined)
  return (
    <header className="top row">
      <div className="wordmark">
        <Brand />
        <span>GMS Next</span>
      </div>
      <Btn className="world-select" title="Управление мирами" onClick={() => set('world')}>
        <span className="cut">{project.book.world.title}</span>
        <ChevronDown />
      </Btn>
      <Btn title="Сейчас" onClick={() => set('now')}>
        <Compass />
        <span>Сейчас</span>
        {ui.now.length || ''}
      </Btn>
      <div className="grow" />
      <Btn
        title="Сменить характер действия"
        className={'mode ' + ui.nature}
        onClick={() => {
          flush()
          layout({ nature: ui.nature === 'plan' ? 'play' : 'plan' })
        }}
      >
        <PenLine />
        {ui.nature === 'plan' ? 'Планирование' : 'Игра'}
      </Btn>
      <Controls compact />
      <div className="grow" />
      <Output />
      {dialog === 'world' && (
        <Dialog title="Миры" close={close}>
          <Worlds close={close} />
        </Dialog>
      )}
      {dialog === 'now' && <Context close={close} />}
    </header>
  )
}
function Status() {
  const { saving, project } = useDesk()
  const error = saving === 'failed' || saving === 'layout-error'
  const text = {
    pending: 'Сохраняю…',
    saved: 'Сохранено',
    failed: 'Мир не сохранён',
    'layout-error': 'Не записана раскладка',
  }[saving]
  return (
    <footer className="row">
      <button title="Записать · Ctrl+S" className={error ? 'error' : ''} onClick={() => void save()}>
        {error ? <RefreshCw /> : saving === 'saved' ? <Check /> : <Minus />}
        {text}
        {error && ' · Повторить'}
      </button>
      <span>Узлов · {Object.keys(project.book.world.nodes).length}</span>
      <span className="grow cut">Перетаскивание · ссылка или фишка　　 Esc · отменить жест</span>
      <Btn
        title="Восстановить исходную раскладку"
        onClick={() => {
          const { areas, widths, height, split } = initialLayout()
          for (const k of Object.keys(areas) as AreaId[])
            areas[k] = { ...current().ui.areas[k], editor: areas[k].editor, collapsed: false }
          layout({ areas, widths, height, split })
        }}
      >
        <Layers />
        Сбросить раскладку
      </Btn>
      <span>{__EXPERIMENT__}</span>
    </footer>
  )
}
export function Workspace() {
  const { project, busy, message } = useDesk()
  const hover = useRef<AreaId>('b')
  useEffect(() => {
    function track(e: MouseEvent) {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-area]')?.dataset.area
      if (id) hover.current = id as AreaId
    }
    function keys(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'KeyH') {
        e.preventDefault()
        hide()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
        e.preventDefault()
        void save()
        return
      }
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')
      )
        return
      const id = hover.current,
        a = current().ui.areas[id]
      if (a.editor === 'map' && e.code === 'KeyT') area(id, { tools: a.tools === false })
      if (a.editor === 'map' && e.code === 'KeyN') area(id, { params: a.params === false })
    }
    window.addEventListener('mouseover', track)
    window.addEventListener('keydown', keys)
    return () => {
      window.removeEventListener('mouseover', track)
      window.removeEventListener('keydown', keys)
    }
  }, [])
  return (
    <>
      {!project.key ? (
        <Welcome />
      ) : (
        <div className="workspace" key={project.key}>
          <Top />
          <Desk />
          <Status />
        </div>
      )}
      {busy && <div className="busy">Открываю мир…</div>}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </>
  )
}
