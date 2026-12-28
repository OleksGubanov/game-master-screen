import {
  app,
  BrowserWindow,
  ipcMain,
  clipboard,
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
import { displaysFor, windowBounds } from './placement.mjs'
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
  s.on('will-download', (e, item) => {
    if (role !== 'master' || !item.getURL().startsWith('blob:gms://master/'))
      return e.preventDefault()
    item.setSaveDialogOptions({ title: 'Сохранить локальную копию' })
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
  const { workArea } = screen.getPrimaryDisplay()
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
  let player, target, moving
  const notify = (e) => {
    if (!master.isDestroyed() && !master.webContents.isCrashed())
      master.webContents.send('output', e)
  }
  const disconnect = (reason = 'offline') => {
    link.stop()
    const old = player
    player = target = null
    moving = null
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
      // The preview is a capture of the player, never a speculative draft.
      const factor = Math.min(1, 800 / width, 600 / height)
      const preview =
        factor < 1
          ? image.resize({ width: Math.max(1, Math.round(width * factor)), quality: 'good' })
          : image
      return 'data:image/jpeg;base64,' + preview.toJPEG(90).toString('base64')
    },
  })
  const active = (e) => trusted(e, player, playerURL)
  const gm = (e) => trusted(e, master, masterURL)
  const displayOf = (win) => screen.getDisplayMatching(win.getBounds()).id
  const options = () => displaysFor(screen.getAllDisplays(), displayOf(master))
  function reportWindow() {
    if (!player || player.isDestroyed()) return
    const actual = String(displayOf(player))
    // Windows can move an orphaned window before emitting display-removed.
    // Retain its last physical target until the removal event is handled.
    if (
      !moving &&
      (target === 'test' || screen.getAllDisplays().some((d) => String(d.id) === target))
    )
      target = actual
    notify({
      kind: 'window',
      display: actual,
      fullscreen: player.isFullScreen(),
      minimized: player.isMinimized(),
    })
  }
  function place(win, choice) {
    const destination = choice.bounds
    const move = () => {
      if (win !== player || moving !== choice) return
      if (destination) {
        target = choice.id
        win.setBounds(windowBounds(destination))
      }
      if (win.isMinimized()) win.restore()
      win.showInactive()
      if (destination) win.setFullScreen(true)
      moving = null
      reportWindow()
    }
    moving = choice
    if (win.isFullScreen()) {
      win.once('leave-full-screen', move)
      win.setFullScreen(false)
    } else move()
  }
  const blackout = () => {
    if (link.size) link.black()
    else if (player) disconnect()
  }
  const shortcut = globalShortcut.register('CommandOrControl+Shift+B', blackout)
  const keys = (win) =>
    win.webContents.on('before-input-event', (e, k) => {
      if (
        win === player &&
        k.type === 'keyDown' &&
        (k.key === 'F11' || (k.key === 'Escape' && win.isFullScreen()))
      ) {
        e.preventDefault()
        if (!k.isAutoRepeat) win.setFullScreen(!win.isFullScreen())
        return
      }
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
  // One-way, explicit GM action. The isolated player preload has no clipboard bridge.
  ipcMain.handle('copy-note', (e, text) => {
    if (!gm(e) || typeof text !== 'string' || !text.trim() || text.length > 60000) return false
    clipboard.writeText(text)
    return true
  })
  ipcMain.on('fullscreen', (e) => {
    if (!gm(e) || !player) return
    if (player.isMinimized()) player.restore()
    player.setFullScreen(!player.isFullScreen())
  })
  ipcMain.on('restore-player', (e) => {
    if (!gm(e) || !player) return
    player.restore()
    player.showInactive()
    reportWindow()
  })
  ipcMain.on('connect', async (e, id) => {
    if (!gm(e) || typeof id !== 'string') return
    const choice = options().find((d) => d.id === id)
    if (!choice) {
      notify({ kind: 'displays', missing: true })
      return
    }
    if (player) return place(player, choice)
    const win = launch(
      {
        ...(choice.bounds ? windowBounds(choice.bounds) : { width: 900, height: 550 }),
        title: 'GMS · Экран игроков',
      },
      publicSession,
      'player.cjs',
    )
    player = win
    target = choice.id
    const lost = () => {
      if (player === win) disconnect('error')
    }
    keys(win)
    win.once('closed', () => {
      if (player === win) disconnect()
    })
    win.webContents.on('render-process-gone', lost)
    for (const event of [
      'move',
      'enter-full-screen',
      'leave-full-screen',
      'minimize',
      'restore',
      'show',
    ])
      win.on(event, () => {
        if (player === win) reportWindow()
      })
    try {
      await win.loadURL(playerURL)
      if (player === win) place(win, choice)
    } catch {
      lost()
    }
  })
  ipcMain.on('ready', (e, size) => {
    if (!active(e)) return
    if (!viewport(size)) return disconnect('error')
    if (link.size) link.resize(size)
    else link.start(size)
  })
  ipcMain.on('ack', (e, ack) => {
    if (active(e)) link.ack(ack)
  })
  ipcMain.on('show', (e, p) => {
    if (gm(e) && p?.session === link.session && p.rev > link.rev && !link.send(p)) link.black()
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
  function topology() {
    notify({ kind: 'displays' })
    reportWindow()
  }
  screen.on('display-removed', (_, display) => {
    if (player && String(display.id) === target) disconnect('removed')
    topology()
  })
  screen.on('display-added', topology)
  screen.on('display-metrics-changed', topology)
  master.on('moved', topology)
  powerMonitor.on('suspend', () => disconnect())
  powerMonitor.on('lock-screen', () => disconnect())
  master.webContents.on('render-process-gone', () => {
    disconnect()
    app.quit()
  })
  master.webContents.on('did-start-loading', () => disconnect())
  master.on('closed', () => {
    disconnect()
    globalShortcut.unregisterAll()
    app.quit()
  })
  master.once('ready-to-show', () => master.show())
  master.loadURL(masterURL)
}
