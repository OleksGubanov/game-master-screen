const { app, BrowserWindow, screen, session, ipcMain, dialog } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { name } = require('./package.json')
const directory = path.dirname(process.execPath)
const marker = path.join(directory, 'portable.ini')
try {
  const portable = app.isPackaged && fs.existsSync(marker) &&
    fs.readFileSync(marker, 'utf8').trim() === 'portable'
  const root = process.env.GMS_PROFILE_ROOT || (portable
    ? path.join(directory, 'Profiles')
    : app.getPath('appData'))
  const profile = path.join(root, name)
  fs.mkdirSync(profile, { recursive: true })
  fs.accessSync(profile, fs.constants.W_OK)
  app.setPath('userData', profile)
  app.setPath('sessionData', profile)
} catch (error) {
  dialog.showErrorBox('Профиль недоступен', 'Проверьте права записи в папку профиля.\n' + error.message)
  process.exit(1)
}
const webPreferences = {
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  backgroundThrottling: false,
}
function setup(win) {
  win.setMenu(null)
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.on('before-input-event', (e, key) => {
    if (key.type !== 'keyDown' || key.control || key.shift || key.meta || key.isComposing) return
    const toggle = key.alt ? key.key === 'Enter' : key.key === 'F11'
    const exit = !key.alt && key.key === 'Escape' && win.isFullScreen()
    if (!toggle && !exit) return
    // The same key must not also reach the DOM dialog or toggle fullscreen twice.
    e.preventDefault()
    if (!key.isAutoRepeat) win.setFullScreen(toggle && !win.isFullScreen())
  })
}
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, p, done) => done(p === 'fullscreen'))
  const main = new BrowserWindow({
    width: Math.min(1550, screen.getPrimaryDisplay().workAreaSize.width - 32),
    height: Math.min(970, screen.getPrimaryDisplay().workAreaSize.height - 56),
    backgroundColor: '#17191d',
    webPreferences: { ...webPreferences, preload: path.join(__dirname, 'preload.cjs') },
  })
  let player,
    preferred = 0,
    displayedOn
  const target = () =>
    screen
      .getAllDisplays()
      .find((d) =>
        preferred ? d.id === preferred : d.id !== screen.getDisplayMatching(main.getBounds()).id,
      )
  ipcMain.handle('display-list', (e) => {
    if (e.sender !== main.webContents) return
    return {
      current: preferred,
      displays: screen
        .getAllDisplays()
        .map((d, i) => ({
          id: d.id,
          name: (d.label || 'Монитор ' + (i + 1)) + ' · ' + d.size.width + '×' + d.size.height,
        })),
    }
  })
  ipcMain.handle('display-move', (e, id) => {
    if (e.sender !== main.webContents || (id !== 0 && !screen.getAllDisplays().some((d) => d.id === id)))
      return false
    preferred = id
    const d = target()
    if (d && player && !player.isDestroyed()) {
      player.setFullScreen(false)
      displayedOn = d.id
      player.setBounds(d.bounds)
      player.setFullScreen(true)
    }
    return true
  })
  ipcMain.handle('display-fullscreen', (e) => {
    if (e.sender === main.webContents && player && !player.isDestroyed())
      player.setFullScreen(!player.isFullScreen())
  })
  const monitorsChanged = () => {
    if (!main.isDestroyed()) main.webContents.send('displays-changed')
  }
  screen.on('display-added', monitorsChanged)
  screen.on('display-metrics-changed', monitorsChanged)
  screen.on('display-removed', (_e, display) => {
    if (preferred === display.id) preferred = 0
    monitorsChanged()
    if (displayedOn === display.id && player && !player.isDestroyed()) player.destroy()
  })
  let ready = false, waiting = false, approved = false
  ipcMain.on('close-ready', e => {
    if (e.sender === main.webContents) ready = true
  })
  main.on('close', e => {
    if (approved || !ready || main.webContents.isCrashed()) return
    e.preventDefault()
    if (waiting) return
    waiting = true
    main.webContents.send('prepare-close')
  })
  ipcMain.on('finished-close', async (e, ok) => {
    if (e.sender !== main.webContents || !waiting) return
    if (!ok) {
      const choice = await dialog.showMessageBox(main, {
        type: 'warning', message: 'Запись не подтверждена. Вернуться к проекту?',
        buttons: ['Вернуться', 'Выйти без сохранения'], defaultId: 0, cancelId: 0,
      })
      if (choice.response !== 1) { waiting = false; return }
    }
    approved = true
    main.close()
  })
  main.on('closed', () => {
    if (player && !player.isDestroyed()) player.destroy()
  })
  setup(main)
  main.webContents.setWindowOpenHandler(({ url }) => {
    if (url !== 'about:blank' || (player && !player.isDestroyed())) return { action: 'deny' }
    const second = target()
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        ...second?.bounds,
        fullscreen: !!second,
        backgroundColor: '#000',
        webPreferences,
      },
    }
  })
  main.webContents.on('did-create-window', (win) => {
    player = win
    displayedOn = target()?.id ?? screen.getDisplayMatching(win.getBounds()).id
    win.on('moved', () => {
      if (player === win && !win.isDestroyed()) displayedOn = screen.getDisplayMatching(win.getBounds()).id
    })
    win.webContents.on('render-process-gone', () => {
      if (!win.isDestroyed()) win.destroy()
    })
    win.on('unresponsive', () => {
      if (!win.isDestroyed()) win.destroy()
    })
    win.on('closed', () => {
      if (player === win) player = undefined
    })
    setup(win)
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  })
  main.loadFile(path.join(__dirname, 'index.html'))
})
app.on('window-all-closed', () => app.quit())
