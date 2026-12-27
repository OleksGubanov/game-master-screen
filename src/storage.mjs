import { tables } from './model.mjs'
import { seed, migrate } from './seed.mjs'
const done = (tx) =>
  new Promise((resolve, reject) => {
    tx.oncomplete = resolve
    tx.onabort = () => reject(tx.error ?? Error('Сохранение прервано'))
  })
export async function database() {
  const request = indexedDB.open('nexus-foundation', 1)
  request.onupgradeneeded = () => {
    for (const t of [...tables, 'meta']) request.result.createObjectStore(t)
  }
  const db = await new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  function write(data, journal, changes) {
    const tx = db.transaction([...tables, 'meta'], 'readwrite')
    const { version, projectId, start } = data
    tx.objectStore('meta').put(
      { version: version ?? 2, foundation: 26, projectId, start, journal },
      'project',
    )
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
    return done(tx)
  }
  async function load() {
    const tx = db.transaction([...tables, 'meta'])
    const meta = tx.objectStore('meta').get('project')
    const requests = tables.map((t) => tx.objectStore(t).getAll())
    await done(tx)
    if (!meta.result) {
      const legacy = localStorage.getItem('nexus-demo-v1')
      return { data: legacy ? migrate(JSON.parse(legacy)) : seed(), fresh: true }
    }
    const { journal, ...data } = meta.result
    tables.forEach(
      (t, i) => (data[t] = Object.fromEntries(requests[i].result.map((x) => [x.id, x]))),
    )
    return { data, journal }
  }
  return { load, write }
}
