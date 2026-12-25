import { parentPort, workerData } from 'node:worker_threads'
import { z } from 'zod'
import { Storage } from './storage'

// This port is private to the main process. No renderer supplies method names.
const port = parentPort!
let decodeId = 0
let current: { id: number; done: (ok:boolean) => void } | undefined
const store = new Storage(workerData.folder, (bytes, mime) => new Promise<boolean>(resolve => {
  const id = ++decodeId
  const timer = setTimeout(() => current?.done(false), 15000)
  current = {id, done(ok) { clearTimeout(timer); current = undefined; resolve(ok) }}
  port.postMessage({decode:id, bytes, mime})
}))

function reason(err: unknown) {
  if (err instanceof z.ZodError) return 'Неверная версия или структура данных'
  if (err instanceof Error) {
    const {code, errcode} = err as NodeJS.ErrnoException & {errcode?:number}
    if (code === 'ENOSPC' || errcode === 13) return 'На диске нет места'
    if (code === 'ENOENT') return 'Файл не найден'
    if (code === 'EACCES' || code === 'EPERM') return 'Нет прав на доступ к файлу'
    if (err.name === 'Error' && /^[А-ЯЁ]/.test(err.message)) return err.message.slice(0, 240)
    if (code?.startsWith('ERR_SQLITE')) return 'Сбой SQLite. Проверьте доступ к профилю'
  }
  return 'Неверные данные или ошибка доступа к файлу'
}

let queue = Promise.resolve()
port.on('message', message => {
  if ('decode' in message) {
    if (current && message.decode === current.id) current.done(message.ok === true)
    return
  }
  // Keep storage calls serial, including the asynchronous decode phase.
  queue = queue.then(async () => {
    const { id, method, args } = message
    try {
      const action = store[method as keyof Storage]
      const value = await Reflect.apply(action, store, args)
      port.postMessage({id, value})
    } catch (err) {
      const stage = method === 'importProject' ? 'Импорт' : method === 'restore' ? 'Восстановление' :
        method === 'save' ? 'Сохранение' : method === 'put' ? 'Добавление файла' : 'Хранилище'
      port.postMessage({id, error:stage + ' — ' + reason(err)})
    }
  })
})
