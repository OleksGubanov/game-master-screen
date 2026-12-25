import { ipcRenderer } from 'electron'

// No contextBridge, file access, project metadata, source layers or markup.
let generation = -1
let lastPulse = performance.now()
let active = false

function curtain() {
  document.body?.replaceChildren()
  active = false
}
ipcRenderer.on('player:pulse', () => { lastPulse = performance.now() })
setInterval(() => {
  if (active && performance.now() - lastPulse > 4000) {
    curtain()
    ipcRenderer.send('player:ack', generation, 'failed')
  }
}, 500)

ipcRenderer.on('player:frame', async (_event, seq:number, png?:string) => {
  if (!Number.isSafeInteger(seq) || seq <= generation) return
  generation = seq
  curtain()
  if (png) {
    active = true
    const image = new Image()
    image.draggable = false
    image.src = png
    try { await image.decode() }
    catch {
      if (seq !== generation || !active) return
      curtain()
      ipcRenderer.send('player:ack', seq, 'failed')
      return
    }
    if (seq !== generation || !active) return
    document.body.replaceChildren(image)
  }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (seq === generation && active === Boolean(png))
      ipcRenderer.send('player:ack', seq, png ? 'confirmed' : 'black')
  }))
})
