import { sheet } from './sheets.mjs'
import { ensure } from './model.mjs'
import { replay } from './store.mjs'
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export class Draft {
  past = []
  future = []
  constructor(node, recovered) {
    this.committed = recovered?.committed
    this.base = recovered?.base ?? node
    this.state = recovered?.state ?? { node: structuredClone(node), extra: [] }
    this.lane = recovered?.lane ?? 'layout'
  }
  get dirty() {
    return this.state.extra.length > 0 || !same(this.base, this.state.node)
  }
  serialize() {
    return {
      foundation: 26,
      committed: this.committed,
      base: this.base,
      state: this.state,
      lane: this.lane,
    }
  }
  change(lane, work, key) {
    const before = structuredClone(this.state)
    try {
      work()
    } catch (error) {
      this.state = before
      throw error
    }
    if (same(before, this.state)) return
    if (!key || key !== this.past.at(-1)?.key)
      this.past.push({ state: before, key, lane: this.lane })
    if (this.past.length > 60) this.past.shift()
    if (lane === 'data') this.lane = lane
    this.future = []
  }
  travel(redo = false) {
    const a = redo ? this.future : this.past,
      b = redo ? this.past : this.future
    if (!a.length) return
    b.push({ state: this.state, lane: this.lane })
    const frame = a.pop()
    this.state = frame.state
    this.lane = frame.lane
  }
  save(store) {
    const current = store.get('nodes', this.base.id)
    ensure(current, 'Узел удалён. Сохраните копию')
    const merged = replay(current, this.committed ?? this.base, this.state.node)
    return store.transact(
      this.lane === 'layout' ? 'view.save' : 'node.save',
      (tx) => {
        for (const [table, obj] of this.state.extra) {
          ensure(!store.get(table, obj.id), 'Этот объект уже существует')
          if (table === 'templates' && obj.kind === 'visualization') {
            const owner = [merged, ...merged.blocks].find((o) =>
              o.views.some((v) => v.shared === obj.id),
            )
            const visual = owner?.views.find((v) => v.shared === obj.id)
            if (visual) {
              tx.put(table, {
                ...obj,
                ...sheet(visual.name, owner, { ...visual, inputs: obj.schema }, store.registry),
                id: obj.id,
              })
              continue
            }
          }
          tx.put(table, obj)
        }
        tx.put('nodes', merged)
      },
      { lane: this.lane },
    )
  }
}
