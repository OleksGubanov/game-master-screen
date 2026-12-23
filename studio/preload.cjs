const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('studioOutput', {
  list: () => ipcRenderer.invoke('display-list'),
  move: (id) => ipcRenderer.invoke('display-move', id),
  full: () => ipcRenderer.invoke('display-fullscreen'),
})
