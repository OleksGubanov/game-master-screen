const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('lab',{player:()=>ipcRenderer.send('player')})
