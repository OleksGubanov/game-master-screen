import { ipcMain, type BrowserWindow, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { Worker } from 'node:worker_threads'
import { join } from 'node:path'
import { z } from 'zod'
import type { Storage } from './storage'

export const masterURL = 'gms://master/index.html'
export const playerURL = 'gms://player/player.html'

export function trusted(event: IpcMainEvent | IpcMainInvokeEvent, window: BrowserWindow | undefined, url: string) {
  return !!window && !window.isDestroyed() && event.sender === window.webContents &&
    event.senderFrame === event.sender.mainFrame && event.senderFrame?.url === url
}

export function handle<Args extends unknown[]>(master: BrowserWindow, channel: string,
    schema: z.ZodType<Args>, action: (...args:Args) => unknown) {
  ipcMain.handle(channel, (event,...args) => {
    if (!trusted(event, master, masterURL)) throw new Error('Нет доступа')
    const checked = schema.safeParse(args)
    if (!checked.success) throw new Error('Некорректные параметры')
    return action(...checked.data)
  })
}

export function openStorage(folder: string, master: BrowserWindow) {
  const worker = new Worker(join(__dirname, 'worker.cjs'), {workerData:{folder}})
  const pending = new Map<number, {resolve:(data:any)=>void, reject:(err:Error)=>void}>()
  let next = 0, failed = false
  const crash = () => {
    failed = true
    for (const {reject} of pending.values()) reject(new Error('Остановлено хранилище. Перезапустите GMS'))
    pending.clear()
  }
  worker.on('error', crash)
  worker.on('exit', crash)
  worker.on('message', ({id, value, error, decode, bytes, mime}) => {
    if (decode) {
      if (!master.isDestroyed()) master.webContents.send('file:decode', decode, bytes, mime)
      return
    }
    const call = pending.get(id)
    pending.delete(id)
    if (error) call?.reject(new Error(error))
    else call?.resolve(value)
  })
  ipcMain.on('file:decoded', (event, ...args) => {
    if (!trusted(event, master, masterURL)) return
    const data = z.tuple([z.int().positive(),z.boolean()]).safeParse(args)
    if (data.success) worker.postMessage({decode:data.data[0], ok:data.data[1]})
  })

  function request<K extends keyof Storage>(method: K,...args:Parameters<Storage[K]>) {
    return new Promise<Awaited<ReturnType<Storage[K]>>>((resolve, reject) => {
      if (failed) return reject(new Error('Не удалось открыть хранилище. Проверьте профиль и версию GMS'))
      const id = ++next
      pending.set(id,{resolve,reject})
      try { worker.postMessage({id,method,args}) }
      catch (err) { pending.delete(id); reject(err) }
    })
  }
  return request
}
export type StorageRequest = ReturnType<typeof openStorage>
