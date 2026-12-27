import { ipcRenderer as ipc } from 'electron'
import { dimensions, receiveFrames } from '../modules/presentation/src/render.mjs'
const player = receiveFrames((ack) => ipc.send('ack', ack))
ipc.on('frame', (_, p) => player.receive(p))
addEventListener('DOMContentLoaded', () => {
  ipc.send('ready', dimensions())
  let pending
  addEventListener('resize', () => {
    cancelAnimationFrame(pending)
    pending = requestAnimationFrame(() => ipc.send('ready', dimensions()))
  })
})
