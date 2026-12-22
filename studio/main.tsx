import { createRoot } from 'react-dom/client'
import { useEffect } from 'react'
import {
  ChevronDown,
  CloudCheck,
  MonitorOff,
  Monitor,
  SlidersHorizontal,
  Undo2,
  Expand,
  HelpCircle,
  BookOpen,
  Play,
  PenLine,
  Save,
} from 'lucide-react'
import { silence } from './engine/audio'
import { get, hide, init, open, say, undo, update, useDesk, flush } from './engine/session'
import { Btn, Modal } from './ui/parts'
import { Tabs, Workspace, Shelf, ToolEditor, LayoutEditor, AreaEditor } from './ui/layout'
import { ActorCard, Roster } from './ui/party'
import { Clock, Dice, Result, Sound } from './ui/tools'
import { PointEditor, ViewEditor } from './ui/map'
import { BlockEditor, Scenes, Journal } from './ui/story'
import { Collection, Projects, Card } from './ui/library'
import { fullscreen, Projection, ScreenControl } from './ui/display'
import '@fontsource-variable/golos-text/index.css'
import '@fontsource-variable/lora/index.css'
import './style.css'
function Dialog() {
  const { modal, detail, r } = useDesk()
  switch (modal) {
    case 'journal':
      return (
        <Modal title="Журнал">
          <div style={{ height: '50vh' }}>
            <Journal />
          </div>
        </Modal>
      )
    case 'collection':
      return <Collection />
    case 'projects':
      return <Projects />
    case 'scenes':
      return <Scenes />
    case 'area':
      return <AreaEditor />
    case 'layout':
      return <LayoutEditor />
    case 'actor':
      return (
        <Modal title="Персонаж">
          <ActorCard id={detail} />
        </Modal>
      )
    case 'point':
      return <PointEditor />
    case 'block':
      return <BlockEditor />
    case 'view':
      return <ViewEditor />
    case 'tools':
      return <ToolEditor />
    case 'roster':
      return <Roster />
    case 'clock':
      return (
        <Modal title="Время за столом">
          <Clock />
        </Modal>
      )
    case 'roll':
      return (
        <Modal title="Броски">
          {detail && r.rolls.some((x) => x.id === detail) ? (
            <Result x={r.rolls.find((x) => x.id === detail)!} />
          ) : (
            <Dice />
          )}
        </Modal>
      )
    case 'sound':
      return (
        <Modal title="Звук сцены">
          <Sound />
        </Modal>
      )
    case 'stage':
      return (
        <Modal wide title="Экран игроков">
          <ScreenControl />
        </Modal>
      )
    case 'file':
      return (
        <Modal title="Материал">
          <Card />
        </Modal>
      )
    case 'help':
      return (
        <Modal title={'Ширма · ' + __VERSION__}>
          <h4>Ведение за столом</h4>
          <p>
            Нажмите флажок у абзаца, чтобы запомнить фразу. В проверке нажмите «К улике». Глаз показывает
            или прячет точку, подсветка действует на один миг. ПКМ открывает свойства фигуры. Заметку
            отправляет Enter.
          </p>
          <h4>Сначала проверить, потом показать</h4>
          <p>
            Выбор сцены, файла или раскладки сохраняет прежний кадр игроков. Откройте «Показ», проверьте
            запас и нажмите «В эфир». На показанной карте движение фигур, туман и видимость меняются
            сразу. Для совместного масштаба включите «Моя камера».
          </p>
          <h4>Настроить под себя</h4>
          <p>
            «Правка» открывает редактирование сцен, абзацев, персонажей и точек. Нажмите название области
            для замены или разделения. Перетащите заголовок на другую область для обмена. Название
            проекта открывает сохранение и импорт.
          </p>
          {[
            ['Alt + H', 'Скрыть экран игроков'],
            ['Alt + M', 'Остановить звуки сцены'],
            ['Alt + J', 'Открыть журнал'],
            ['F2', 'Ведение / правка'],
            ['F11', 'Полный экран'],
            ['Ctrl + S', 'Сохранить на устройстве'],
            ['Ctrl + Z', 'Отменить изменение'],
            ['F1', 'Эта памятка'],
          ].map(([k, v]) => (
            <div className="row" key={k}>
              <kbd>{k}</kbd>
              {v}
            </div>
          ))}
        </Modal>
      )
    default:
      return null
  }
}
function App() {
  const { world, edit, modal, s, air, saving, toast, connected, alarm } = useDesk()
  useEffect(() => {
    if (!alarm) return
    const t = setTimeout(
      () => {
        update({ alarm: 0 })
        say('Время вышло')
      },
      Math.max(0, alarm - Date.now()),
    )
    return () => clearTimeout(t)
  }, [alarm])
  return (
    <>
      <div className="appbar">
        <div className="row brand">
          <Btn className="project" title="Проекты, партии и экспорт" onClick={() => open('projects')}>
            <svg
              width="31"
              height="29"
              viewBox="0 0 38 34"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            >
              <path d="M2 9 11 4H27L36 9V30L27 25H11L2 30ZM11 4V25M27 4V25" />
              <path d="M19 8 22 15 19 21 16 15Z" fill="currentColor" />
            </svg>
            <b>{world.name}</b>
            <ChevronDown size={14} />
          </Btn>
          <Btn
            icon={edit ? Play : PenLine}
            className={edit ? 'accent' : 'subtle'}
            title="Сменить режим · F2"
            onClick={() => update({ edit: !edit })}
          >
            {edit ? 'К игре' : 'Правка'}
          </Btn>
        </div>
        <Tabs />
        <div className="row meta">
          <Btn
            icon={BookOpen}
            className="sceneName"
            onClick={() => open('scenes')}
            title="Перейти к сцене"
          >
            <span>{s.name}</span>
            <ChevronDown size={13} />
          </Btn>
          <Clock small />
          <Btn
            icon={MonitorOff}
            className={air ? 'alert' : 'panic'}
            title="Скрыть экран игроков · Alt+H"
            onClick={() => {
              hide()
              say('Экран игроков скрыт')
            }}
          >
            Скрыть
          </Btn>
        </div>
      </div>
      <Workspace />
      <Shelf />
      <div className="status row">
        <Btn
          icon={saving === 'Ошибка записи' ? Save : CloudCheck}
          title="Сохранить на устройстве"
          onClick={() => flush()}
        >
          {saving || 'На устройстве'}
        </Btn>
        <Btn title="Отменить · Ctrl+Z" icon={Undo2} onClick={undo} />
        <Btn icon={Monitor} title="Настроить экран игроков" onClick={() => open('stage')}>
          {connected ? 'Экран подключён' : 'Без второго экрана'}
        </Btn>
        <div className="grow" />
        <Btn icon={SlidersHorizontal} onClick={() => open('tools')}>
          Пульт
        </Btn>
        <Btn icon={Expand} title="Полный экран" onClick={() => fullscreen()} />
        <Btn icon={HelpCircle} title="Памятка · F1" onClick={() => open('help')}>
          F1
        </Btn>
      </div>
      <Dialog key={modal} />
      <Projection />
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  )
}
window.addEventListener(
  'keydown',
  (e) => {
    const input = (e.target as Element)?.closest?.('input,textarea,select,[contenteditable]')
    if (e.altKey && e.code === 'KeyH') {
      hide()
      say('Экран игроков скрыт')
    } else if (e.altKey && e.code === 'KeyM') {
      silence()
      update({ videoAudio: false })
      say('Звуки сцены остановлены')
    } else if (e.ctrlKey && e.code === 'KeyS') void flush()
    else if (e.key === 'F1') open('help')
    else if (e.key === 'F2' && !get().modal) update({ edit: !get().edit })
    else if (!input && !get().modal && e.ctrlKey && e.code === 'KeyZ') undo()
    else if (!input && !get().modal && e.altKey && e.code === 'KeyJ') {
      const t = document.querySelector<HTMLTextAreaElement>('.composer textarea')
      if (t) t.focus()
      else {
        open('journal')
        requestAnimationFrame(() =>
          document.querySelector<HTMLTextAreaElement>('dialog textarea')?.focus(),
        )
      }
    } else if (e.key === 'Escape' && !get().modal) update({ max: '' })
    else return
    e.preventDefault()
  },
  true,
)
window.addEventListener('pagehide', () => {
  void flush()
  silence()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void flush()
})
init().then(() => createRoot(document.getElementById('root')!).render(<App />))
