import {
  block,
  field,
  byKey,
  isResource,
  identity,
  definition,
  node,
  nameOf,
  validId,
  uid,
  ensure,
} from '../../object-cards/core.mjs'
import { blank, checkDocument, objectRef, occurrences, visit, equal, schema } from './document.mjs'

const component = 'gms-scenario-v1'
const content = (n) => n?.blocks.find((b) => b.defId === component)
const value = (b) => byKey(b, 'references')
const summary = (n) => byKey(identity(n), 'summary')
const category = 'none'
const meta = { origin: 'gms.scenario' }

// The world indexes native references. The document stores only the occurrence
// key at their positions. Do not put facts or a title fallback in the canvas.
function write(b, doc) {
  const copy = structuredClone(checkDocument(doc)),
    links = []
  visit(copy, (n) => {
    if (n.type !== 'mention' || !objectRef(n.attrs)) return
    const { id, kind, target, label, view } = n.attrs
    links.push({ kind: 'node', id, target, label, view, icon: true, fallback: '', role: kind })
    n.attrs = { id }
  })
  b.scenario = { version: 1, doc: copy }
  value(b).value = links.length ? links : ['']
}

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freeze(item)
    Object.freeze(value)
  }
  return value
}
const cache = new WeakMap()
export function readCanvas(n) {
  const b = content(n)
  ensure(b?.scenario?.version === 1 && n.secret, 'Неизвестная версия или доступ к полотну')
  if (Object.isFrozen(b) && cache.has(b)) return cache.get(b)
  const doc = structuredClone(b.scenario.doc)
  const refs = value(b).value
  const links = new Map(refs.filter((x) => x.kind === 'node').map((r) => [r.id, r]))
  ensure(
    links.size === refs.length || (refs.length === 1 && refs[0] === ''),
    'Неверный индекс ссылок',
  )
  visit(doc, (n) => {
    if (n.type !== 'mention') return
    const a = n.attrs
    if (['media', 'map'].includes(a.kind)) return
    const ref = links.get(a.id)
    ensure(
      Object.keys(a).length === 1 && ref && ['scene', 'node'].includes(ref.role) && !ref.fallback,
      'Ссылка повреждена',
    )
    n.attrs = { id: ref.id, kind: ref.role, target: ref.target, label: ref.label, view: ref.view }
    links.delete(a.id)
  })
  ensure(!links.size, 'Лишняя ссылка')
  checkDocument(doc)
  if (Object.isFrozen(b)) cache.set(b, freeze(doc))
  return doc
}

export function validateCanvases(store) {
  for (const n of store.values('nodes')) if (content(n)) readCanvas(n)
}

export function scenarioWorld(
  store,
  {
    canRead = () => true,
    canWrite = () => true,
    canRemove = () => true,
    canProject = () => false,
    resources,
    navigate,
    categoryId = category,
  } = {},
) {
  const get = (id) => store.resolve(id, canRead)
  const available = (id) => {
    const n = get(id)
    ensure(n, 'Цель недоступна')
    return n
  }
  const requireWrite = (id, action) => {
    ensure(!store.readOnly && canWrite(id, action), 'Нет права на изменение')
    if (id) available(id)
  }
  function makeNode(name) {
    ensure(typeof name === 'string' && name.trim(), 'Укажите имя')
    const n = node(name.trim(), categoryId)
    n.secret = true
    return n
  }
  function create(title, doc = blank()) {
    requireWrite(null, 'scenario.create')
    const n = makeNode(title)
    const b = block('Полотно', [field('Упоминания', 'rich', [''], 'references')])
    b.defId = component
    b.role = component
    const def = definition(b, store.registry)
    write(b, doc)
    n.blocks.push(b)
    for (const ref of occurrences(doc)) ensure(resolve(ref), 'Цель недоступна')
    store.transact(
      'scenario.create',
      (tx) => {
        if (!store.get('definitions', component)) tx.put('definitions', def)
        tx.put('nodes', n)
      },
      meta,
    )
    return n.id
  }
  function duplicate(id) {
    const doc = structuredClone(read(id))
    visit(doc, (n) => {
      if (n.type === 'piece' || n.type === 'mention') n.attrs.id = uid()
    })
    return create(nameOf(available(id)) + ' · копия', doc)
  }
  function remove(id) {
    requireWrite(id, 'scenario.delete')
    read(id)
    ensure(list().filter((i) => i.kind === 'scene').length > 1, 'Оставьте хотя бы одно полотно')
    store.transact('scenario.delete', (tx) => tx.remove('nodes', id), meta)
  }
  function inspect(n) {
    return {
      id: n.id,
      kind: content(n) ? 'scene' : 'node',
      name: nameOf(n),
      summary: summary(n).value,
      resources: n.blocks
        .filter(isResource)
        .map((b) => ({
          block: b.id,
          label: b.label,
          value: byKey(b, 'hp').value,
          max: byKey(b, 'max').value,
        })),
    }
  }
  function list() {
    return [...store.values('nodes').filter(canRead).map(inspect), ...(resources?.list() ?? [])]
  }
  function resolve({ kind, target }) {
    if (!validId(target) || !['node', 'scene', 'media', 'map'].includes(kind)) return
    if (['map', 'media'].includes(kind)) return resources?.resolve(kind, target)
    const n = get(target)
    if (n && (content(n) ? kind === 'scene' : kind === 'node')) return inspect(n)
  }
  function update(id, changes, expected) {
    requireWrite(id, 'scenario.fact')
    const n = available(id)
    ensure(changes && Object.keys(changes).every((k) => k === 'name' || k === 'summary'))
    for (const [k, v] of Object.entries(changes)) {
      ensure(typeof v === 'string' && (k !== 'name' || v.trim()), 'Укажите имя')
      if (expected)
        ensure(inspect(n)[k] === expected[k], 'Поле уже изменилось. Откройте карточку заново')
    }
    return store.transact(
      'scenario.fact',
      (tx) => {
        const b = identity(tx.edit('nodes', id))
        for (const [key, v] of Object.entries(changes))
          byKey(b, key).value = key === 'name' ? v.trim() : v
      },
      meta,
    )
  }
  function read(id) {
    return readCanvas(available(id))
  }

  // A transaction is synchronous. Pass its steps to other views only while
  // Store is notifying them about this commit, never persist DOM or steps.
  let applying
  function commit(id, expected, doc, { add, remove, command, steps, origin, undoId } = {}) {
    requireWrite(id, command)
    const current = read(id)
    ensure(
      current === expected || equal(current, expected),
      'Полотно изменилось. Черновик сохранён отдельно',
    )
    const old = new Map(occurrences(current).map((r) => [r.id, r]))
    const refs = occurrences(doc)
    if (add) {
      requireWrite(null, 'scenario.createLinked')
      ensure(
        !store.get('nodes', add.id) && refs.some((r) => r.target === add.id && r.kind === 'node'),
      )
    }
    for (const r of refs) {
      if (equal(old.get(r.id), r)) continue
      ensure(
        (r.target === add?.id && r.kind === 'node') || resolve(r),
        'Цель недоступна. Выберите другую',
      )
    }
    if (remove) requireWrite(remove, 'scenario.undoCreate')
    applying = { origin, steps }
    try {
      // A host can protect physical deletion (Map 26.1.0). Core alone
      // may reverse its exact latest transaction. Never pop a peer's frame.
      if (remove && undoId && store.journal.at(-1)?.transactionId === undoId && store.can('data'))
        return store.undo('data')
      return store.transact(
        command,
        (tx) => {
          if (add) tx.put('nodes', add)
          write(content(tx.edit('nodes', id)), doc)
          if (remove) tx.remove('nodes', remove)
        },
        meta,
      )
    } finally {
      applying = undefined
    }
  }
  function removable(created, id, after) {
    if (!created || created !== get(created.id) || !canRemove(created.id)) return false
    const users = store.reverse.get(created.id) ?? []
    return (
      ![...users].some((user) => user !== id) &&
      !occurrences(after).some((a) => a.target === created.id)
    )
  }
  function project(id) {
    // Never expose a document, an alias, a resource, or a private fragment.
    const paragraphs = []
    for (const p of read(id).content) {
      if (p.attrs.shared && canProject(id, p.attrs.id)) {
        const block = schema.nodeFromJSON(p)
        paragraphs.push(
          block.textBetween(0, block.content.size, '\n', (n) =>
            n.type.name === 'hardBreak' ? '\n' : '',
          ),
        )
      }
    }
    return { text: paragraphs.join('\n\n') }
  }
  return {
    create,
    duplicate,
    remove,
    read,
    resolve,
    list,
    update,
    project,
    title: (id) => nameOf(available(id)),
    mayEdit: (id) => !!get(id) && !store.readOnly && canWrite(id, 'scenario.edit'),
    open(ref, action = ref.kind) {
      const item = resolve(ref)
      ensure(item && typeof navigate === 'function', 'Переход недоступен')
      return navigate({ kind: action, id: item.id })
    },
    subscribe(fn) {
      const off = store.subscribe(null, (e) =>
        fn({
          ids: e.targetIds,
          command: e.commandType,
          transactionId: e.transactionId,
          ...applying,
        }),
      )
      const other = resources?.subscribe?.(() => fn({ ids: [], command: 'resources.changed' }))
      return () => {
        off()
        other?.()
      }
    },
    edit(id) {
      read(id)
      return session(id, { read, commit, makeNode, removable, get })
    },
  }
}

// Restore just the affected fragments. Other editors may have changed an
// unrelated paragraph group or a fact even after this gesture completed.
function rebase(current, from, to) {
  if (equal(current, from)) return to
  const key = (p) => p.attrs.id
  const lookup = (doc) => new Map(doc.content.map((p) => [key(p), p]))
  const a = lookup(from),
    b = lookup(to),
    now = lookup(current)
  const touched = new Set([...a.keys(), ...b.keys()].filter((k) => !equal(a.get(k), b.get(k))))
  for (const k of touched)
    ensure(equal(now.get(k), a.get(k)), 'Этот фрагмент изменился в другом редакторе')
  const structure = !equal([...a.keys()], [...b.keys()])
  if (structure) ensure(equal([...a.keys()], [...now.keys()]), 'Изменился порядок фрагментов')
  const order = structure ? b : now
  return {
    type: 'doc',
    content: [...order.keys()].map((k) => (touched.has(k) ? b.get(k) : now.get(k))),
  }
}

function session(id, world) {
  const undo = [],
    redo = [],
    origin = uid()
  let base = world.read(id)
  function apply(
    next,
    { created, command = 'scenario.edit', steps, before, after, typing = false } = {},
  ) {
    const previous = base
    if (equal(previous, next)) return
    const event = world.commit(id, base, next, { add: created, command, steps, origin })
    base = world.read(id)
    const last = undo.at(-1),
      time = Date.now()
    if (
      typing &&
      last?.typing &&
      last.to === previous &&
      time - last.time < 700 &&
      equal(before, last.after)
    )
      Object.assign(last, { to: base, after, time })
    else
      undo.push({
        transactionId: event?.transactionId,
        from: previous,
        to: base,
        created: created && world.get(created.id),
        before,
        after,
        time,
        typing,
      })
    if (undo.length > 100) undo.shift()
    redo.length = 0
  }
  function travel(forward = false) {
    const source = forward ? redo : undo,
      entry = source.at(-1)
    ensure(entry, forward ? 'Нечего повторить' : 'Нечего отменить')
    const { from, to, created } = entry
    const current = world.read(id)
    const doc = rebase(current, forward ? from : to, forward ? to : from)
    const remove = !forward && world.removable(created, id, doc) ? created.id : undefined
    const add = forward && entry.removed ? created : undefined
    const event = world.commit(id, current, doc, {
      origin,
      add,
      remove,
      undoId: entry.transactionId,
      command: forward ? 'scenario.redo' : 'scenario.undo',
    })
    base = world.read(id)
    if (add) {
      entry.created = world.get(add.id)
      entry.transactionId = event.transactionId
    }
    if (!forward) entry.removed = !!remove
    entry.typing = false
    source.pop()
    ;(forward ? undo : redo).push(entry)
    return {
      selection: forward ? entry.after : entry.before,
      kept: !!created && !forward && !remove,
    }
  }
  return {
    origin,
    apply,
    travel,
    newNode: world.makeNode,
    get doc() {
      return base
    },
    get canUndo() {
      return !!undo.length
    },
    get canRedo() {
      return !!redo.length
    },
    sync() {
      return (base = world.read(id))
    },
  }
}
