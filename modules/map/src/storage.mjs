import { openDB, wrap, unwrap } from 'idb'

// Host integrations receive the same native database handle as in format 2.
export async function database() {
  const db = await openDB('gms-map-workspace', 1, {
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
  const prev = await tx.store.get('active')
  if ((prev?.revision ?? 0) !== expected) {
    tx.abort()
    await tx.done.catch(() => {})
    throw Error('Изменения в другой вкладке. Скачайте копию перед перезапуском.')
  }
  try {
    const writes = []
    if (backup && prev) writes.push(tx.store.put(prev, 'backup'))
    writes.push(tx.store.put({ revision: expected + 1, data }, 'active'))
    await Promise.all([...writes, tx.done])
  } catch {
    try {
      tx.abort()
    } catch {
      /* The transaction may already have aborted. */
    }
    await tx.done.catch(() => {})
    throw Error('Ошибка записи. Скачайте копию проекта.')
  }
  return expected + 1
}
