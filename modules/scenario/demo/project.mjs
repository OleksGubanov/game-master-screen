import { Store, ensure, validId, check } from '../../../.deps/cards/core.mjs'
import { DockCore, single } from '../../../.deps/dock/dist/core/index.js'
import { scenarioType, validateCanvases, validateContexts } from '../src/index.mjs'

export { scenarioType }
export const catalogType = 'gms.scenario.catalog'
export function layout(id = 'main') {
  const model = single(1300, 820, id)
  const area = model.areas[0]
  area.content = scenarioType
  area.control.align = 'center'
  area.rules = { minWidth: 300, minHeight: 240 }
  return model
}

function checkLayout(model, ids = new Set()) {
  for (const a of model.areas) {
    ensure(validId(a.id) && !ids.has(a.id), 'Неоднозначный адрес дока')
    ids.add(a.id)
    ensure(
      [a.content, ...a.pins].every((c) => [null, scenarioType, catalogType].includes(c)),
      'Редактор недоступен',
    )
    if (a.child) checkLayout(a.child, ids)
  }
}
export function snapshot({ store, core, contexts }) {
  return {
    format: 'gms.scenario',
    version: 1,
    world: store.snapshot(),
    layout: JSON.parse(core.serialize()),
    contexts: structuredClone(contexts),
  }
}
export function restore(data) {
  ensure(
    data?.format === 'gms.scenario' &&
      data.version === 1 &&
      Object.keys(data).every((k) =>
        ['format', 'version', 'world', 'layout', 'contexts'].includes(k),
      ),
    'Неизвестный формат проекта',
  )
  const { world, layout, contexts } = structuredClone(data)
  ensure(world.cards === 1 && world.foundation === 26, 'Неподдерживаемая версия мира')
  check(world)
  const store = new Store(world)
  ensure(store.get('categories', 'none'), 'Нет технической категории')
  validateCanvases(store)
  ensure(
    store.values('nodes').some((n) => n.blocks.some((b) => b.defId === 'gms-scenario-v1')),
    'Нет полотен',
  )
  const core = new DockCore(layout)
  checkLayout(layout)
  validateContexts(contexts)
  return { store, core, contexts }
}

// Serialize writes and acknowledge only the generation actually stored. The
// caller locks user input during replacement, never while editing normally.
export function writer(save, read, revision, status) {
  let generation = 0,
    saved = 0,
    pending,
    timeout,
    failed = false
  function change() {
    generation++
    if (failed) return
    status('dirty')
    clearTimeout(timeout)
    timeout = setTimeout(() => flush().catch(() => {}), 250)
  }
  async function drain() {
    try {
      while (saved < generation) {
        const writing = generation
        status('busy')
        revision = await save(read(), revision)
        saved = writing
      }
      failed = false
      status('ok')
    } catch (e) {
      failed = true
      status('error', e.message)
      throw e
    } finally {
      pending = null
    }
  }
  function flush() {
    clearTimeout(timeout)
    if (!pending && generation !== saved) pending = Promise.resolve().then(drain)
    return pending ?? Promise.resolve()
  }
  return {
    change,
    flush,
    get dirty() {
      return saved < generation
    },
    async replace(data) {
      restore(data)
      await flush()
      revision = await save(data, revision, true)
    },
  }
}
