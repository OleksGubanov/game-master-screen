import { BrowserWindow, ipcMain, nativeImage, screen } from 'electron'
import { join } from 'node:path'
import { z } from 'zod'
import type { Output } from '../src/host'
import { handle, masterURL, playerURL, trusted } from './bridge'
import { prepareSession, restrict } from './protocol'
import { MiB, pngSize } from './media'

export const pngSchema = z.string().max(32 * MiB).startsWith('data:image/png;base64,')
export function decodePNG(url: string) {
  const bytes = Buffer.from(url.slice('data:image/png;base64,'.length),'base64')
  const size = pngSize(bytes)
  const image = nativeImage.createFromBuffer(bytes)
  if (image.isEmpty() || image.getSize().width !== size.width || image.getSize().height !== size.height)
    throw new Error('Не удалось прочитать PNG')
  return image
}

// Rebuild from pixels alone. The receiver cannot recover source metadata or
// transparent pixels. The master prepares the actual fog and permission mask.
function publicPNG(url: string) {
  const image = decodePNG(url), bitmap = image.toBitmap(), size = image.getSize()
  if (bitmap.length !== size.width * size.height * 4) throw new Error('Неизвестный формат пикселей')
  for (let a = 3; a < bitmap.length; a += 4) {
    if (!bitmap[a]) bitmap.fill(0,a-3,a)
    // Chromium's premultiplied BGRA rendered over black.
    bitmap[a] = 255
  }
  return nativeImage.createFromBitmap(bitmap,size).toDataURL()
}

export function installOutput(master:BrowserWindow) {
  const playerSession = prepareSession('player')
  let player: BrowserWindow | undefined
  let display: string | undefined
  let seq = 0, ready = false, lastPulse = Date.now()
  let expected: string | undefined
  let timeout: ReturnType<typeof setTimeout> | undefined
  let active = false

  function report(state: Output['state'], png?:string) {
    const output:Output = {state,seq,display,png}
    if (!master.isDestroyed()) master.webContents.send('screen:output',output)
  }
  function disconnect() {
    const old = player
    clearTimeout(timeout)
    ready = false
    active = false
    player = undefined
    display = undefined
    expected = undefined
    seq++
    if (old && !old.isDestroyed()) old.destroy()
    report('offline')
  }
  function send(png?:string) {
    if (!player || !ready) {
      if (png) throw new Error('Сначала подключите экран игроков')
      if (player) disconnect()
      return seq
    }
    clearTimeout(timeout)
    const token = ++seq
    expected = png
    active = true
    report('loading')
    player.webContents.send('player:frame',token,png)
    timeout = setTimeout(() => {
      if (seq === token) disconnect()
    }, png ? 6500 : 1500)
    return token
  }
  const hide = () => { send() }
  handle(master,'screen:list',z.tuple([]),() => {
    const primary = screen.getPrimaryDisplay().id
    return screen.getAllDisplays().map((d,i) => ({
      id:String(d.id), primary:d.id === primary,
      label:(d.label || 'Экран ' + (i + 1)) + ' · ' + d.size.width + '×' + d.size.height,
    }))
  })
  handle(master,'screen:connect',z.tuple([z.string().max(24),z.boolean()]),async (id,fullscreen) => {
    const monitor = screen.getAllDisplays().find(d => String(d.id) === id)
    if (!monitor) throw new Error('Монитор отключён')
    if (player) disconnect()
    const {x,y,width,height} = fullscreen ? monitor.bounds : monitor.workArea
    const win = new BrowserWindow({
      width:fullscreen ? width : Math.min(width,960), height:fullscreen ? height : Math.min(height,600),
      x,y, title:'GMS · Экран игроков', backgroundColor:'#000000', show:false,
      autoHideMenuBar:true, fullscreen, frame:!fullscreen,
      webPreferences:{session:playerSession, preload:join(__dirname,'player.cjs'), contextIsolation:true,
        sandbox:true, nodeIntegration:false, webSecurity:true, backgroundThrottling:false, devTools:false},
    })
    restrict(win)
    player = win
    display = id
    const stop = () => { if (win === player) disconnect() }
    win.once('closed',stop)
    win.on('unresponsive',stop)
    win.webContents.on('render-process-gone',stop)
    win.webContents.on('before-input-event',(_e,k) => {
      if (win === player && k.type === 'keyDown' && k.key === 'Escape') hide()
    })
    win.on('move',() => {
      if (win === player && String(screen.getDisplayMatching(win.getBounds()).id) !== id) disconnect()
    })
    try {
      await win.loadURL(playerURL)
      if (player !== win || win.isDestroyed()) return
      ready = true
      lastPulse = Date.now()
      win.showInactive()
      hide()
    } catch {
      stop()
      throw new Error('Не удалось подключить экран игроков')
    }
  })
  handle(master,'screen:show',z.tuple([pngSchema]),png => {
    try { return send(publicPNG(png)) }
    catch (err) { hide(); throw err }
  })
  handle(master,'screen:hide',z.tuple([]),hide)

  const ack = z.tuple([z.int().nonnegative(),z.enum(['failed','black','confirmed'])])
  ipcMain.on('player:ack',(event,...args) => {
    if (!trusted(event,player,playerURL)) return
    const packet = ack.safeParse(args)
    if (!packet.success || packet.data[0] !== seq) return
    const state = packet.data[1]
    if (state === 'failed') { disconnect(); return }
    if (!active || (state === 'confirmed') !== !!expected) return
    clearTimeout(timeout)
    active = false
    report(state,expected)
    expected = undefined
  })
  ipcMain.on('world:pulse',(e,...args) => {
    if (trusted(e,master,masterURL) && !args.length) lastPulse = Date.now()
  })
  const monitor = setInterval(() => {
    if (!player || !ready) return
    if (Date.now() - lastPulse > 5000) disconnect()
    else player.webContents.send('player:pulse')
  },1000)
  screen.on('display-removed',disconnect)
  screen.on('display-metrics-changed',disconnect)
  master.webContents.on('render-process-gone',disconnect)
  master.webContents.on('did-start-loading',() => { if (player) disconnect() })
  master.on('unresponsive',disconnect)
  master.on('closed',() => { clearInterval(monitor); disconnect() })
  return {hide,disconnect}
}
