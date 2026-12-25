import { useState, useRef } from 'react'
import {
  Archive,
  ArrowRight,
  Check,
  Copy,
  Eye,
  ImagePlus,
  Minus,
  Pin,
  PinOff,
  Plus,
  Trash2,
  Unlink,
  X,
} from 'lucide-react'
import { type Entity, type Of, container, physical, nameOf, uid, kinds } from '../world/model'
import { address, route, sessionOf, edgeLabel, opposite } from '../world/queries'
import { edit, fact } from '../world/commands'
import { geography, move } from '../world/space'
import { type AreaId } from '../app/layout'
import { world, useDesk, area, drag, run, show, tell, flush } from '../app/store'
import {
  Field,
  Btn,
  Picker,
  NodeButton,
  Empty,
  Now,
  OpenIn,
  Glyph,
  fileImage,
  imageInput,
} from './elements'
import { Notebook } from './Note'

export function Health({ n }: { n: Of<'creature'> }) {
  const change = (hp: number) => run(edit(n.id, { hp }))
  return (
    <div className="row health">
      <b>HP</b>
      <Btn title="Урон" onClick={() => change(n.hp - 1)}>
        <Minus />
      </Btn>
      <Field label="Здоровье" number value={n.hp} save={(v) => change(+v)} />
      <span>/</span>
      <Field label="Максимум HP" number value={n.maxHp} save={(v) => run(edit(n.id, { maxHp: +v }))} />
      <Btn title="Лечение" onClick={() => change(n.hp + 1)}>
        <Plus />
      </Btn>
    </div>
  )
}
export function Geography({ z }: { z: Of<'zone'> }) {
  return (
    <div className="column">
      <div className="row wrap">
        {(['cols', 'rows', 'scale'] as const).map((key, i) => (
          <label className="grow" key={key}>
            {['Ширина', 'Высота', 'м / клетка'][i]}
            <Field
              number
              label={['Ширина', 'Высота', 'Масштаб'][i]}
              value={z[key]}
              save={(v) => run(geography(z.id, { [key]: +v }))}
            />
          </label>
        ))}
      </div>
      <div className="row wrap">
        {(['grid', 'snap'] as const).map((key, i) => (
          <label className="row" key={key}>
            <input
              type="checkbox"
              checked={z[key]}
              onChange={(e) => run(geography(z.id, { [key]: e.target.checked }))}
            />
            {i ? 'Привязка' : 'Сетка'}
          </label>
        ))}
      </div>
    </div>
  )
}
export function Inventory({ n }: { n: Entity }) {
  const w = world()
  const [pick, set] = useState<'dest' | 'carry'>()
  const loc = address(w, n.id)
  const items = Object.values(w.edges).filter((e) => e.kind === 'located' && e.b === n.id)
  function to(id: string) {
    const target = w.nodes[id]
    run(
      move(
        n.id,
        target.kind === 'zone' ? { to: id, point: { x: target.cols / 2, y: target.rows / 2 } } : { to: id },
        loc?.b ?? null,
      ),
    )
  }
  return (
    <div className="column">
      {physical(n) && (
        <>
          <div className="row wrap">
            <span className="dim">Где</span>
            {loc ? route(w, n.id).map((id) => <NodeButton n={w.nodes[id]} key={id} />) : 'Без адреса'}
          </div>
          <div className="row wrap">
            <Btn
              title={n.kind === 'item' ? 'Передать или положить' : 'Перенести в зону'}
              onClick={() => set('dest')}
            >
              <ArrowRight />
              {n.kind === 'item' ? 'Передать или положить' : 'Перенести в зону'}
            </Btn>
            {loc && (
              <Btn title="Убрать адрес" onClick={() => run(move(n.id, undefined, loc.b))}>
                <Unlink />
              </Btn>
            )}
          </div>
        </>
      )}
      {n.kind === 'item' && (
        <label className="row">
          <input
            type="checkbox"
            checked={n.bag}
            onChange={(e) => run(edit(n.id, { bag: e.target.checked }))}
          />
          Контейнер для вещей
        </label>
      )}
      {container(n) && (
        <>
          <div className="row">
            <strong className="grow">Инвентарь · {items.length}</strong>
            <Btn title="Взять предмет" onClick={() => set('carry')}>
              <Plus />
              Взять
            </Btn>
          </div>
          {items.map((e) => (
            <div key={e.id} className="row">
              <NodeButton n={w.nodes[e.a]} />
              <span className="grow" />
              {loc?.point && (
                <Btn
                  title="Выбросить рядом"
                  onClick={() => {
                    const z = w.nodes[loc.b]
                    if (z.kind === 'zone' && loc.point)
                      run(
                        move(
                          e.a,
                          {
                            to: z.id,
                            point: {
                              x: loc.point.x + 1 < z.cols ? loc.point.x + 1 : loc.point.x - 1,
                              y: loc.point.y,
                            },
                          },
                          n.id,
                        ),
                      )
                  }}
                >
                  Выбросить
                </Btn>
              )}
            </div>
          ))}
        </>
      )}
      {pick && (
        <Picker
          title={pick === 'dest' ? 'Куда переместить' : 'Взять предмет'}
          close={() => set(undefined)}
          filter={(v) =>
            v.id !== n.id &&
            (pick === 'dest'
              ? v.kind === 'zone' || (n.kind === 'item' && container(v))
              : v.kind === 'item' && address(w, v.id)?.b !== n.id)
          }
          choose={(id) =>
            pick === 'dest' ? to(id) : run(move(id, { to: n.id }, address(w, id)?.b ?? null))
          }
        />
      )}
    </div>
  )
}
export function Illustration({ n }: { n: Entity }) {
  const [pick, set] = useState(false)
  const url = fileImage(n)
  return (
    <div className="row wrap">
      {url && <img className="preview" src={url} alt={nameOf(n)} />}
      {n.kind !== 'image' && (
        <>
          <Btn title="Загрузить изображение" onClick={() => imageInput(n.id)}>
            <ImagePlus />
            {n.kind === 'map' ? 'Фон' : 'Изображение'}
          </Btn>
          <Btn title="Из Библиотеки" onClick={() => set(true)}>
            Выбрать
          </Btn>
          {url && (
            <Btn title="Снять изображение" onClick={() => run(edit(n.id, { image: undefined }))}>
              <X />
            </Btn>
          )}
          {pick && (
            <Picker
              title="Изображение"
              filter={(v) => v.kind === 'image'}
              choose={(id) => run(edit(n.id, { image: id }))}
              close={() => set(false)}
            />
          )}
        </>
      )}
    </div>
  )
}
export function CardSides({ n }: { n: Of<'material'> }) {
  const privateField = useRef<HTMLLabelElement>(null)
  return (
    <div className="column">
      <label>
        Общая сторона · текст и изображение
        <Field
          multi
          label="Текст для игроков"
          value={n.publicText}
          save={(publicText) => run(edit(n.id, { publicText }))}
        />
      </label>
      <Btn
        title="Показать общую сторону"
        disabled={n.archived || !n.publicText.trim()}
        onClick={() => show(n.id)}
      >
        <Eye />
        Показать игрокам
      </Btn>
      <label ref={privateField}>
        Личное сообщение
        <Field
          multi
          label="Личный текст"
          value={n.privateText}
          save={(privateText) => run(edit(n.id, { privateText }))}
        />
      </label>
      <Btn
        title="Копировать личный текст"
        disabled={!n.privateText.trim()}
        onClick={async () => {
          flush()
          try {
            // Use the same user-initiated copy action as Ctrl+C in the isolated renderer.
            const el = privateField.current?.querySelector('textarea')
            const saved = world().nodes[n.id]
            if (!el || saved.kind !== 'material' || !saved.privateText.trim()) return
            el.value = saved.privateText
            el.select()
            if (!document.execCommand('copy')) await navigator.clipboard.writeText(saved.privateText)
            tell('Личный текст скопирован')
          } catch {
            tell('Выделите текст и нажмите Ctrl+C')
          }
        }}
      >
        <Copy />
        Копировать личное
      </Btn>
    </div>
  )
}
export function Sheet({
  n,
  inline = false,
  focus = false,
}: {
  n: Entity
  inline?: boolean
  focus?: boolean
}) {
  const {
    project: { book },
  } = useDesk()
  const w = book.world,
    id = n.id
  const related = Object.values(w.edges).filter((e) => e.b === id || (e.a === id && e.kind !== 'relation'))
  const ops = book.ops
    .filter((o) => o.targets.some((t) => t.id === id))
    .slice(-6)
    .reverse()
  return (
    <div className="sheet column">
      <div className="row">
        <span className="handle" draggable onDragStart={(e) => drag(e, n)}>
          <Glyph kind={n.kind} size={19} />
        </span>
        <Field
          label={n.kind === 'material' ? 'Заголовок' : 'Имя'}
          className="title grow"
          value={n.title}
          save={(title) => run(edit(id, { title }))}
        />
        <Now id={id} />
      </div>
      <OpenIn n={n} />
      {n.kind === 'creature' && (
        <>
          <Health n={n} />
          <Field
            label="Состояния"
            value={n.conditions}
            save={(conditions) => run(edit(id, { conditions }))}
          />
        </>
      )}
      {n.kind === 'zone' && <Geography z={n} />}
      {n.kind === 'map' && <NodeButton n={w.nodes[n.zone]} />}
      {n.kind !== 'material' && (
        <Field label="Роли" value={n.roles} save={(roles) => run(edit(id, { roles }))} />
      )}
      <Notebook n={n} focus={focus} />
      {physical(n) && <Inventory n={n} />}
      {n.kind === 'material' && (
        <details open={!inline && !!(n.publicText || n.privateText)}>
          <summary>Карточка для игроков</summary>
          <CardSides n={n} />
        </details>
      )}
      <details className="more" open={!inline}>
        <summary>Лист и история</summary>
        <details open={!inline}>
          <summary>Поля и изображение</summary>
          <div className="column">
            {n.kind === 'material' && (
              <Field label="Роли" value={n.roles} save={(roles) => run(edit(id, { roles }))} />
            )}
            <Field label="Теги" value={n.tags} save={(tags) => run(edit(id, { tags }))} />
            <Illustration n={n} />
            {n.fields.map((f) => (
              <div key={f.id} className="row">
                {(['name', 'value'] as const).map((k) => (
                  <Field
                    className="grow"
                    key={k}
                    label={k === 'name' ? 'Поле' : 'Значение'}
                    value={f[k]}
                    save={(v) =>
                      run(
                        edit(id, {
                          fields: world().nodes[id].fields.map((field) =>
                            field.id === f.id ? { ...field, [k]: v } : field,
                          ),
                        }),
                      )
                    }
                  />
                ))}
                <Btn
                  title="Удалить поле"
                  onClick={() => run(edit(id, { fields: n.fields.filter((v) => v.id !== f.id) }))}
                >
                  <Trash2 />
                </Btn>
              </div>
            ))}
            <Btn
              title="Добавить поле"
              onClick={() => run(edit(id, { fields: [...n.fields, { id: uid(), name: '', value: '' }] }))}
            >
              <Plus />
              Поле
            </Btn>
          </div>
        </details>
        <details open={!inline && related.length > 0}>
          <summary>Обратные связи · {related.length}</summary>
          {related.map((e) => (
            <div className="row wrap" key={e.id}>
              <span>{edgeLabel(e, id)}</span>
              <NodeButton n={w.nodes[opposite(e, id)]} />
            </div>
          ))}
        </details>
        <details>
          <summary>Последние действия</summary>
          {ops.map((o) => (
            <p key={o.id}>
              № {o.seq} · {o.label}
            </p>
          ))}
        </details>
        <div className="row wrap">
          {sessionOf(w) && (
            <Btn title="Отметить в сессии" onClick={() => run(fact(n.id, 'Использовано'))}>
              <Check />
              Использовано
            </Btn>
          )}
          <Btn
            title={n.archived ? 'Вернуть из архива' : 'В архив'}
            onClick={() => run(edit(id, { archived: !n.archived }))}
          >
            <Archive />
            {n.archived ? 'Вернуть' : 'В архив'}
          </Btn>
        </div>
      </details>
    </div>
  )
}
export function Properties({ id }: { id: AreaId }) {
  const { ui } = useDesk(),
    pin = ui.areas[id].pin
  const n = world().nodes[pin ?? ui.selected ?? '']
  return n ? (
    <div key={n.id} className="scroll pad">
      <div className="row sub">
        <span className="grow">
          {kinds[n.kind]}
          {pin ? ' · закреплено' : ''}
        </span>
        <Btn
          title={pin ? 'Открепить' : 'Закрепить'}
          className={pin ? 'active' : ''}
          onClick={() => area(id, { pin: pin ? undefined : n.id })}
        >
          {pin ? <PinOff /> : <Pin />}
        </Btn>
      </div>
      <Sheet key={n.id} n={n} />
    </div>
  ) : (
    <Empty icon={Pin} title="Нет выделения">
      <span>Выберите узел, блок или фишку.</span>
    </Empty>
  )
}
