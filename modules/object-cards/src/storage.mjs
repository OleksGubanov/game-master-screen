import { tables } from './model.mjs'
import { seed, migrate } from './seed.mjs'
const done = (tx) =>
  new Promise((resolve, reject) => {
    tx.oncomplete = resolve
    tx.onabort = () => reject(tx.error ?? Error('Сохранение прервано'))
  })
export async function database(lab = false) {
  const request = indexedDB.open(lab ? 'object-cards-lab' : 'nexus-foundation', 3)
  request.onupgradeneeded = () => {
    for (const t of [...tables, 'meta'])
      if (!request.result.objectStoreNames.contains(t)) request.result.createObjectStore(t)
  }
  const db = await new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  db.onversionchange = () => db.close()
  let migrationNotes = []
  function writeContext(context) {
    const tx = db.transaction('meta', 'readwrite')
    tx.objectStore('meta').put(context, 'context')
    return done(tx)
  }
  function write(data, journal, changes) {
    const tx = db.transaction([...tables, 'meta'], 'readwrite')
    try {
      migrationNotes = data.migrationNotes ?? (changes ? migrationNotes : [])
      const { version, projectId, start } = data
      tx.objectStore('meta').put(
        {
          version: version ?? 2,
          foundation: 26,
          cards: 2,
          migrationNotes,
          projectId,
          start,
          journal,
        },
        'project',
      )
      if (!changes) tx.objectStore('meta').put(data.cardsContext ?? null, 'context')
      if (changes) {
        for (const c of changes) {
          const store = tx.objectStore(c.table)
          if (c.after) store.put(c.after, c.id)
          else store.delete(c.id)
        }
      } else
        for (const t of tables) {
          const store = tx.objectStore(t)
          store.clear()
          for (const x of Object.values(data[t])) store.put(x, x.id)
        }
    } catch (error) {
      tx.abort()
      throw error
    }
    return done(tx)
  }
  async function load(initial = seed) {
    const tx = db.transaction([...tables, 'meta'])
    const meta = tx.objectStore('meta').get('project')
    const context = tx.objectStore('meta').get('context')
    const requests = tables.map((t) => tx.objectStore(t).getAll())
    await done(tx)
    if (!meta.result) {
      const legacy = !lab && localStorage.getItem('nexus-demo-v1')
      return { data: legacy ? migrate(JSON.parse(legacy)) : initial(), fresh: true }
    }
    const { journal, ...data } = meta.result
    migrationNotes = data.migrationNotes ?? []
    tables.forEach(
      (t, i) => (data[t] = Object.fromEntries(requests[i].result.map((x) => [x.id, x]))),
    )
    if (context.result?.projectId === data.projectId) data.cardsContext = context.result
    return { data, journal }
  }
  async function backup(data, journal) {
    const tx = db.transaction('meta', 'readwrite')
    tx.objectStore('meta').put({ data, journal }, 'backup')
    await done(tx)
  }
  async function previous() {
    const tx = db.transaction('meta'),
      req = tx.objectStore('meta').get('backup')
    await done(tx)
    return req.result
  }
  return { load, write, writeContext, backup, previous }
}
