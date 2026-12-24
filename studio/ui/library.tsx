import { execute, sendFrame, organize } from '../engine/commands'
import { useRef, useState } from 'react'
import {
  LockKeyhole,
  Folder,
  Upload,
  Download,
  Map,
  Play,
  Image,
  MonitorUp,
  Plus,
  BookOpen,
  Copy,
  Square,
} from 'lucide-react'
import { active, asset, channel, makeView, type Asset } from '../data/model'
import { createBook } from '../data/demo'
import { warningsFor, library, load, pack } from '../data/io'
import {
  change,
  open,
  party,
  say,
  prepareFile,
  sound,
  busy,
  switchBook,
  update,
  useDesk,
} from '../engine/session'
import { ActorCard } from './party'
import { Btn, Modal, Field } from './parts'

export function Projects() {
  const { b, r, world, saving } = useDesk(),
    input = useRef<HTMLInputElement>(null),
    [name, set] = useState(''),
    [err, error] = useState('')
  return (
    <Modal title={'Проекты · ' + __VERSION__}>
      <Field label="Текущий проект">
        <input
          value={world.name}
          onChange={(e) =>
            change((b) => {
              b.world.name = e.target.value
            }, false)
          }
        />
      </Field>
      <div className="row wrap">
        <Btn
          icon={Download}
          className="accent"
          onClick={() =>
            void pack(b).catch(() => say('Не удалось создать архив. Проверьте объём файлов'))
          }
        >
          Скачать проект
        </Btn>
        <Btn disabled={busy()} icon={Upload} onClick={() => input.current?.click()}>
          Открыть копию
        </Btn>
        <input
          ref={input}
          hidden
          type="file"
          accept=".gmsdesk"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            e.target.value = ''
            error('')
            const result = await execute({ id: 'project.import', file: f })
            if (result.status !== 'ok') error(result.reason)
          }}
        />
      </div>
      <small>
        {saving} · .gmsdesk включает все партии, секреты, файлы и раскладки.
      </small>
      {!!warningsFor(world.id).length && (
        <small className="danger">Проверьте связи и файлы проекта · {warningsFor(world.id).join(', ')}. Подробности в диагностике F1.</small>
      )}
      {err && <b className="danger">{err}</b>}
      <h4>Партии этого проекта</h4>
      <div className="row wrap">
        {b.runs.map((x) => (
          <Btn key={x.id} aria-pressed={r === x} onClick={() => party(x.id)}>
            {x.name}
          </Btn>
        ))}
        <Btn icon={Plus} onClick={() => party()}>
          Новая партия
        </Btn>
      </div>
      <Field label="Имя партии">
        <input
          value={r.name}
          onChange={(e) =>
            change((b) => {
              active(b).r.name = e.target.value
            }, false)
          }
        />
      </Field>
      <h4>Другие проекты на устройстве</h4>
      {library()
        .filter(([id]) => id !== world.id)
        .map(([id, n]) => (
          <Btn
            key={id}
            icon={Folder}
            onClick={async () => {
              const result = await switchBook(() => load(id))
              if (result.status === 'error') error(result.reason)
            }}
          >
            {n}
          </Btn>
        ))}
      <div className="row">
        <input
          placeholder="Название нового проекта"
          value={name}
          onChange={(e) => set(e.target.value)}
        />
        <Btn
          disabled={!name.trim()}
          icon={Plus}
          onClick={async () => {
            const result = await switchBook(createBook(name.trim()))
            if (result.status === 'ok') update({ edit: true })
            else error(result.reason)
          }}
        >
          Создать
        </Btn>
      </div>
      <Btn icon={Copy} onClick={() => switchBook(createBook())}>
        Новая копия демосцены
      </Btn>
    </Modal>
  )
}
export function Routing({ file, folder }: { file?: Asset; folder?: string }) {
  const { b } = useDesk(),
    m = b.mix
  return (
    <Field label={file ? 'Канал файла' : 'Канал всей папки'}>
      <select
        value={file ? m.routing[file.id] || '' : m.folders[folder!] || ''}
        onChange={(e) =>
          change((b) => {
            const dict = file ? b.mix.routing : b.mix.folders,
              k = file?.id || folder!
            if (e.target.value) dict[k] = e.target.value
            else delete dict[k]
          })
        }
      >
        <option value="">{file ? 'По папке' : 'По назначению'}</option>
        {m.channels.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </Field>
  )
}
export function Collection() {
  const { world, detail } = useDesk()
  const folder=world.catalog.folders.find(x=>x.id===detail)
  return (
    <Modal title={folder?.name||detail}>
      <div className="cards">
        {world.assets
          .filter((x) => folder?x.folderId===folder.id:x.folder===detail)
          .map((x) => (
            <button key={x.id} onClick={() => update({ focus: x.id, modal: 'file' })}>
              {x.kind==='image'?<img loading="lazy" src={x.src}/>:x.kind==='audio'?'Аудио':'Видео'}
              {x.name}
              {x.private && <small>Только мастеру</small>}
            </button>
          ))}
      </div>
    </Modal>
  )
}
export function Card({done,file}:{done?:()=>void;file?:string}={}) {
  const { focus, world, s, b, playing, edit, air, reserve, curtain, connected, confirmed, revision } = useDesk(),
    a = asset(world, file??focus)
  const shown = !!a && air?.source === a.id && !curtain,
    ready = !!a && reserve?.source === a.id
  if (!file&&world.actors.some((x) => x.id === focus))
    return (
      <div className="pad">
        <ActorCard id={focus} key={focus} />
      </div>
    )
  if (!a)
    return (
      <div className="pad stack">
        <BookOpen size={32} />
        <h2>Свойства материала</h2>Выберите персонажа, изображение или звук в библиотеке.
      </div>
    )
  return (
    <div className="pad stack">
      {a.kind === 'image' && <img className="art" src={a.src} />}
      {a.kind === 'video' && <video controls muted src={a.src} />}
      <h2>{a.name}</h2>
      {a.private && <b className="gold">Только мастеру · вывод заблокирован</b>}
      {a.private ? null : a.kind !== 'audio' ? (
        <div className="row wrap">
          <Btn
            icon={MonitorUp}
            className={shown ? 'live' : 'accent'}
            title={shown ? 'Скрыть экран игроков' : 'Показать материал игрокам'}
            aria-pressed={shown}
            onClick={() => (shown ? execute({ id: 'screen.hide' }) : sendFrame(b, { asset: a.id }))}
          >
            {shown ? (connected && confirmed === revision ? 'В эфире' : 'В кадре') : 'В эфир'}
          </Btn>
          <Btn
            icon={Copy}
            aria-pressed={ready}
            onClick={() => {
              if (ready) return update({ reserve: undefined })
              prepareFile(a.id)
              say('Подготовлено в запасе')
            }}
          >
            {ready ? 'В запасе' : 'В запас'}
          </Btn>
        </div>
      ) : (
        <div className="row wrap">
          <Btn icon={playing.includes(a.id) ? Square : Play} onClick={() => sound(a.id)}>
            {playing.includes(a.id) ? 'Стоп' : 'Играть в зале'}
          </Btn>
          <Btn
            icon={Plus}
            aria-pressed={s.sounds.includes(a.id)}
            onClick={() =>
              change((b) => {
                active(b).s.sounds = s.sounds.includes(a.id)
                  ? s.sounds.filter((id) => id !== a.id)
                  : [...s.sounds, a.id]
              })
            }
          >
            На пульте сцены
          </Btn>
        </div>
      )}
      {a.kind !== 'image' && (
        <>
          <Routing file={a} />
          <small>Сейчас · {b.mix.channels.find((x) => x.id === channel(b.mix, a))?.name}</small>
        </>
      )}
      <Field label="Название">
        <input value={a.name} onChange={e=>void organize(b,{id:'asset.rename',file:a.id,name:e.target.value})}/>
      </Field>
      <small>{a.folder||'Корень проекта'}</small>
      {edit ? (
        <>
          {a.kind !== 'audio' && (
            <Btn
              icon={LockKeyhole}
              aria-pressed={!!a.private}
              onClick={() => {
                if (
                  !a.private &&
                  (world.actors.some((x) => x.photo === a.id) ||
                    world.scenes.some((x) => x.art === a.id || x.views.some((v) => v.image === a.id||v.points.some(p=>p.image===a.id))))
                )
                  return say('Сначала снимите привязку к сцене или портрету')
                change((b) => {
                  asset(b.world, a.id)!.private = !a.private
                })
              }}
            >
              {a.private ? 'Личное' : 'Доступно для показа'}
            </Btn>
          )}
          {a.kind === 'image' && !a.private && (
            <>
              <Btn
                icon={Map}
                onClick={() => {
                  change((b) => {
                    const v = makeView(a.name, a.id)
                    active(b).s.views.push(v)
                    b.desk.view[s.id] = v.id
                  })
                  if(done)done()
                  else open()
                  say('Вид добавлен в сцену')
                }}
              >
                Новый вид сцены
              </Btn>
              <Btn
                icon={Image}
                onClick={() => {
                  void organize(b,{id:'asset.link',file:a.id,target:'cover'})
                }}
              >
                Обложка сцены
              </Btn>
            </>
          )}
        </>
      ) : (
        <small>Включите правку, чтобы изменить доступ и связи со сценой.</small>
      )}
    </div>
  )
}
