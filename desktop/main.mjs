import {
  app,
  BrowserWindow,
  ipcMain,
  session,
  screen,
  protocol,
  Menu,
  globalShortcut,
  powerMonitor,
} from 'electron'
import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import { OutputLink, viewport } from '../modules/presentation/src/protocol.mjs'
import { displaysFor, contained } from './placement.mjs'
const masterURL = 'gms://master/index.html',
  playerURL = 'gms://screen/screen.html'
protocol.registerSchemesAsPrivileged([
  { scheme: 'gms', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])
if (__TEST__ && !app.isPackaged && process.env.GMS_TEST_PROFILE)
  app.setPath('userData', process.env.GMS_TEST_PROFILE)
else if (app.isPackaged && process.platform === 'win32') {
  const dir = join(app.getPath('exe'), '..', 'GMSData')
  require('node:fs').mkdirSync(dir, { recursive: true })
  app.setPath('userData', dir)
}
app.setPath('sessionData', app.getPath('userData'))
if (!app.requestSingleInstanceLock()) app.quit()
else app.whenReady().then(boot)

function restricted(role, files) {
  const s = session.fromPartition(role === 'master' ? 'persist:gms-prep' : 'gms-screen')
  s.setPermissionCheckHandler(() => false)
  s.setPermissionRequestHandler((_wc, _p, cb) => cb(false))
  s.setDevicePermissionHandler(() => false)
  s.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'file://*/*', 'ws://*/*', 'wss://*/*'] },
    (_, cb) => cb({ cancel: true }),
  )
  s.on('will-download', (e,item) => {
   if(role!=='master'||!item.getURL().startsWith('blob:gms://master/')) return e.preventDefault()
   item.setSaveDialogOptions({title:'Сохранить локальную копию'})
 })
  s.protocol.handle('gms', async (req) => {
    const file = files.find((f) => 'gms://' + role + '/' + f === req.url)
    if (!file || req.method !== 'GET') return new Response(null, { status: 404 })
    const mime = { js: 'text/javascript', css: 'text/css', html: 'text/html' }[
      file.split('.').pop()
    ]
    return new Response(await readFile(join(__dirname, file)), {
      headers: {
        'Content-Type': mime + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  })
  return s
}
function launch(options, partition, preload) {
  const win = new BrowserWindow({
    ...options,
    show: false,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    webPreferences: {
      session: partition,
      preload: join(__dirname, preload),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      devTools: false,
      backgroundThrottling: false,
      spellcheck: false,
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  for (const event of ['will-navigate', 'will-redirect', 'will-attach-webview'])
    win.webContents.on(event, (e) => e.preventDefault())
  return win
}
function trusted(e, win, url) {
  return (
    win &&
    !win.isDestroyed() &&
    e.sender === win.webContents &&
    e.senderFrame === e.sender.mainFrame &&
    e.senderFrame?.url === url
  )
}
function boot() {
  Menu.setApplicationMenu(null)
  const privateSession = restricted('master', ['index.html', 'master.js', 'master.css'])
  const publicSession = restricted('screen', ['screen.html'])
  const { id: home, workArea } = screen.getPrimaryDisplay()
  const width = Math.min(1440, workArea.width),
    height = Math.min(920, workArea.height)
  const master = launch(
    {
      width,
      height,
      x: workArea.x + Math.floor((workArea.width - width) / 2),
      y: workArea.y + Math.floor((workArea.height - height) / 2),
      minWidth: Math.min(width, 780),
      minHeight: Math.min(height, 580),
      title: 'GMS · Ширма мастера',
    },
    privateSession,
    'master.cjs',
  )
  let player,
    target,
    pulse = Date.now(),
    isReady = false,
    startup
  const notify = (e) => {
    if (!master.isDestroyed() && !master.webContents.isCrashed())
      master.webContents.send('output', e)
  }
  const disconnect = (reason = 'offline') => {
    clearTimeout(startup)
    link.stop()
    const old = player
    player = target = null
    isReady = false
    if (old && !old.isDestroyed()) old.destroy()
    notify({ kind: reason })
  }
  const link = new OutputLink({
    notify,
    disconnect,
    deliver: (p) => player.webContents.send('frame', p),
    async capture(_, a) {
      const win = player
      const image = await win.webContents.capturePage()
      if (win !== player || image.isEmpty()) return null
      if (a.state === 'black') {
        const data = image.toBitmap()
        for (let i = 0; i < data.length; i += 4)
          if (data[i] || data[i + 1] || data[i + 2]) return null
      }
      const { width, height } = image.getSize()
      const factor = Math.min(1, 1280 / width, 960 / height)
      return (factor < 1 ? image.resize({ width: Math.round(width * factor) }) : image).toDataURL()
    },
  })
  const active = (e) => trusted(e, player, playerURL)
  const gm = (e) => trusted(e, master, masterURL)
  const options = () => displaysFor(screen.getAllDisplays(), home, master.getBounds())
  const blackout = () => {
    if (link.size) link.black()
    else if (player) disconnect()
  }
  const shortcut = globalShortcut.register('CommandOrControl+Shift+B', blackout)
  const keys = (win) =>
    win.webContents.on('before-input-event', (e, k) => {
      if (
        k.type === 'keyDown' &&
        ((k.control && k.shift && k.code === 'KeyB') || (k.key === 'Escape' && win === player))
      ) {
        e.preventDefault()
        if (!k.isAutoRepeat) blackout()
      }
    })
  keys(master)
  ipcMain.handle('displays', (e) => (gm(e) ? { displays: options(), shortcut } : null))
  ipcMain.on('connect', async (e, id) => {
    if (!gm(e) || typeof id !== 'string') return
    const choice = options().find((d) => d.id === id)
    if (!choice) {
      disconnect('error')
      notify({ kind: 'displays' })
      return
    }
    disconnect()
    const test = id === 'test'
    const bounds = test ? { width: 900, height: 550 } : choice.bounds
    const win = launch(
      {
        ...bounds,
        title: 'GMS · Экран игроков',
        frame: test,
        fullscreen: !test,
        movable: test,
        resizable: test,
        alwaysOnTop: !test,
        skipTaskbar: !test,
        minimizable: test,
      },
      publicSession,
      'player.cjs',
    )
    player = win
    target = test ? null : choice
    pulse = Date.now()
    const lost = () => {
      if (player === win) disconnect('error')
    }
    const close = () => {
      if (player === win) disconnect()
    }
    startup = setTimeout(lost, 7000)
    keys(win)
    win.once('closed', close)
    win.on('unresponsive', lost)
    win.on('minimize', close)
    win.webContents.on('render-process-gone', lost)
    if (!test) {
      win.on('leave-full-screen', close)
      win.on('move', () => {
        if (isReady && !contained(win.getBounds(), bounds)) close()
      })
    }
    try {
      await win.loadURL(playerURL)
      if (player === win) {
        if (!test && !contained(win.getBounds(), bounds)) return lost()
        win.showInactive()
      }
    } catch {
      lost()
    }
  })
  ipcMain.on('ready', (e, size) => {
    if (!active(e)) return
    if (!viewport(size)) return disconnect('error')
    if (isReady && link.size?.width === size.width && link.size?.height === size.height) return
    clearTimeout(startup)
    isReady = true
    link.start(size)
  })
  ipcMain.on('ack', (e, ack) => {
    if (active(e)) link.ack(ack)
  })
  ipcMain.on('show', (e, p) => {
    if (gm(e) && !link.send(p) && p?.session === link.session) disconnect('error')
  })
  ipcMain.on('curtain', (e) => {
    if (active(e)) blackout()
  })
  ipcMain.on('black', (e) => {
    if (gm(e)) blackout()
  })
  ipcMain.on('reload-project', (e) => {
    if (!gm(e)) return
    disconnect()
    master.webContents.reload()
  })
  ipcMain.on('disconnect', (e) => {
    if (gm(e)) disconnect()
  })
  ipcMain.on('lost', (e) => {
    if (active(e)) disconnect('error')
  })
  ipcMain.on('pulse', (e) => {
    if (gm(e)) pulse = Date.now()
  })
  const timer = setInterval(() => {
    if (!player) return
    if (Date.now() - pulse > 5000) return disconnect('error')
    player.webContents.send('pulse')
  }, 900)
  function topology() {
    if (
      !screen.getAllDisplays().some((d) => d.id === home) ||
      screen.getPrimaryDisplay().id !== home
    ) {
      master.hide()
      disconnect()
      app.quit()
      return
    }
    disconnect()
    notify({ kind: 'displays' })
  }
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed'])
    screen.on(event, topology)
  powerMonitor.on('suspend', () => disconnect())
  powerMonitor.on('lock-screen', () => disconnect())
  for (const event of ['move', 'resize']) {
    master.on(event, () => {
      if (target && !options().some((d) => d.id === target.id)) disconnect()
    })
  }
  for (const event of ['will-move', 'will-resize']) {
    master.on(event, (e, rect) => {
      if (target && !optionsFor(rect)) e.preventDefault()
    })
  }
  function optionsFor(rect) {
    return displaysFor(screen.getAllDisplays(), home, rect).some((d) => d.id === target.id)
  }
  master.on('unresponsive', () => disconnect())
  master.webContents.on('render-process-gone', () => {
    disconnect()
    app.quit()
  })
  master.webContents.on('did-start-loading', () => disconnect())
  master.on('closed', () => {
    clearInterval(timer)
    disconnect()
    globalShortcut.unregisterAll()
    app.quit()
  })
  master.once('ready-to-show', () => master.show())
  master.loadURL(masterURL)
}
