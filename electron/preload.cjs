const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('gmsHost', {
  onClose: (finish) => {
    ipcRenderer.on('prepare-close', async () => {
      let ok
      try {
        ok = await finish()
      } catch {
        ok = false
      }
      ipcRenderer.send('finished-close', ok === true)
    })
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
