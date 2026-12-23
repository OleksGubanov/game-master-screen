const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('studioOutput', {
  onClose: (finish) => {
    ipcRenderer.on('prepare-close', async () => ipcRenderer.send('finished-close', await finish()))
    ipcRenderer.send('close-ready')
  },
  list: () => ipcRenderer.invoke('display-list'),
  move: (id) => ipcRenderer.invoke('display-move', id),
  full: () => ipcRenderer.invoke('display-fullscreen'),
})
