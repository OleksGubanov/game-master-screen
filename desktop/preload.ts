import { contextBridge, ipcRenderer } from 'electron'
import type { Host, Output } from '../src/host'

function subscribe<T>(channel:string, listener:(value:T) => void) {
  const safe = (_event:Electron.IpcRendererEvent, value:T) => listener(value)
  ipcRenderer.on(channel, safe)
  return () => { ipcRenderer.removeListener(channel, safe) }
}

const host:Host = {
  list:() => ipcRenderer.invoke('world:list'),
  create:(name,p) => ipcRenderer.invoke('world:create', name, p),
  load:id => ipcRenderer.invoke('world:load', id),
  save:(id,rev,p) => ipcRenderer.invoke('world:save', id, rev, p),
  put:(id,name,bytes) => ipcRenderer.invoke('file:put', id, name, bytes),
  media:(id,key) => 'gms://master/media/' + encodeURIComponent(id) + '/' + encodeURIComponent(key),
  exportProject:id => ipcRenderer.invoke('world:export', id),
  importProject:() => ipcRenderer.invoke('world:import'),
  backup:id => ipcRenderer.invoke('world:backup', id),
  restore:id => ipcRenderer.invoke('world:restore', id),
  exportFile:(id,key,name) => ipcRenderer.invoke('file:export', id, key, name),
  savePNG:(png,name,copy) => ipcRenderer.invoke('file:png', png, name, copy),
  displays:() => ipcRenderer.invoke('screen:list'),
  connect:(display,fullscreen) => ipcRenderer.invoke('screen:connect', display, fullscreen),
  show:png => ipcRenderer.invoke('screen:show', png),
  hide:() => ipcRenderer.invoke('screen:hide'),
  onOutput:listener => subscribe<Output>('screen:output', listener),
  onClose:listener => subscribe('world:closing', listener),
  allowClose:() => ipcRenderer.send('world:closed'),
}

async function validateMedia(blob:Blob) {
  if (blob.type.startsWith('audio/')) {
    const url = URL.createObjectURL(blob)
    const audio = new Audio()
    try {
      return await new Promise<boolean>(resolve => {
        const timer = setTimeout(() => resolve(false), 10000)
        audio.onloadedmetadata = () => { clearTimeout(timer); resolve(audio.duration > 0) }
        audio.onerror = () => { clearTimeout(timer); resolve(false) }
        audio.preload = 'metadata'
        audio.src = url
      })
    } finally {
      audio.onloadedmetadata = audio.onerror = null
      audio.removeAttribute('src')
      audio.load()
      URL.revokeObjectURL(url)
    }
  }
  const image = await createImageBitmap(blob)
  const valid = image.width > 0 && image.height > 0 && image.width * image.height <= 32 * 1024 * 1024
  image.close()
  return valid
}

if (process.isMainFrame) {
  contextBridge.exposeInMainWorld('host', host)
  // Decode untrusted media inside Chromium's sandbox, outside the page's JS world.
  ipcRenderer.on('file:decode', async (_event, id:number, bytes:Uint8Array<ArrayBuffer>, type:string) => {
    let valid = false
    try {
      valid = await validateMedia(new Blob([bytes], {type}))
    } catch { /* bad media */ }
    ipcRenderer.send('file:decoded', id, valid)
  })
  setInterval(() => ipcRenderer.send('world:pulse'), 1000)
}
