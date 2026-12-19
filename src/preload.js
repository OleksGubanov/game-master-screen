'use strict'
const { contextBridge, ipcRenderer } = require('electron')
if (process.isMainFrame) contextBridge.exposeInMainWorld('desktop', {
  read: source => ipcRenderer.invoke('adventure:read', source),
  write: (key, bytes) => ipcRenderer.invoke('adventure:write', key, bytes),
  onOpen: fn => ipcRenderer.on('adventure:open', () => fn()),
  displays: () => ipcRenderer.invoke('display:list')
})
