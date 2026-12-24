import {Audition} from './ui/audition'
import { log, downloadReport } from './engine/diagnostics'
import { createRoot } from 'react-dom/client'
import { useEffect } from 'react'
import {
  ChevronDown,
  CloudCheck,
  MonitorOff,
  Monitor,
  SlidersHorizontal,
  Undo2, Redo2,
  Expand,
  HelpCircle,
  BookOpen,
  Play,
  PenLine,
  Save,
} from 'lucide-react'
import { execute, unavailable } from './engine/commands'
import { installShortcuts } from './shortcuts'
import { silence } from './engine/audio'
import { init, open, say, update, useDesk, flush, finish } from './engine/session'
import { Btn, Modal } from './ui/parts'
import { Tabs, Workspace, Shelf, ToolEditor, LayoutEditor, AreaEditor } from './ui/layout'
import { ActorCard, Roster } from './ui/party'
import { Clock, Dice, Result, Sound } from './ui/tools'
import { PointEditor } from './ui/map'
import { BlockEditor, Scenes, Journal } from './ui/story'
import { Collection, Projects, Card } from './ui/library'
import { fullscreen, Projection, ScreenControl } from './ui/display'
import '@fontsource-variable/golos-text/index.css'
import '@fontsource-variable/lora/index.css'
import './style.css'
import './fusion.css'
import './assets.css'
import './editor.css'
function PointFallback(){
 const {inspectPoint,inspectFile,world,v}=useDesk()
 if(inspectFile&&world.assets.some(a=>a.id===inspectFile)){
  const close=()=>update({inspectFile:undefined})
  return <div className="pointFallback stack"><Btn onClick={close}>Закрыть</Btn><Card file={inspectFile} done={close}/></div>
 }
 if(!inspectPoint||document.querySelector('.maparea'))return null
 const point=v.points.find(p=>p.id===inspectPoint)
 return <div className="pointFallback stack"><Btn onClick={()=>update({inspectPoint:undefined})}>Закрыть</Btn>
 {point?<PointEditor point={point} key={point.id}/>:<PointEditor key="new"/>}</div>
}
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
    case 'block':
      return <BlockEditor />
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
    case 'help':
      return (
        <Modal title={'Ширма · ' + __VERSION__}>
          <Btn onClick={downloadReport}>Скачать диагностику</Btn>
          <h4>Материалы · библиотека проекта</h4>
          <p>Импортируйте файлы, папку или ZIP. Для вставки изображения щёлкните в библиотеке и нажмите Ctrl+V. Архив .gmsdesk открывайте через «Проекты».</p>
          <p>Ctrl и Shift расширяют выделение. Пробел открывает просмотр, ПКМ — меню действий. Перетащите выделенные файлы в папку или нажмите «Переместить». Delete проверяет, где они используются.</p>
          <p>Плюс создаёт вкладку. ПКМ открывает настройку условий и группировки. Между группами действует ИЛИ, внутри каждой — И. Крестик закрывает вкладку, значок истории возвращает её. В окне выбора подтвердите файл двойным щелчком или кнопкой «Выбрать». Показ запускается отдельно.</p>
          <p>При повторном импорте сверяйте весь путь. Можно пропустить, использовать имеющееся, сохранить оба, заменить свободный файл или отменить весь импорт. Ссылка HTTPS требует разрешения сервера. После загрузки работает локальная копия.</p>
          <p>N возвращает последнюю вкладку. Тяните левую границу для изменения ширины. В «Тегах» создайте категорию и назначьте тег группе. «Связи» покажут использование. Предпрослушивание не запускает музыку сцены. Чтобы сначала подключить наушники, в свойствах нажмите «Выбрать выход без звука». Выход и громкость внизу относятся только к пробе.</p>
          <h4>Ведение за столом</h4>
          <p>
            Нажмите флажок у абзаца, чтобы запомнить фразу. В проверке нажмите «К улике». Глаз показывает
            или прячет точку, подсветка действует на один миг. ПКМ открывает меню фигуры. Заметку
            отправляет Enter. В поле Ctrl+Z отменяет ввод. Кнопки отмены и повтора внизу работают с
            историей действий мастера. Черновик макета и ввод названий сохраняются отдельно.
          </p>
          <h4>Сначала проверить, потом показать</h4>
          <p>
            Выбор сцены, файла или раскладки сохраняет прежний кадр игроков. Откройте «Показ», проверьте
            запас и поменяйте кадры стрелками. В «Компоновщике» делите зоны, тяните границы, выбирайте
            файлы. Только «Показать макет» отправляет весь макет в эфир. На показанной карте движение
            фигур, туман и видимость меняются сразу. Для совместного масштаба включите «Мой вид».
            Если отмена открывает скрытые данные, показ закроется. Проверьте состав и нажмите
            «Скрыт» вверху для возврата прежнего макета.
          </p>
          <h4>Карта и дерево объектов</h4>
          <p>N скрывает всю правую панель карты или библиотеки, T — инструменты карты. P — герой, K — токен, I — точка, J — переход. Выберите цель и щёлкните на карте. Средняя кнопка двигает вид, Home вписывает карту, F приближает выбор. Проба аудио остаётся при смене вкладки. На общем выходе её слышат игроки.</p>
          <p>
            ПКМ → «Здоровье и состояния» для урона и лечения. Снятие героя оставляет персонажа в партии. Верните его через P, проверьте позицию и включите глаз. Во вкладке «Вид» отдельно разрешаются подписи игроков. В «Сетке» независимо меняются видимость у каждой стороны и привязка.
          </p>
          <p>
            V — выбор, M — перемещение вида, D — рисунок, G — туман. В многоугольнике Backspace убирает вершину, Esc отменяет черновик.
            В «Игре» контуры остаются в партии, в «Правке» попадают в сцену. Выберите «Туман» и форму.
            Для многоугольника отметьте вершины и нажмите Enter. В дереве выберите зону, на карте тяните
            её контур или узлы. Открытый глаз означает, что участок виден игрокам. Закрытая зона прячет и
            фигуру, и её имя в составе.
          </p>
          <h4>Звук за столом</h4>
          <p>
            В «Музыке» добавьте папку. Задайте канал всей папке, отметьте треки и сохраните плейлист для
            сцены. Булавка или перетаскивание на пульт закрепляет быстрый эффект. Он играет поверх
            музыки.
          </p>
          <h4>Настроить под себя</h4>
          <p>
            Кнопка у проекта показывает текущий режим. «Правка» открывает редактирование сцен, абзацев,
            персонажей и точек. Нажмите название области для замены или разделения. Перетащите заголовок
            на другую область для обмена. Название проекта открывает сохранение и импорт.
          </p>
          {[
            ['Alt + H', 'Скрыть экран игроков'],
            ['Alt + M', 'Остановить пробу, музыку и эффекты, заглушить видео'],
            ['Alt + J', 'Открыть журнал'],
            ['F2', 'Игра / правка'],
            ['Alt + T', 'Дерево карты'],
            ['Alt + 1…9', 'Открыть или закрыть зону по назначенной клавише'],
            ['W / A', 'Сменить выделение / снять выбор'],
            ['F11', 'Полный экран'],
            ['Ctrl + S', 'Сохранить на устройстве'],
            ['Ctrl + Z', 'Отменить изменение'],
            ['Ctrl + Shift + Z / Ctrl + Y', 'Повторить изменение'],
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
  const { world, edit, modal, s, air, curtain, saving, toast, connected, alarm, revision, confirmed, pendingError } = useDesk()
  const verified = connected && revision === confirmed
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
            icon={edit ? PenLine : Play}
            aria-pressed={edit}
            className="mode"
            title="Сменить режим · F2"
            onClick={() => update({ edit: !edit })}
          >
            {edit ? 'Правка' : 'Игра'}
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
            icon={air && !curtain ? Monitor : MonitorOff}
            aria-pressed={!!air && !curtain}
            className={'liveSwitch ' + (air && !curtain && verified ? 'onAir' : '')}
            title={air ? (curtain ? 'Вернуть кадр' : 'Скрыть экран игроков · Alt+H') : 'Настроить показ'}
            onClick={() => !air ? open('stage') : curtain ? execute({ id: 'screen.reveal' }) : execute({ id: 'screen.hide' })}
          >
            {air && !curtain ? (!connected ? 'Кадр' : verified ? 'Эфир' : pendingError ? 'Нет ответа' : 'Отправлен') : 'Скрыт'}
          </Btn>
        </div>
      </div>
      <Workspace />
      <Shelf />
      <div className="status row">
        <Btn
          icon={saving === 'Ошибка записи' ? Save : CloudCheck}
          title="Сохранить на устройстве"
          onClick={() => execute({ id: 'project.save' })}
        >
          {saving || 'На устройстве'}
        </Btn>
        <Btn
          title="Отменить · Ctrl+Z"
          icon={Undo2}
          disabled={!!unavailable({ id: 'history.undo' })}
          onClick={() => execute({ id: 'history.undo' })}
        />
        <Btn icon={Redo2} title="Повторить · Ctrl+Shift+Z"
          disabled={!!unavailable({ id: 'history.redo' })}
          onClick={() => execute({ id: 'history.redo' })} />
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
      <PointFallback/>
      <Audition key={world.id}/>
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
window.addEventListener('error', e => {
  if (e.target instanceof HTMLImageElement || e.target instanceof HTMLMediaElement)
    log('media', 'load', 'error')
  else log('runtime', 'exception', 'error', e.error)
}, true)
window.addEventListener('unhandledrejection', e => log('runtime', 'promise', 'error', e.reason))
installShortcuts(window, 'master')
window.addEventListener('pagehide', () => {
  void flush()
  silence()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void flush()
})
init().then(() => {
  window.studioOutput?.onClose(finish)
  createRoot(document.getElementById('root')!).render(<App />)
})
