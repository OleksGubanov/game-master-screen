const { ipcRenderer: ipc, contextBridge } = require('electron')
contextBridge.exposeInMainWorld('presentationHost', {
  reloadProject: () => ipc.send('reload-project'),
  list: () => ipc.invoke('displays'),
  copyNote: (text) => ipc.invoke('copy-note', text),
  connect: (id) => ipc.send('connect', id),
  fullscreen: () => ipc.send('fullscreen'),
  restore: () => ipc.send('restore-player'),
  disconnect: () => ipc.send('disconnect'),
  black: () => ipc.send('black'),
  send: (packet) => ipc.send('show', packet),
  listen(fn) {
    const handler = (_, event) => fn(event)
    ipc.on('output', handler)
    return () => ipc.removeListener('output', handler)
  },
})
