import { checkJournal } from './project.mjs'
import { informationChanges } from './history.mjs'
import { prepareDefinitions, upgradeCards } from './definitions.mjs'
import { publishChanges } from './sheets.mjs'
import { installWorld, addressOf } from './world.mjs'
import { installCommands } from './functions.mjs'
import { upgrade } from './migration.mjs'
import { uid } from './spatial.mjs'
import { ensure, validate, check, defaults, tables, now, references, validId } from './model.mjs'
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
function freeze(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) {
    for (const child of Object.values(x)) freeze(child)
    Object.freeze(x)
  }
  return x
}
// Three-way history application keeps independent changes in another lane.
export function replay(current, from, to) {
  if (same(from, to)) return current
  if (same(current, from)) return to
  ensure(
    [from, to, current].every((x) => x && typeof x === 'object'),
    'Сначала отмените связанные изменения в другой истории',
  )
  if (Array.isArray(from)) {
    const order = (a) => a.map((x) => x?.id)
    ensure(
      Array.isArray(to) &&
        Array.isArray(current) &&
        same(order(from), order(to)) &&
        same(order(current), order(from)),
      'Изменилась структура. Отмените более позднюю правку',
    )
    return from.map((x, i) => replay(current[i], x, to[i]))
  }
  // A reference range and the text it indexes are one edit, even when
  // a concurrent author kept the same visible label but changed its target.
  if (from.type === 'text' && (from.links || to.links || current.links)) {
    const pair = (x) => [x.value, x.links]
    ensure(
      same(pair(from), pair(to)) || same(pair(from), pair(current)),
      'Текст или ссылки изменены в другом доке',
    )
  }
  const result = { ...current }
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (same(from[key], to[key])) continue
    if (key === 'updatedAt' && current[key] !== from[key]) continue
    const v = replay(current[key], from[key], to[key])
    if (v === undefined) delete result[key]
    else
      Object.defineProperty(result, key, {
        value: v,
        writable: true,
        configurable: true,
        enumerable: true,
      })
  }
  return result
}
// Trusted GM history only. The player channel uses publicSource, never events.
export function historyAdapter(send, allowed = (e) => e.visibility === 'public') {
  const sent = new Set()
  return (e) => {
    if (sent.has(e.eventId) || !allowed(e)) return false
    send({
      eventId: e.eventId,
      transactionId: e.transactionId,
      commandType: e.commandType,
      timestamp: e.timestamp,
      projectId: e.projectId,
    })
    sent.add(e.eventId)
    return true
  }
}
export class Store {
  #data
  #busy = false
  #listeners = new Map()
  #all = new Set()
  #past = { data: [], layout: [] }
  #future = { data: [], layout: [] }
  forward = new Map()
  reverse = new Map()
  constructor(
    data,
    { registry = defaults(), permit = () => true, readOnly = false, journal = [] } = {},
  ) {
    const { cardsContext: _context, journal: embeddedJournal, ...world } = data
    this.registry = registry
    this.permit = permit
    this.readOnly = readOnly
    installCommands(registry)
    installWorld(registry)
    this.#data = check(upgradeCards(upgrade(structuredClone(world)), registry), registry)
    this.journal = structuredClone(checkJournal(embeddedJournal ?? journal))
    for (const t of tables)
      for (const x of Object.values(this.#data[t])) {
        freeze(x)
        if (t === 'nodes') this.#index(x.id, x)
      }
  }
  get migrationNotes() {
    return [...(this.#data.migrationNotes ?? [])]
  }
  get projectId() {
    return this.#data.projectId
  }
  snapshot() {
    return structuredClone(this.#data)
  }
  get(table, id) {
    return tables.includes(table) && validId(id) ? this.#data[table][id] : undefined
  }
  values(table) {
    return Object.values(this.#data[table])
  }
  resolve(id, canRead = () => true, seen = new Set()) {
    const n = this.get('nodes', id)
    if (!n || seen.size >= 3 || seen.has(id) || !canRead(n)) return
    return n
  }
  #index(id, n) {
    for (const target of this.forward.get(id) ?? []) {
      const sources = this.reverse.get(target)
      sources.delete(id)
      if (!sources.size) this.reverse.delete(target)
    }
    this.forward.delete(id)
    if (!n) return
    const links = new Set(Array.from(references(n), (r) => r.target))
    this.forward.set(id, links)
    for (const target of links) {
      if (!this.reverse.has(target)) this.reverse.set(target, new Set())
      this.reverse.get(target).add(id)
    }
  }
  subscribe(id, fn) {
    ensure(typeof fn === 'function', 'Укажите обработчик подписки')
    if (id && !this.#listeners.has(id)) this.#listeners.set(id, new Set())
    const set = id ? this.#listeners.get(id) : this.#all
    set.add(fn)
    return () => {
      set.delete(fn)
      if (id && !set.size) this.#listeners.delete(id)
    }
  }
  dispatch(type, args, meta) {
    const cmd = this.registry.commands.get(type)
    ensure(cmd, 'Команда не зарегистрирована')
    const intent =
      type === 'health'
        ? args.delta === 'reset'
          ? 'reset'
          : args.delta < 0
            ? 'damage'
            : 'heal'
        : type === 'resource'
          ? args.action === 'set'
            ? 'correction'
            : args.action
          : type
    return this.transact(type, (tx) => cmd(tx, args), { ...meta, intent })
  }
  can(lane, redo = false, scope) {
    return (redo ? this.#future : this.#past)[lane].some(f=>!scope || f.origin===scope)
  }
  undo(lane = 'data', scope) {
    return this.#travel(lane, false, scope)
  }
  redo(lane = 'data', scope) {
    return this.#travel(lane, true, scope)
  }
  #travel(lane, redo, scope) {
    const source = (redo ? this.#future : this.#past)[lane],
      frame = source.findLast(f=>!scope || f.origin===scope)
    if (!frame) return
    return this.#commit(
      redo ? 'redo' : 'undo',
      (tx) => {
        for (const { table, id, before, after } of frame.changes) {
          const value = replay(this.get(table, id), redo ? before : after, redo ? after : before)
          if (value) tx.put(table, value)
          else tx.remove(table, id)
        }
      },
      { lane, origin:frame.origin, [redo ? 'redoOf' : 'undoOf']: frame.transactionId },
      { source, dest: (redo ? this.#past : this.#future)[lane], frame },
    )
  }
  transact(type, fn, meta = {}) {
    return this.#commit(type, fn, meta)
  }
  #commit(commandType, fn, meta, travel) {
    const { lane = 'data', actorId, sessionId, gameTime, origin = 'nexus' } = meta
    ensure(!this.readOnly, 'Только чтение')
    ensure(!this.#busy && ['layout', 'data'].includes(lane), 'Вложенная команда')
    this.#busy = true
    try {
      const changes = new Map()
      const write = (table, id, after) => {
        ensure(tables.includes(table) && validId(id))
        const key = table + '/' + id
        changes.set(key, { table, id, before: this.get(table, id), after })
        return after
      }
      const tx = {
        get: (t, id) => {
          const pending = changes.get(t + '/' + id)
          return pending ? pending.after : this.get(t, id)
        },
        put: (t, x) => write(t, x.id, structuredClone(x)),
        remove: (t, id) => write(t, id, undefined),
        edit: (t, id) => {
          const c = changes.get(t + '/' + id)
          if (c) {
            ensure(c.after)
            return c.after
          }
          const x = this.get(t, id)
          ensure(x, 'Объект не найден')
          return write(t, id, structuredClone(x))
        },
      }
      ensure(!fn(tx)?.then, 'Транзакция должна быть синхронной')
      if (!travel) {
        prepareDefinitions(tx, this, changes)
        publishChanges(tx, this, changes)
      }
      const list = [...changes.values()].filter((c) => !same(c.before, c.after))
      if (!list.length) return
      const timestamp = now()
      const state = { ...this.#data }
      for (const t of tables) {
        state[t] = new Proxy(this.#data[t], {
          get: (target, key) => {
            const c = changes.get(t + '/' + String(key))
            return c ? c.after : target[key]
          },
        })
      }
      let deep = false
      for (const c of list) {
        const { table, id, before, after } = c
        ensure(this.permit(commandType, c, meta, tx.get) === true, 'Нет доступа')
        if (after) {
          ensure(after.id === id, 'ID неизменяем')
          if (table === 'nodes' && before && !travel && lane === 'data') {
            after.updatedAt = timestamp
            for (const b of after.blocks)
              if (
                !same(
                  b,
                  before.blocks.find((x) => x.id === b.id),
                )
              ) {
                b.updatedAt = timestamp
                const previous = before.blocks.find((x) => x.id === b.id)
                for (const row of b.records ?? [])
                  if (
                    !same(
                      row,
                      previous?.records?.find((x) => x.id === row.id),
                    )
                  )
                    row.updatedAt = timestamp
              }
          }
          validate(table, after, state, this.registry)
        }
        if (
          ['tags', 'packs'].includes(table) ||
          (table === 'nodes' &&
            (!after ||
              (addressOf(after)?.owner &&
                addressOf(after).owner !== (before && addressOf(before)?.owner)))) ||
          (table === 'definitions' && before) ||
          (table === 'templates' &&
            (before?.kind === 'visualization' || after?.kind === 'visualization')) ||
          (table === 'domains' && before) ||
          (table === 'categories' && !after)
        )
          deep = true
      }
      if (deep) {
        const projected = { ...this.#data }
        for (const t of tables) projected[t] = { ...projected[t] }
        for (const { table, id, after } of list)
          if (after) projected[table][id] = after
          else delete projected[table][id]
        check(projected, this.registry)
      }
      const event = freeze({
        eventId: uid(),
        transactionId: uid(),
        projectId: this.projectId,
        actorId,
        sessionId,
        gameTime,
        timestamp,
        commandType,
        intent: meta.intent ?? commandType,
        lane,
        origin,
        schemaVersion: 2,
        visibility: list.some((c) => c.before?.secret || c.after?.secret || c.table !== 'nodes')
          ? 'gm'
          : 'public',
        targetIds: list.map((c) => c.id),
        changes: list,
        undoOf: meta.undoOf,
        redoOf: meta.redoOf,
      })
      const information = lane === 'data' ? informationChanges(list) : []
      for (const { table, id, after } of list) {
        if (after) this.#data[table][id] = after
        else delete this.#data[table][id]
        if (table === 'nodes') this.#index(id, after)
      }
      if (travel) {
        travel.source.splice(travel.source.indexOf(travel.frame),1)
        travel.dest.push(travel.frame)
      } else {
        this.#future[lane] = this.#future[lane].filter(f=>f.origin!==origin)
        const stack = this.#past[lane]
        stack.push({ transactionId: event.transactionId, changes: list, origin })
        if (stack.length > 100) stack.shift()
      }
      const { changes: _, ...summary } = event
      this.journal.push({
        ...summary,
        information,
      })
      if (this.journal.length > 200) this.journal.shift()
      const notify = new Set(this.#all)
      for (const id of event.targetIds) for (const f of this.#listeners.get(id) ?? []) notify.add(f)
      for (const f of notify)
        try {
          f(event)
        } catch (e) {
          console.error(e)
        }
      return event
    } finally {
      this.#busy = false
    }
  }
}
