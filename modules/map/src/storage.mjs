import { openDB, wrap, unwrap } from 'idb'

// Host integrations receive the same native database handle as in format 2.
export async function database() {
  const db = await openDB('gms-unified-v1', 1, {
    upgrade(db) {
      db.createObjectStore('projects')
    },
  })
  return unwrap(db)
}
export function load(db, key = 'active') {
  return wrap(db).get('projects', key)
}
export async function save(db, data, expected, backup = false) {
  const tx = wrap(db).transaction('projects', 'readwrite')
  const writes = []
  try {
    const prev = await tx.store.get('active')
    if ((prev?.revision ?? 0) !== expected)
      throw new Error('Изменения в другой вкладке. Скачайте копию перед перезапуском.', {cause: 'stale'})
    if (backup && prev) writes.push(tx.store.put(prev, 'backup'))
    writes.push(tx.store.put({ revision: expected + 1, data }, 'active'))
    await Promise.all([...writes, tx.done])
  } catch (error) {
    try {
      tx.abort()
    } catch {
      /* The transaction may already have aborted. */
    }
    // put() may throw synchronously after queuing the backup request.
    // Observe every abort, including requests that never reached Promise.all.
    await Promise.allSettled([...writes, tx.done])
    if (error.cause === 'stale') throw error
    throw Error('Ошибка записи. Скачайте копию проекта.')
  }
  return expected + 1
}
