import { useState, useRef, useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X, Plus, Check, Trash2, ChevronRight, Pencil } from 'lucide-react'
import { uid, type Book } from '../data/model'
import {
  included,
  trail,
  byId,
  fold,
  format,
  kinds,
  missing,
  pathOf,
  fields,
  groups,
  type Folder,
  type Rule,
  type Shelf,
  type Tag,
  type Category,
} from '../data/catalog'
import { organize } from '../engine/commands'
import { folderImpact, consequences, type ResourceEdit } from '../engine/resources'
import { useDesk } from '../engine/session'
import { Btn } from './parts'
import { Routing } from './library'

type Close = { close: () => void }
export function Sheet({
  title,
  close,
  children,
  wide = false,
  inline = false,
}: Close & { title: string; children: ReactNode; wide?: boolean; inline?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { toast } = useDesk()
  useEffect(() => {
    if (inline) return
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [inline])
  if (inline)
    return (
      <div className="stack">
        <b>{title}</b>
        {children}
      </div>
    )
  return createPortal(
    <dialog
      className={'amSheet ' + (wide ? 'amWide' : '')}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        close()
      }}
      onClick={(e) => {
        e.stopPropagation()
        if (e.target === ref.current) close()
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
    >
      <header>
        <h2>{title}</h2>
        <Btn title="Закрыть" icon={X} onClick={close} />
      </header>
      <div className="form stack">{children}</div>
      {toast && (
        <div className="modalToast" role="status">
          {toast}
        </div>
      )}
    </dialog>,
    document.body,
  )
}
export function FolderSelect({
  value,
  set,
  exclude,
}: {
  value: string
  set: (v: string) => void
  exclude?: string
}) {
  const {
    world: { catalog: c },
  } = useDesk()
  return (
    <select aria-label="Папка назначения" value={value} onChange={(e) => set(e.target.value)}>
      <option value="">Корень проекта</option>
      {c.folders
        .filter((f) => !trail(c, f.id).some((x) => x.id === exclude))
        .map((f) => (
          <option key={f.id} value={f.id}>
            {pathOf(c, f.id)}
          </option>
        ))}
    </select>
  )
}
function Remove({ kind, id, close }: Close & { kind: 'folder' | 'category' | 'tag'; id: string }) {
  const ctx = useDesk(),
    { b } = ctx
  const [dest, choose] = useState(byId(b.world.catalog.folders, id)?.parent ?? '')
  const [armed, arm] = useState(false)
  if (!armed)
    return (
      <Btn icon={Trash2} className="danger" onClick={() => arm(true)}>
        Удалить
      </Btn>
    )
  if (kind === 'folder') {
    const impact = folderImpact(ctx, id),
      keep = folderImpact(ctx, id, true)
    async function remove(destination?: string) {
      if ((await organize(b, { id: 'folder.remove', key: id, destination })).status === 'ok') close()
    }
    return (
      <div className="stack">
        <b>
          Подпапок · {impact.folders.length - 1} · ресурсов · {impact.files.length}
        </b>
        <small>
          При удалении дерева исчезнут все вложенные файлы и папки. Можно отменить одним шагом.
        </small>
        {!!impact.views.length && (
          <small>Проверьте фильтры · {impact.views.map((x) => x.name).join(', ')}</small>
        )}
        {impact.blocked.length > 0 && (
          <small>Удаление заблокировано · {impact.blocked.join(', ')}</small>
        )}
        <Btn className="danger" disabled={!!impact.blocked.length} onClick={() => remove()}>
          Удалить с содержимым
        </Btn>
        {keep.blocked.length ? (
          <small>Для переноса снимите связи папки · {keep.blocked.join(', ')}</small>
        ) : (
          <>
            <small>Сохранить вложенные папки и файлы, перенести их в</small>
            <FolderSelect value={dest} set={choose} exclude={id} />
            <Btn onClick={() => remove(dest)}>Перенести и удалить папку</Btn>
          </>
        )}
        <Btn onClick={() => arm(false)}>Отмена</Btn>
      </div>
    )
  }
  const { files, views, ids } = consequences(b, kind, id)
  return (
    <div className="stack">
      <div>
        Затронуто ресурсов · {files.length}. Будут сняты теги ({ids.length}). Файлы останутся.
      </div>
      {!!views.length && <small>Потребуют замены условия · {views.map((x) => x.name).join(', ')}</small>}
      <Btn
        className="danger"
        onClick={async () => {
          if ((await organize(b, { id: 'definition.delete', kind, key: id })).status === 'ok') close()
        }}
      >
        Подтвердить удаление
      </Btn>
    </div>
  )
}
export function FolderForm({
  ids,
  folder,
  at,
  close,
}: Close & { ids?: string[]; folder?: Folder; at: string }) {
  const { b } = useDesk()
  const [parent, set] = useState(folder?.parent ?? at),
    [name, write] = useState(folder?.name || '')
  return (
    <Sheet
      inline={!!ids}
      title={ids ? 'Переместить · ' + ids.length : folder ? 'Свойства папки' : 'Новая папка'}
      close={close}
    >
      {!ids && (
        <input autoFocus placeholder="Имя папки" value={name} onChange={(e) => write(e.target.value)} />
      )}
      <FolderSelect value={parent} set={set} exclude={folder?.id} />
      {folder && <Routing folder={folder.id} />}
      <Btn
        className="accent"
        disabled={!ids && !name.trim()}
        onClick={async () => {
          const edit: ResourceEdit = ids
            ? { id: 'asset.move', ids, parent }
            : {
                id: 'folder.save',
                folder: { id: folder?.id || uid(), parent, name: name.trim() },
                create: !folder,
              }
          if ((await organize(b, edit)).status === 'ok') close()
        }}
      >
        {ids ? 'Переместить' : 'Сохранить'}
      </Btn>
      {folder && <Remove id={folder.id} kind="folder" close={close} />}
    </Sheet>
  )
}

export function TagPicker({
  selected,
  apply,
}: {
  selected: string[]
  apply: (tag: Tag, remove: boolean, create: boolean, category?: Category) => Promise<boolean>
}) {
  const {
    world: { catalog: c },
  } = useDesk()
  const [q, write] = useState(''),
    [category, choose] = useState(c.categories[0]?.id || ''),
    [name, set] = useState('')
  const found = c.tags.filter((t) => fold(t.name).includes(fold(q)))
  return (
    <>
      <input
        autoFocus
        placeholder="Найти или создать тег"
        value={q}
        onChange={(e) => write(e.target.value)}
      />
      <div className="row wrap">
        {found.map((t) => {
          const cat = byId(c.categories, t.category)!
          return (
            <Btn
              key={t.id}
              aria-pressed={selected.includes(t.id)}
              icon={selected.includes(t.id) ? Check : Plus}
              onClick={() => apply(t, selected.includes(t.id), false)}
            >
              {t.name} <small style={{ color: cat.color }}>{cat.name}</small>
            </Btn>
          )
        })}
      </div>
      {fold(q) && (
        <>
          <select
            aria-label="Категория нового тега"
            value={category}
            onChange={(e) => choose(e.target.value)}
          >
            {c.categories.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name}
              </option>
            ))}
            <option value="">＋ Создать категорию</option>
          </select>
          {!category && (
            <input
              placeholder="Имя новой категории"
              value={name}
              onChange={(e) => set(e.target.value)}
            />
          )}
          <Btn
            className="accent"
            disabled={
              (!category && !fold(name)) ||
              found.some((t) => fold(t.name) === fold(q) && t.category === category)
            }
            onClick={async () => {
              const id = category || uid()
              if (
                await apply(
                  { id: uid(), name: q.trim(), category: id },
                  false,
                  true,
                  category ? undefined : { id, name: name.trim(), color: '#8dd6b0' },
                )
              ) {
                write('')
                choose(id)
                set('')
              }
            }}
          >
            Создать и назначить «{q.trim()}»
          </Btn>
        </>
      )}
    </>
  )
}
export function Definitions({
  ids,
  close,
  inline = false,
}: Close & { ids: string[]; inline?: boolean }) {
  const {
    b,
    world: { catalog: c, assets },
  } = useDesk()
  const [edit, set] = useState<Tag | Category>(),
    [create, creating] = useState(false)
  function start(x: Tag | Category, fresh = false) {
    set(x)
    creating(fresh)
  }
  const selected = c.tags
    .filter((t) => ids.every((id) => byId(assets, id)?.tags?.includes(t.id)))
    .map((t) => t.id)
  if (edit) {
    const tag = 'category' in edit
    return (
      <Sheet inline={inline} title={tag ? 'Тег' : 'Категория'} close={() => set(undefined)}>
        <input
          autoFocus
          aria-label="Название"
          value={edit.name}
          onChange={(e) => set({ ...edit, name: e.target.value })}
        />
        {tag && (
          <div className="row">
            <input
              type="color"
              aria-label="Цвет тега"
              value={edit.color ?? byId(c.categories, edit.category)?.color ?? '#ecc087'}
              onChange={(e) => set({ ...edit, color: e.target.value })}
            />
            <Btn onClick={() => set({ ...edit, color: undefined })}>Цвет категории</Btn>
          </div>
        )}
        {tag ? (
          <select
            aria-label="Категория"
            value={edit.category}
            onChange={(e) => set({ ...edit, category: e.target.value })}
          >
            {c.categories.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="color"
            aria-label="Цвет"
            value={edit.color}
            onChange={(e) => set({ ...edit, color: e.target.value })}
          />
        )}
        <Btn
          className="accent"
          disabled={!fold(edit.name)}
          onClick={async () => {
            const name = edit.name.trim()
            if (
              (
                await organize(
                  b,
                  tag
                    ? { id: 'tag.save', tag: { ...edit, name }, create }
                    : { id: 'category.save', category: { ...edit, name }, create },
                )
              ).status === 'ok'
            )
              set(undefined)
          }}
        >
          Сохранить
        </Btn>
        {inline && <Btn onClick={() => set(undefined)}>Назад</Btn>}
        {!create && <Remove kind={tag ? 'tag' : 'category'} id={edit.id} close={() => set(undefined)} />}
      </Sheet>
    )
  }
  return (
    <Sheet
      inline={inline}
      title={ids.length ? 'Теги выделения · ' + ids.length : 'Категории и теги'}
      close={close}
    >
      {!!ids.length && (
        <>
          <TagPicker
            selected={selected}
            apply={async (tag, remove, create, category) =>
              (await organize(b, { id: 'asset.tag', tag, remove, create, category, ids })).status ===
              'ok'
            }
          />
          <small>Галочка означает, что тег есть у всех выделенных. Нажмите ещё раз, чтобы снять.</small>
        </>
      )}
      <Btn
        icon={Plus}
        className="subtle"
        onClick={() => start({ id: uid(), name: '', color: '#ecc087' }, true)}
      >
        Новая категория
      </Btn>
      {c.categories.map((cat) => (
        <div key={cat.id}>
          <div className="row">
            <Btn
              className="grow start"
              style={{ color: cat.color }}
              icon={Pencil}
              onClick={() => start(cat)}
            >
              {cat.name}
            </Btn>
            <Btn icon={Plus} onClick={() => start({ id: uid(), name: '', category: cat.id }, true)}>
              Тег
            </Btn>
          </div>
          <div className="row wrap">
            {c.tags
              .filter((t) => t.category === cat.id)
              .map((t) => (
                <Btn
                  key={t.id}
                  style={{ color: t.color ?? cat.color }}
                  icon={Pencil}
                  onClick={() => start(t)}
                >
                  {t.name}
                </Btn>
              ))}
          </div>
        </div>
      ))}
    </Sheet>
  )
}
const labels = {
  tag: 'Тег',
  category: 'Категория',
  kind: 'Тип',
  format: 'Формат',
  name: 'Название содержит',
  folder: 'Папка',
}
const groupLabels = {
  flat: 'Без группировки',
  tags: 'Категории → теги',
  types: 'Типы → форматы',
  folders: 'Папки',
  rules: 'Условия фильтра',
}
function values(b: Book, field: Rule['field']): [string, string][] {
  const { catalog: c, assets } = b.world
  switch (field) {
    case 'kind':
      return Object.entries(kinds)
    case 'folder':
      return [['', 'Корень'], ...c.folders.map((f): [string, string] => [f.id, pathOf(c, f.id)])]
    case 'category':
      return c.categories.map((x) => [x.id, x.name])
    case 'tag':
      return c.tags.map((t) => [t.id, byId(c.categories, t.category)!.name + ' / ' + t.name])
    case 'format':
      return [...new Set(assets.map(format))].map((f) => [f, f])
    default:
      return []
  }
}
export function ShelfForm({
  shelf,
  close,
  activate,
}: Close & { shelf: Shelf; activate: (id: string) => void }) {
  const { b } = useDesk()
  const [s, set] = useState(shelf)
  const fresh = (): Rule => ({ field: 'name', value: '' })
  function update(i: number, j: number, r?: Rule) {
    const rules = s.rules.map((row) => row.slice())
    if (r) rules[i][j] = r
    else rules[i].splice(j, 1)
    set({ ...s, rules: rules.filter((row) => row.length) })
  }
  return (
    <Sheet title="Настроить вкладку" close={close}>
      <input
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        placeholder="Название вкладки"
        value={s.name}
        onChange={(e) => set({ ...s, name: e.target.value })}
      />
      <h4>Какие ресурсы включать</h4>
      {s.rules.map((row, i) => (
        <div key={i} className="stack">
          {i > 0 && <strong>ИЛИ</strong>}
          {row.map((r, j) => {
            const opts = values(b, r.field)
            return (
              <div className="row" key={j}>
                {!!j && <small>И</small>}
                <select
                  aria-label="Условие"
                  value={r.field}
                  onChange={(e) => {
                    const field = e.target.value as Rule['field']
                    update(i, j, { field, value: values(b, field)[0]?.[0] ?? '' })
                  }}
                >
                  {fields.map((k) => (
                    <option key={k} value={k}>
                      {labels[k]}
                    </option>
                  ))}
                </select>
                {r.field === 'name' ? (
                  <input
                    placeholder="Часть имени"
                    value={r.value}
                    onChange={(e) => update(i, j, { ...r, value: e.target.value })}
                  />
                ) : (
                  <select
                    aria-label="Значение"
                    value={r.value}
                    onChange={(e) => update(i, j, { ...r, value: e.target.value })}
                  >
                    {!opts.some(([id]) => id === r.value) && (
                      <option disabled value={r.value}>
                        Недоступно · замените
                      </option>
                    )}
                    {opts.map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}
                <Btn icon={X} title="Снять условие" onClick={() => update(i, j)} />
              </div>
            )
          })}
          <Btn icon={Plus} onClick={() => update(i, row.length, fresh())}>
            И
          </Btn>
        </div>
      ))}
      <Btn icon={Plus} className="subtle" onClick={() => set({ ...s, rules: [...s.rules, [fresh()]] })}>
        {s.rules.length ? 'ИЛИ' : 'Добавить условие'}
      </Btn>
      <b>Найдено · {b.world.assets.filter((a) => included(b.world.catalog, a, s.rules)).length}</b>
      <h4>Как организовать результаты</h4>
      {s.rules.length > 0 && s.group !== 'flat' && s.group !== 'rules' && (
        <label>
          <input
            type="checkbox"
            checked={!!s.byRule}
            onChange={() => set({ ...s, byRule: !s.byRule })}
          />{' '}
          Раздел для каждой группы условий
        </label>
      )}
      <select
        aria-label="Группировка"
        value={s.group}
        onChange={(e) => set({ ...s, group: e.target.value as Shelf['group'] })}
      >
        {groups.map((g) => (
          <option key={g} value={g}>
            {groupLabels[g]}
          </option>
        ))}
      </select>
      <Btn
        icon={ChevronRight}
        className="accent"
        disabled={
          !fold(s.name) ||
          s.rules
            .flat()
            .some((r) => missing(b.world.catalog, r) || (r.field !== 'folder' && !fold(r.value))) ||
          (s.group === 'rules' && !s.rules.length)
        }
        onClick={async () => {
          if (
            (
              await organize(b, {
                id: 'shelf.save',
                shelf: { ...s, name: s.name.trim(), closed: false },
              })
            ).status === 'ok'
          ) {
            activate(s.id)
            close()
          }
        }}
      >
        Применить
      </Btn>
    </Sheet>
  )
}
