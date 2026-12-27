import { ensure, validId } from './model.mjs'

// Storage-compatible, but confined to a single GM project. Imported keys are
// never copied to the browser's origin-wide Storage or the world tables.
export function workbench(projectId, saved, changed = () => {}) {
  const entries = new Map()
  const owns = (key) =>
    key === 'cards:demo-layout:' + projectId ||
    key === 'cards:spatial:' + projectId ||
    [
      'cards:output:' + projectId + ':',
      'nx-picker-' + projectId + '-',
      'nexus-' + projectId + '-',
    ].some((prefix) => key.startsWith(prefix))
  const draft = (v) =>
    validId(v?.base?.id) &&
    v.base.id === v.state?.node?.id &&
    [v.base, v.state.node].every(
      (n) =>
        Array.isArray(n.blocks) &&
        Array.isArray(n.views) &&
        n.blocks.every((b) => validId(b.id) && Array.isArray(b.fields) && Array.isArray(b.views)),
    ) &&
    Array.isArray(v.state.extra) &&
    v.state.extra.every((x) => Array.isArray(x) && validId(x[1]?.id))
  function load(key, raw) {
    ensure(typeof key === 'string' && owns(key) && typeof raw === 'string', 'Чужое рабочее место')
    const v = JSON.parse(raw)
    ensure(v && typeof v === 'object', 'Неверные настройки проекта')
    if (key === 'cards:demo-layout:' + projectId) {
      ensure(Array.isArray(v.layouts) && v.scenes && typeof v.scenes === 'object')
      for (const l of [...Object.values(v.scenes), ...v.layouts.map((x) => x.state)]) {
        ensure(
          l &&
            Array.isArray(l.tracks) &&
            l.tracks.length &&
            new Set(l.tracks.map((t) => t.id)).size === l.tracks.length &&
            l.tracks.every(
              (t) => validId(t.id) && ['workspace', 'library', 'classification'].includes(t.type),
            ),
        )
      }
    }
    if (key === 'cards:spatial:' + projectId)
      ensure(v.layouts && typeof v.layouts === 'object' && !Array.isArray(v.layouts))
    if (key.startsWith('nx-picker-'))
      ensure(
        Array.isArray(v.pins) &&
          Array.isArray(v.filters) &&
          v.pins.every((x) => typeof x === 'string') &&
          v.filters.every((f) => typeof f?.text === 'string'),
      )
    if (key === 'cards:output:' + projectId + ':presets')
      ensure(
        Array.isArray(v) &&
          v.every(
            (x) =>
              validId(x.id) &&
              typeof x.name === 'string' &&
              x.value &&
              ['format', 'full'].includes(x.kind),
          ),
      )
    if (key.startsWith('nexus-')) {
      if (key.endsWith('-draft')) ensure(draft(v), 'Повреждён черновик')
      else if (key.endsWith('-pending'))
        ensure(Array.isArray(v) && v.every((x) => Array.isArray(x) && draft(x[1])))
      else {
        ensure(v.projectId === projectId)
        if (v.catalogs)
          ensure(
            typeof v.catalogs === 'object' &&
              Object.values(v.catalogs).every(
                (x) => x && typeof x === 'object' && (!x.query || typeof x.query === 'string'),
              ),
          )
      }
    }
    entries.set(key, raw)
  }
  if (saved) {
    ensure(
      saved.version === 1 && saved.projectId === projectId && Array.isArray(saved.entries),
      'Неверная версия рабочего места',
    )
    for (const [key, raw] of saved.entries) {
      ensure(!entries.has(key), 'Дубликат настроек')
      load(key, raw)
    }
  }
  let scheduled = false
  function mark() {
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      changed(api.capture())
    })
  }
  const api = {
    getItem: (key) => entries.get(key) ?? null,
    setItem(key, raw) {
      ensure(owns(key), 'Чужой проект')
      if (entries.get(key) === raw) return
      entries.set(key, raw)
      mark()
    },
    removeItem(key) {
      if (entries.delete(key)) mark()
    },
    capture: () => ({ version: 1, projectId, entries: [...entries] }),
    migrate(local, session) {
      // Old draft and context had identical keys in different stores.
      for (const source of [local, session]) {
        for (let i = 0; i < source.length; i++) {
          const key = source.key(i)
          if (!owns(key)) continue
          const raw = source.getItem(key)
          const data = JSON.parse(raw)
          if (key.startsWith('nexus-') && source === local && data.projectId !== projectId) continue
          load(source === session && !key.endsWith('-pending') ? key + '-draft' : key, raw)
        }
      }
      return api.capture()
    },
  }
  return api
}

export function projectFile(store, cache) {
  return {
    ...store.snapshot(),
    journal: structuredClone(store.journal),
    cardsContext: cache.capture(),
  }
}
export function checkJournal(journal = []) {
  ensure(
    Array.isArray(journal) &&
      journal.every(
        (e) =>
          e &&
          typeof e.commandType === 'string' &&
          Array.isArray(e.targetIds) &&
          e.targetIds.every(validId) &&
          (!e.information ||
            (Array.isArray(e.information) &&
              e.information.every(
                (i) =>
                  validId(i.id) &&
                  Array.isArray(i.labels) &&
                  i.labels.every((label) => typeof label === 'string'),
              ))),
      ),
    'Некорректный журнал',
  )
  return journal.slice(-200)
}
