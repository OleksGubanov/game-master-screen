import { identity, byKey, changeHP, ensure, validId } from './model.mjs'
import { isResource, slotIndex } from './functions.mjs'
import { acyclic } from './classification.mjs'

// A zone is owned by the host. Pixels, camera and map IDs have no place here.
export const addressOf = (n) => identity(n)?.location ?? null
export function checkAddress(address, state) {
  if (address === null) return
  const keys = Object.keys(address).sort().join(',')
  ensure(
    (keys === 'x,y,zone' &&
      validId(address.zone) &&
      Number.isFinite(address.x) &&
      Number.isFinite(address.y)) ||
      (keys === 'kind,owner' &&
        validId(address.owner) &&
        !!state.nodes[address.owner] &&
        ['container', 'equipment'].includes(address.kind)),
    'Некорректный физический адрес',
  )
}
export function checkLocations(state) {
  acyclic(Object.values(state.nodes), (n) => {
    const parent = addressOf(n)?.owner
    return parent ? [parent] : []
  })
}
export function checkRelation(x, state) {
  ensure(
    validId(x.from) &&
      validId(x.to) &&
      state.nodes[x.from] &&
      state.nodes[x.to] &&
      typeof x.meaning === 'string' &&
      x.meaning.trim() &&
      typeof x.directed === 'boolean',
    'Проверьте участников и смысл отношения',
  )
}
export const relationsOf = (store, id) =>
  store.values('relations').filter((r) => r.from === id || r.to === id)

// GM query. Address a particular instance, not a label, role or array position.
export function readValue(store, { id, block, record, key }, allow = () => true) {
  const n = store.get('nodes', id)
  if (!n || allow(n, { block, record, key }) !== true) return { status: 'unavailable' }
  const b = n.blocks.find((x) => x.id === block)
  const owner = record === undefined ? b : b?.records?.find((x) => x.id === record)
  const f = owner && byKey(owner, key)
  if (!f) return { status: 'absent' }
  if (f.value === null || f.unknown === true) return { status: 'unknown' }
  const value = structuredClone(f.value)
  if (f.type === 'node') {
    const target = store.get('nodes', value.target)
    if (!target) return { status: 'missing' }
    if (allow(target, {}) !== true) return { status: 'unavailable' }
  }
  return { status: 'value', type: f.type, value }
}

export function installWorld(registry) {
  const commands = {
    'node.create'(tx, { node }) {
      ensure(!tx.get('nodes', node.id), 'Узел уже существует')
      tx.put('nodes', node)
    },
    'world.place'(tx, { id, address, expected }) {
      const n = tx.edit('nodes', id)
      if (expected !== undefined) {
        const actual = addressOf(n)
        ensure(
          expected === null
            ? actual === null
            : !!actual &&
                Object.keys(expected).length === Object.keys(actual).length &&
                Object.entries(expected).every(([key, v]) => actual[key] === v),
          'Адрес уже изменён',
        )
      }
      if (address === null) delete identity(n).location
      else {
        ensure(address && typeof address === 'object', 'Укажите адрес')
        identity(n).location = structuredClone(address)
      }
    },
    'relation.create'(tx, { id, from, to, directed, meaning }) {
      ensure(!tx.get('relations', id), 'Отношение уже существует')
      tx.put('relations', { id, from, to, directed, meaning })
    },
    'relation.remove'(tx, { id }) {
      ensure(tx.get('relations', id), 'Нет отношения')
      tx.remove('relations', id)
    },
    'mechanic.bind'(tx, { defId, enabled }) {
      const def = tx.edit('definitions', defId)
      ensure(
        isResource(def.schema) && typeof enabled === 'boolean',
        'Требуется определение ресурса',
      )
      def.health = enabled
    },
    health(tx, { id, block, delta }) {
      const b = tx.edit('nodes', id).blocks.find((b) => b.id === block)
      ensure(b && tx.get('definitions', b.defId)?.health === true, 'Механика не назначена')
      changeHP(b, delta)
    },
  }
  for (const [id, fn] of Object.entries(commands))
    if (!registry.commands.has(id)) registry.register('commands', id, fn)
}

// Map 26.1 selects a field by defId/key. The extra stable slot is needed
// only for repeated resources. Callers must never select the first match.
export function valueAddress(node, ref, index = 0, record) {
  if (typeof ref !== 'string' || !node) return
  const [defId, key, ...extra] = ref.split('/')
  if (extra.length || !validId(defId) || !validId(key)) return
  const block = node.blocks.find((b) => b.defId === defId && slotIndex(b) === index)
  return block && { id: node.id, block: block.id, key, record }
}
