'use strict'
const { contextBridge, ipcRenderer } = require('electron')
if (process.isMainFrame) contextBridge.exposeInMainWorld('desktop', {
  read: source => ipcRenderer.invoke('adventure:read', source),
  write: (key, bytes, recovery) => ipcRenderer.invoke('adventure:write', key, bytes, recovery),
  storage: () => ipcRenderer.invoke('storage:list'),
  remember: key => ipcRenderer.invoke('storage:remember', key),
  forget: id => ipcRenderer.invoke('storage:forget', id),
  backup: id => ipcRenderer.invoke('storage:backup', id),
  folder: () => ipcRenderer.invoke('storage:folder'),
  mode: enabled => ipcRenderer.invoke('storage:mode', enabled),
  exportProfile: bytes => ipcRenderer.invoke('profile:save', bytes),
  importProfile: () => ipcRenderer.invoke('profile:load'),
  onDisplaysChanged: fn => ipcRenderer.on('display:change', () => fn()),
  onOpen: fn => ipcRenderer.on('adventure:open', () => fn()),
  masterFull: mode => ipcRenderer.invoke('display:toggle-master', mode),
  playerFull: mode => ipcRenderer.invoke('display:toggle-player', mode),
  displays: () => ipcRenderer.invoke('display:list')
})
