import {ipcRenderer as ipc} from 'electron'
import {dimensions,receiveFrames} from '../modules/presentation/src/render.mjs'
const player=receiveFrames(ack=>ipc.send('ack',ack))
ipc.on('frame',(_,p)=>player.receive(p))
let last=performance.now()
ipc.on('pulse',()=>{last=performance.now()})
setInterval(()=>{
 if(performance.now()-last>4500){
  player.clear()
  ipc.send('lost')
 }
},500)
addEventListener('DOMContentLoaded',()=>{
 ipc.send('ready',dimensions())
 addEventListener('resize',()=>ipc.send('ready',dimensions()))
})
