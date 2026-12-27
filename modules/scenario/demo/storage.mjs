// One atomic IndexedDB record per revision. CAS is checked inside the same
// readwrite transaction, including before replacing a project by an import.
export function database() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('gms-scenario-workspace', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('projects')
    r.onerror = () => reject(r.error)
    r.onsuccess = () => resolve(r.result)
  })
}
export function load(db, key = 'active') {
  return new Promise((resolve, reject) => {
    const r = db.transaction('projects').objectStore('projects').get(key)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}
export function save(db, data, expected, backup = false) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projects', 'readwrite'),
      table = tx.objectStore('projects'),
      read = table.get('active')
    let conflict = false
    read.onsuccess = () => {
      const prev = read.result
      if ((prev?.revision ?? 0) !== expected) {
        conflict = true
        tx.abort()
        return
      }
      if (backup && prev) table.put(prev, 'backup')
      table.put({ revision: expected + 1, data }, 'active')
    }
    tx.oncomplete = () => resolve(expected + 1)
    tx.onabort = () =>
      reject(
        Error(
          conflict
            ? 'Изменения в другой вкладке. Скачайте копию перед перезапуском.'
            : 'Ошибка записи. Скачайте копию проекта.',
        ),
      )
  })
}
