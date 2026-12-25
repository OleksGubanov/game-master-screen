import {
  type Entity,
  type Kind,
  type World,
  type Relation,
  type Of,
  type Note,
  type Entry,
  type Session,
  uid,
  kinds,
  requireThat,
  nameOf,
  nodeOf,
  edgeOf,
  nodeSchema,
} from './model'
import { sessionOf } from './queries'
import type { Command } from './history'

function add(w: World, id: string, kind: Kind, title: string, role = ''): Entity {
  requireThat(!w.nodes[id], 'Такой объект уже есть')
  const base = { id, title, roles: role, tags: '', archived: false, fields: [], note: [] }
  switch (kind) {
    case 'material':
      return (w.nodes[id] = { ...base, kind, publicText: '', privateText: '' })
    case 'canvas':
      return (w.nodes[id] = { ...base, kind, blocks: [] })
    case 'creature':
      return (w.nodes[id] = { ...base, kind, hp: 10, maxHp: 10, conditions: '' })
    case 'item':
      return (w.nodes[id] = { ...base, kind, bag: false })
    case 'zone':
    case 'map': {
      const zone = kind === 'zone' ? id : uid(),
        map = kind === 'map' ? id : uid()
      w.nodes[zone] = {
        ...base,
        id: zone,
        kind: 'zone',
        cols: 30,
        rows: 20,
        grid: true,
        scale: 1.5,
        snap: true,
      }
      w.nodes[map] = { ...base, id: map, kind: 'map', zone, tokens: {}, marks: [], fog: [] }
      return w.nodes[id]
    }
    case 'image':
      return (w.nodes[id] = { ...base, kind, mime: 'image/png' })
    default:
      return (w.nodes[id] = { ...base, kind })
  }
}
type Creation = {
  canvas?: string
  tree?: { parent?: string }
  role?: string
  body?: string
  resource?: { mime: Of<'image'>['mime']; owner?: string }
}
export function create(id: string, kind: Kind, title: string, options: Creation = {}): Command {
  return (w) => {
    const n = add(w, id, kind, title, options.role)
    const ids = [id]
    if (options.body) n.note = [options.body]
    if (options.tree) treeAdd({ id: uid(), parent: options.tree.parent, title: '', target: id })(w)
    if (options.canvas) {
      insertBlock(options.canvas, id)(w)
      ids.push(options.canvas)
    }
    if (n.kind === 'image') {
      requireThat(options.resource, 'Выберите файл')
      n.mime = options.resource.mime
      const owner = options.resource.owner
      if (owner) {
        w.nodes[owner].image = id
        ids.push(owner)
      }
    }
    if (n.kind === 'map') ids.push(n.zone)
    if (n.kind === 'zone')
      ids.push(Object.values(w.nodes).find((v) => v.kind === 'map' && v.zone === id)!.id)
    return {
      label: 'Создание · ' + kinds[kind],
      ids,
      nature: options.tree || options.canvas ? 'plan' : undefined,
    }
  }
}

type Edit = Partial<Pick<Entity, 'title' | 'note' | 'tags' | 'roles' | 'archived' | 'image' | 'fields'>> &
  Partial<Pick<Of<'creature'>, 'conditions' | 'hp' | 'maxHp'>> &
  Partial<Pick<Of<'material'>, 'privateText' | 'publicText'>> & { bag?: boolean }
export function edit(id: string, values: Edit): Command {
  return (w) => {
    const node = w.nodes[id]
    requireThat(node, 'Узел недоступен')
    if (values.image) nodeOf(w, values.image, 'image')
    if (values.bag === false)
      requireThat(
        !Object.values(w.edges).some((e) => e.kind === 'located' && e.b === id),
        'Сначала освободите контейнер',
      )
    if (values.note)
      for (const p of values.note)
        if (typeof p !== 'string')
          requireThat(edgeOf(w, p.edge, 'relation').a === id, 'Упоминание недоступно')
    const result = nodeSchema.safeParse({ ...node, ...values })
    requireThat(result.success, 'Проверьте значение поля')
    let label = 'Изменение листа'
    if (values.title !== undefined) label = nameOf(node) + ' → ' + nameOf(result.data)
    if (values.hp !== undefined && node.kind === 'creature') label = 'HP · ' + node.hp + ' → ' + values.hp
    if (values.note) label = 'Текст заметки'
    if (values.archived !== undefined) label = values.archived ? 'В архив' : 'Из архива'
    for (const [key, v] of Object.entries(values))
      if (JSON.stringify(Reflect.get(node, key)) !== JSON.stringify(v)) Reflect.set(node, key, v)
    return { label, ids: [id] }
  }
}

export function insertBlock(canvas: string, target: string): Command {
  return (w) => {
    requireThat(canvas !== target && w.nodes[target], 'Нельзя вставить Полотно в себя')
    nodeOf(w, canvas, 'canvas').blocks.push({ id: uid(), target })
    return { label: 'Добавление блока', ids: [canvas, target], nature: 'plan' }
  }
}
function shift<T extends { id: string }>(rows: T[], id: string, delta: number) {
  const i = rows.findIndex((row) => row.id === id)
  requireThat(i >= 0, 'Запись уже снята')
  if (!delta) rows.splice(i, 1)
  else if (rows[i + delta]) [rows[i], rows[i + delta]] = [rows[i + delta], rows[i]]
}
export function blockOrder(canvas: string, id: string, delta: number): Command {
  return (w) => {
    const rows = nodeOf(w, canvas, 'canvas').blocks
    const target = rows.find((r) => r.id === id)!.target
    shift(rows, id, delta)
    return { label: delta ? 'Порядок блоков' : 'Снятие блока', ids: [canvas, target], nature: 'plan' }
  }
}
export function treeAdd(entry: Entry): Command {
  return (w) => {
    if (entry.parent)
      requireThat(
        w.tree.some((e) => e.id === entry.parent && !e.target),
        'Ветка недоступна',
      )
    if (entry.target) requireThat(w.nodes[entry.target], 'Узел недоступен')
    w.tree.push(entry)
    return {
      label: 'Дерево · ' + (entry.target ? 'новая ссылка' : entry.title),
      ids: entry.target ? [entry.target] : [],
      nature: 'plan',
    }
  }
}
export function treeOrder(id: string, delta: number): Command {
  return (w) => {
    const entry = w.tree.find((e) => e.id === id)!
    const rows = w.tree.filter((e) => e.parent === entry.parent)
    if (!delta) {
      const removed = new Set([id])
      const visit = (parent: string) => {
        for (const e of w.tree)
          if (e.parent === parent) {
            removed.add(e.id)
            visit(e.id)
          }
      }
      visit(id)
      w.tree = w.tree.filter((e) => !removed.has(e.id))
    } else {
      const other = rows[rows.indexOf(entry) + delta]
      if (other) {
        const a = w.tree.indexOf(entry),
          b = w.tree.indexOf(other)
        w.tree[a] = other
        w.tree[b] = entry
      }
    }
    return {
      label: delta ? 'Порядок ветвей' : 'Снятие из Дерева',
      ids: entry.target ? [entry.target] : [],
      nature: 'plan',
    }
  }
}

export function relation(w: World, a: string, b: string) {
  return Object.values(w.edges).find((e): e is Relation => e.kind === 'relation' && e.a === a && e.b === b)
}
export function link(
  a: string,
  b: string,
  edgeId: string,
  options?: Partial<Pick<Relation, 'planned' | 'mutual' | 'role'>>,
  note?: Note,
): Command {
  return (w) => {
    requireThat(a !== b && w.nodes[a] && w.nodes[b], 'Выберите другой узел')
    const current = w.edges[edgeId]
    if (current)
      requireThat(current.kind === 'relation' && current.a === a && current.b === b, 'Связь изменилась')
    const e: Relation = current ?? {
      id: edgeId,
      a,
      b,
      kind: 'relation',
      role: w.nodes[a].kind === 'group' ? 'Участник' : 'Упоминание',
      planned: false,
      mutual: false,
    }
    const role = options?.role?.trim() || e.role,
      mutual = options?.mutual ?? e.mutual
    requireThat(
      !Object.values(w.edges).some(
        (x) =>
          x.kind === 'relation' &&
          x.id !== edgeId &&
          x.role === role &&
          ((x.a === a && x.b === b) || (mutual && x.mutual && x.a === b && x.b === a)),
      ),
      'Такая связь уже есть',
    )
    if (!current) w.edges[edgeId] = e
    Object.assign(e, { role, mutual, planned: options?.planned ?? e.planned })
    if (note) edit(a, { note })(w)
    return { label: (e.planned ? 'План · ' : 'Связь · ') + role, ids: [a, b] }
  }
}
function removeLink(w: World, e: Relation) {
  const n = w.nodes[e.a]
  if (n.note.some((c) => typeof c !== 'string' && c.edge === e.id))
    n.note = n.note.map((c) => (typeof c !== 'string' && c.edge === e.id ? nameOf(w.nodes[e.b]) : c))
  delete w.edges[e.id]
}
export function unlink(id: string): Command {
  return (w) => {
    const e = edgeOf(w, id, 'relation')
    removeLink(w, e)
    return { label: 'Разрыв связи · ' + e.role, ids: [e.a, e.b] }
  }
}
export function deleteCanvas(id: string): Command {
  return (w) => {
    nodeOf(w, id, 'canvas')
    for (const e of Object.values(w.edges))
      if (e.kind === 'relation' && (e.a === id || e.b === id)) removeLink(w, e)
    for (const n of Object.values(w.nodes))
      if (n.kind === 'canvas' && n.blocks.some((b) => b.target === id))
        n.blocks = n.blocks.filter((b) => b.target !== id)
    w.tree = w.tree.filter((e) => e.target !== id)
    delete w.nodes[id]
    return { label: 'Удаление Полотна', ids: [id], nature: 'plan' }
  }
}

const statusLabels = { active: 'Продолжение', paused: 'Пауза', cancelled: 'Отмена', ended: 'Завершение' }
export function sessionChange(status: Session['status'], title?: string): Command {
  return (w) => {
    const current = sessionOf(w)
    if (!current) {
      requireThat(status === 'active', 'Сессия закрыта')
      w.sessions.push({
        id: uid(),
        number: w.sessions.length + 1,
        title: title?.trim() || 'Игровая встреча',
        status,
      })
    } else {
      requireThat(current.status !== status && title === undefined, 'Сессия уже открыта')
      current.status = status
    }
    return {
      label: (current ? statusLabels[status] : 'Начало') + ' сессии № ' + w.sessions.length,
      ids: [],
      boundary: true,
      nature: 'play',
    }
  }
}
export function fact(id: string, label: string, body?: string): Command {
  return (w) => {
    requireThat(sessionOf(w), 'Сначала начните сессию')
    if (body) create(id, 'material', body.slice(0, 55), { role: label, body })(w)
    requireThat(w.nodes[id], 'Выберите объект')
    return { label, ids: [id], nature: 'play', fact: true }
  }
}
