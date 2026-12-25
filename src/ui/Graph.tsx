import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  Folder,
  Link2,
  Network,
  Plus,
  Unlink,
  X,
} from 'lucide-react'
import { type Entry, uid, keys, nameOf, type Relation } from '../world/model'
import { treeAdd, treeOrder, link, unlink } from '../world/commands'
import { edgeLabel, opposite, islands } from '../world/queries'
import { world, useDesk, select, dropped, accept, run } from '../app/store'
import { Creator, NameForm, Dialog, Btn, Picker, NodeButton, Empty, Field } from './elements'

export function Tree() {
  const { ui } = useDesk()
  const w = world()
  const [fold, setFold] = useState<string[]>([])
  const [dialog, set] = useState<{ mode: 'group' | 'link' | 'create'; parent?: string }>()
  const close = () => set(undefined)
  function linkHere(target: string, parent?: string) {
    run(treeAdd({ id: uid(), target, parent, title: '' }))
  }
  function tools(parent?: string) {
    return (
      <>
        <Btn title="Создать в ветви" onClick={() => set({ mode: 'create', parent })}>
          <Plus />
        </Btn>
        <Btn title="Новая ветвь" onClick={() => set({ mode: 'group', parent })}>
          <FolderPlus />
        </Btn>
        <Btn title="Добавить ссылку" onClick={() => set({ mode: 'link', parent })}>
          <Link2 />
        </Btn>
      </>
    )
  }
  function entries(parent?: string): React.ReactNode {
    const rows = w.tree.filter((e) => e.parent === parent)
    return rows.map((e: Entry, i) => {
      const hidden = fold.includes(e.id)
      return (
        <div
          key={e.id}
          className="branch"
          onDragOver={accept}
          onDrop={(ev) => {
            const n = dropped(ev)
            if (n) linkHere(n.id, e.target ? parent : e.id)
          }}
        >
          <div className={'row listed ' + (e.target && ui.selected === e.target ? 'selected' : '')}>
            {e.target ? (
              <NodeButton n={w.nodes[e.target]} />
            ) : (
              <Btn
                className="grow cut"
                title={e.title}
                onClick={() => setFold(hidden ? fold.filter((x) => x !== e.id) : [...fold, e.id])}
              >
                {hidden ? <ChevronRight /> : <ChevronDown />}
                <Folder />
                {e.title}
              </Btn>
            )}
            <div className="row row-actions">
              {!e.target && tools(e.id)}
              <Btn title="Выше" disabled={i === 0} onClick={() => run(treeOrder(e.id, -1))}>
                <ArrowUp />
              </Btn>
              <Btn title="Ниже" disabled={i === rows.length - 1} onClick={() => run(treeOrder(e.id, 1))}>
                <ArrowDown />
              </Btn>
              <Btn
                title={e.target ? 'Снять ссылку' : 'Убрать ветвь со ссылками'}
                onClick={() => run(treeOrder(e.id, 0))}
              >
                <X />
              </Btn>
            </div>
          </div>
          {!e.target && !hidden && entries(e.id)}
        </div>
      )
    })
  }
  return (
    <div
      className="scroll pad"
      onDragOver={accept}
      onDrop={(e) => {
        const n = dropped(e)
        if (n) linkHere(n.id)
      }}
    >
      <div className="row bar">
        <strong className="grow">Корень</strong>
        {tools()}
      </div>
      {entries()}
      {!w.tree.length && (
        <Empty title="Начните с ветви или ссылки">
          <span>Можно перетащить узел из Библиотеки.</span>
        </Empty>
      )}
      {dialog?.mode === 'group' && (
        <Dialog title="Новая ветвь" close={close}>
          <NameForm
            placeholder="Название ветви"
            submit={(title) => {
              run(treeAdd({ id: uid(), title, parent: dialog.parent }))
              close()
            }}
          />
        </Dialog>
      )}
      {dialog?.mode === 'link' && (
        <Picker close={close} choose={(target) => linkHere(target, dialog.parent)} />
      )}
      {dialog?.mode === 'create' && (
        <Creator
          allow={keys.filter((k) => k !== 'image')}
          close={close}
          options={{ tree: { parent: dialog.parent } }}
        />
      )}
    </div>
  )
}
function Relationship({ e }: { e: Relation }) {
  const change = (data: Partial<Relation>) => run(link(e.a, e.b, e.id, data))
  return (
    <div className="row wrap">
      <Field label="Роль" className="grow" value={e.role} save={(role) => change({ role })} />
      <Btn title="Направление" onClick={() => change({ mutual: !e.mutual })}>
        {e.mutual ? 'Взаимная' : 'Направленная'}
      </Btn>
      <Btn title="Состояние связи" onClick={() => change({ planned: !e.planned })}>
        {e.planned ? 'План' : 'Текущая'}
      </Btn>
      <Btn title="Разорвать связь" onClick={() => run(unlink(e.id))}>
        <Unlink />
      </Btn>
    </div>
  )
}
export function Web() {
  const { ui } = useDesk(),
    w = world()
  const [groups, setGroups] = useState(false),
    [pick, setPick] = useState<'root' | 'link'>()
  const n = w.nodes[ui.selected ?? '']
  const choose = (id: string) => {
    select(id)
    setGroups(false)
  }
  return (
    <div className="scroll pad">
      <div className="row wrap bar">
        <Btn title="Выбрать центр" onClick={() => setPick('root')}>
          Выбрать узел
        </Btn>
        <Btn
          title="Острова текущих связей"
          className={groups ? 'active' : ''}
          onClick={() => setGroups(!groups)}
        >
          Острова
        </Btn>
      </div>
      {groups ? (
        islands(w).map((group) => (
          <section key={group.nodes[0]} className="slice">
            <p>
              Узлы · {group.nodes.length}　Связи · {group.count}
            </p>
            <div className="row wrap">
              {group.nodes.map((id) => (
                <NodeButton key={id} n={w.nodes[id]} choose={choose} />
              ))}
            </div>
          </section>
        ))
      ) : n ? (
        <>
          <div className="row">
            <h2 className="grow">{nameOf(n)}</h2>
            <Btn title="Новая связь" onClick={() => setPick('link')}>
              <Plus />
              Связь
            </Btn>
          </div>
          {Object.values(w.edges)
            .filter((e) => e.a === n.id || e.b === n.id)
            .map((e) => (
              <section key={e.id} className="slice">
                <div className="row wrap">
                  <b>
                    {e.kind === 'gate' || (e.kind === 'relation' && e.mutual)
                      ? '↔'
                      : e.a === n.id
                        ? '→'
                        : '←'}
                  </b>
                  {edgeLabel(e, n.id)}
                  <NodeButton n={w.nodes[opposite(e, n.id)]} />
                </div>
                {e.kind === 'relation' && <Relationship e={e} />}
              </section>
            ))}
        </>
      ) : (
        <Empty title="Выберите узел" icon={Network} />
      )}
      {pick && (
        <Picker
          filter={(v) => pick === 'root' || v.id !== n?.id}
          close={() => setPick(undefined)}
          choose={(id) => {
            if (pick === 'root') choose(id)
            else run(link(n.id, id, uid()))
          }}
        />
      )}
    </div>
  )
}
