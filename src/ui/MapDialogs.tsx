import { useState } from 'react'
import { Check, DoorOpen, Trash2 } from 'lucide-react'
import { type Gate, type Of, type Mark, uid, nameOf } from '../world/model'
import { gateEnd, opposite } from '../world/queries'
import { gate, markAt, traverse } from '../world/space'
import { run, world, select } from '../app/store'
import { Btn, Dialog, NodeButton } from './elements'

export function MarkDialog({ initial, map, close }: { initial: Mark; map: Of<'map'>; close: () => void }) {
  const [p, set] = useState(initial),
    w = world()
  const existing = map.marks.some((v) => v.id === p.id)
  const target = p.ref ? w.nodes[p.ref] : undefined
  function save() {
    if (run(markAt(map.id, p.id, p))) close()
  }
  return (
    <Dialog title={existing ? 'Точка интереса' : 'Новая точка'} close={close}>
      <input
        aria-label="Подпись"
        data-first
        placeholder="Подпись"
        value={p.title}
        onChange={(e) => set({ ...p, title: e.target.value })}
      />
      <textarea
        aria-label="Подсказка мастеру"
        placeholder="Подсказка мастеру"
        value={p.hint}
        onChange={(e) => set({ ...p, hint: e.target.value })}
      />
      <select
        aria-label="Привязать материал или зону"
        value={p.ref ?? ''}
        onChange={(e) => set({ ...p, ref: e.target.value || undefined })}
      >
        <option value="">Материал или зона обзора</option>
        {Object.values(w.nodes)
          .filter((n) => n.kind === 'material' || (n.kind === 'zone' && n.id !== map.zone))
          .map((n) => (
            <option value={n.id} key={n.id}>
              {n.kind === 'material' ? 'Запись' : 'Зона'} · {nameOf(n)}
            </option>
          ))}
      </select>
      {target && (
        <NodeButton
          n={target}
          choose={(id) => {
            select(id)
            save()
          }}
        />
      )}
      <label className="row">
        <input type="checkbox" checked={p.seen} onChange={(e) => set({ ...p, seen: e.target.checked })} />
        Осмотрено
      </label>
      <div className="row">
        <Btn title="Сохранить точку" className="primary" onClick={save}>
          <Check />
          Сохранить
        </Btn>
        {existing && (
          <Btn
            title="Снять точку"
            onClick={() => {
              run(markAt(map.id, p.id))
              close()
            }}
          >
            <Trash2 />
            Снять
          </Btn>
        )}
      </div>
    </Dialog>
  )
}

export function GateDialog({ initial, zone, close }: { initial: Gate; zone: string; close: () => void }) {
  const [g, set] = useState(initial),
    w = world()
  const [members, choose] = useState<string[]>([])
  const existing = !!w.edges[g.id]
  const others = Object.values(w.nodes).filter((v): v is Of<'zone'> => v.kind === 'zone' && v.id !== zone)
  const creatures = Object.values(w.edges)
    .filter((e) => e.kind === 'located' && e.b === zone && w.nodes[e.a].kind === 'creature')
    .map((e) => w.nodes[e.a])
  const to = opposite(g, zone),
    end = gateEnd(g, to),
    target = w.nodes[to]
  return (
    <Dialog title={existing ? 'Проход между зонами' : 'Новый проход'} close={close}>
      <label>
        Куда ведёт
        <select
          disabled={existing}
          value={to}
          onChange={(e) => set({ ...g, b: e.target.value, to: { x: 0.5, y: 0.5 } })}
        >
          {others.map((v) => (
            <option value={v.id} key={v.id}>
              {nameOf(v)}
            </option>
          ))}
        </select>
      </label>
      {target?.kind === 'zone' && (
        <div className="row">
          {(['x', 'y'] as const).map((k) => (
            <label key={k} className="grow">
              Клетка {k.toUpperCase()}
              <input
                type="number"
                min={1}
                max={k === 'x' ? target.cols : target.rows}
                value={Math.floor(end[k]) + 1}
                onChange={(e) =>
                  set({ ...g, [g.a === zone ? 'to' : 'from']: { ...end, [k]: +e.target.value - 0.5 } })
                }
              />
            </label>
          ))}
        </div>
      )}
      <div className="row wrap">
        {(['discovered', 'open', 'show'] as const).map((k, i) => (
          <label key={k} className="row">
            <input type="checkbox" checked={g[k]} onChange={(e) => set({ ...g, [k]: e.target.checked })} />
            {['Обнаружен', 'Доступен', 'Показывать'][i]}
          </label>
        ))}
      </div>
      <div className="row">
        <Btn
          title="Сохранить проход"
          className="primary"
          onClick={() => {
            if (run(gate(g.id, g))) close()
          }}
        >
          Сохранить
        </Btn>
        {existing && (
          <Btn
            title="Убрать проход"
            onClick={() => {
              run(gate(g.id))
              close()
            }}
          >
            <Trash2 />
          </Btn>
        )}
      </div>
      {existing && g.open && (
        <>
          <strong>Кто проходит</strong>
          {!creatures.length && <p>В этой зоне нет существ.</p>}
          {creatures.map((n) => (
            <label className="row" key={n.id}>
              <input
                type="checkbox"
                checked={members.includes(n.id)}
                onChange={(e) =>
                  choose(e.target.checked ? [...members, n.id] : members.filter((id) => id !== n.id))
                }
              />
              {nameOf(n)}
            </label>
          ))}
          <Btn
            title="Провести выбранных"
            disabled={!members.length}
            onClick={() => {
              if (
                run((w) => {
                  gate(g.id, g)(w)
                  return traverse(g.id, zone, members)(w)
                })
              )
                close()
            }}
          >
            <DoorOpen />
            Провести выбранных
          </Btn>
        </>
      )}
    </Dialog>
  )
}
export function newGate(zone: string, other: string, x: number, y: number): Gate {
  return {
    id: uid(),
    kind: 'gate',
    a: zone,
    b: other,
    from: { x, y },
    to: { x: 0.5, y: 0.5 },
    discovered: false,
    open: false,
    show: false,
  }
}
