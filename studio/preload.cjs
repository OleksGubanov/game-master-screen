const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('studioOutput', {
  onClose: (finish) => {
    ipcRenderer.on('prepare-close', async () => ipcRenderer.send('finished-close', await finish()))
    ipcRenderer.send('close-ready')
  },
  monitors: (refresh) => {
    const listener = () => refresh()
    ipcRenderer.on('displays-changed', listener)
    return () => ipcRenderer.removeListener('displays-changed', listener)
  },
  list: () => ipcRenderer.invoke('display-list'),
  move: (id) => ipcRenderer.invoke('display-move', id),
  full: () => ipcRenderer.invoke('display-fullscreen'),
})
