import { useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FilePlus2,
  GripVertical,
  Link2,
  NotebookPen,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { type AreaId } from '../app/layout'
import { type Kind, keys, kinds, nameOf, uid } from '../world/model'
import { blockOrder, create, deleteCanvas, insertBlock } from '../world/commands'
import { area, run, select, drag, dropped, accept, world, useDesk, add } from '../app/store'
import { Btn, Creator, Dialog, Picker, Glyph } from './elements'
import { Sheet } from './Sheet'

export function Canvas({ id }: { id: AreaId }) {
  const { ui } = useDesk(),
    a = ui.areas[id],
    w = world()
  const [dialog, set] = useState<'new' | 'remove' | 'pick' | 'create'>()
  const [focus, setFocus] = useState('')
  const canvas = w.nodes[a.canvas ?? '']
  const c = canvas?.kind === 'canvas' ? canvas : undefined
  const list = Object.values(w.nodes).filter((n) => n.kind === 'canvas')
  const close = () => set(undefined)
  function target(canvas: string) {
    area(id, { canvas })
    select(canvas)
  }
  function ensure() {
    if (c) return c.id
    const canvas = add('canvas', 'Полотно ' + (list.length + 1))!
    target(canvas)
    return canvas
  }
  function startText(value: string) {
    if (!value) return
    const canvas = c?.id ?? uid(),
      material = uid()
    if (
      run((w) => {
        if (!c) create(canvas, 'canvas', 'Полотно ' + (list.length + 1))(w)
        create(material, 'material', '', { body: value, canvas })(w)
        return { label: 'Начало записи', ids: [canvas, material], nature: 'plan' }
      })
    ) {
      area(id, { canvas })
      select(material)
      setFocus(material)
    }
  }
  function quick(kind: Kind) {
    const canvas = ensure()
    const name =
      kind === 'material'
        ? ''
        : kinds[kind] + ' ' + (Object.values(world().nodes).filter((n) => n.kind === kind).length + 1)
    const node = add(kind, name, { canvas })
    if (node) setFocus(node)
  }
  const palette = (
    <div className="row wrap tools">
      <Btn title="Текст" onClick={() => quick('material')}>
        <FilePlus2 />
        Текст
      </Btn>
      {(['creature', 'item'] as Kind[]).map((k) => (
        <Btn title={kinds[k]} key={k} onClick={() => quick(k)}>
          <Glyph kind={k} />
          {kinds[k]}
        </Btn>
      ))}
      <Btn title="Все типы" onClick={() => set('create')}>
        <Plus />
      </Btn>
      <Btn title="Вставить существующий узел" onClick={() => set('pick')}>
        <Link2 />
        Из мира
      </Btn>
    </div>
  )
  return (
    <div
      className="stack"
      onDragOver={accept}
      onDrop={(e) => {
        const target = dropped(e)
        if (target) run(insertBlock(ensure(), target.id))
      }}
    >
      <div className="row bar">
        <select
          className="grow"
          aria-label="Выбор Полотна"
          value={c?.id ?? ''}
          onChange={(e) => target(e.target.value)}
        >
          <option value="" disabled>
            Новое полотно
          </option>
          {list.map((n) => (
            <option key={n.id} value={n.id}>
              {nameOf(n)}
            </option>
          ))}
        </select>
        <Btn title="Создать Полотно" onClick={() => set('new')}>
          <Plus />
        </Btn>
        {c && (
          <>
            <Btn title="Выбрать Полотно" onClick={() => select(c.id)}>
              <NotebookPen />
            </Btn>
            <Btn title="Удалить Полотно" onClick={() => set('remove')}>
              <Trash2 />
            </Btn>
          </>
        )}
      </div>
      <div className="scroll paper" key={c?.id}>
        {!c?.blocks.length && (
          <div className="beginnings">
            <div className="eyebrow">
              <NotebookPen size={16} /> {c ? nameOf(c) : 'Первая запись'}
            </div>
            <h2>С чего начнётся история?</h2>
            <textarea
              aria-label="Первая запись"
              placeholder="Начните писать здесь…"
              value=""
              onChange={(e) => startText(e.target.value)}
            />
          </div>
        )}
        {c?.blocks.map((b, i) => {
          const n = w.nodes[b.target],
            compact = a.compact.includes(b.id)
          return (
            <section
              className={'block ' + (ui.selected === n.id ? 'chosen' : '')}
              key={b.id}
              ref={(el) => {
                if (
                  el &&
                  focus === n.id &&
                  i === c.blocks.length - 1 &&
                  !compact &&
                  el.dataset.once !== '1'
                ) {
                  el.dataset.once = '1'
                  el.scrollIntoView({ block: 'nearest' })
                }
              }}
              onFocus={() => {
                if (ui.selected !== n.id) select(n.id)
              }}
            >
              <div className="row blockhead">
                <span className="handle" draggable onDragStart={(e) => drag(e, n)}>
                  <GripVertical />
                </span>
                <Btn
                  title={compact ? 'Развернуть блок' : 'Свернуть блок'}
                  onClick={() =>
                    area(id, {
                      compact: compact ? a.compact.filter((v) => v !== b.id) : [...a.compact, b.id],
                    })
                  }
                >
                  {compact ? <ChevronRight /> : <ChevronDown />}
                </Btn>
                <button
                  className="grow cut"
                  draggable
                  onDragStart={(e) => drag(e, n)}
                  onClick={() => select(n.id)}
                >
                  {compact ? nameOf(n) : kinds[n.kind]}
                </button>
                <Btn title="Блок выше" disabled={!i} onClick={() => run(blockOrder(c.id, b.id, -1))}>
                  <ChevronUp />
                </Btn>
                <Btn
                  title="Блок ниже"
                  disabled={i === c.blocks.length - 1}
                  onClick={() => run(blockOrder(c.id, b.id, 1))}
                >
                  <ChevronDown />
                </Btn>
                <Btn title="Снять блок с Полотна" onClick={() => run(blockOrder(c.id, b.id, 0))}>
                  <X />
                </Btn>
              </div>
              {!compact && (
                <Sheet
                  n={n}
                  inline
                  focus={focus === n.id && i === c.blocks.length - 1 && n.kind === 'material'}
                />
              )}
            </section>
          )
        })}
        {palette}
      </div>
      {dialog === 'new' && <Creator allow={['canvas']} close={close} done={target} />}
      {dialog === 'create' && (
        <Creator
          allow={keys.filter((k) => k !== 'canvas' && k !== 'image')}
          close={close}
          done={(target) => run(insertBlock(ensure(), target))}
        />
      )}
      {dialog === 'pick' && (
        <Picker
          filter={(n) => n.id !== c?.id}
          choose={(target) => run(insertBlock(ensure(), target))}
          close={close}
        />
      )}
      {dialog === 'remove' && c && (
        <Dialog title="Удалить Полотно?" close={close}>
          <p>
            Исчезнут расположение блоков и ссылки на само Полотно. Все материалы останутся в Библиотеке.
          </p>
          <Btn
            title="Удалить композицию"
            className="danger"
            onClick={() => {
              run(deleteCanvas(c.id))
              close()
            }}
          >
            Удалить композицию
          </Btn>
        </Dialog>
      )}
    </div>
  )
}
