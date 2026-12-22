const { app, BrowserWindow, screen, session } = require('electron')
const path = require('node:path')
app.setPath(
  'userData',
  process.env.SHIRMA_TEST_PROFILE || path.join(app.getPath('appData'), 'ShirmaStudio'),
)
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
    if (key.type !== 'keyDown' || key.isAutoRepeat) return
    if (key.key === 'F11' || (key.alt && key.key === 'Enter')) {
      e.preventDefault()
      win.setFullScreen(!win.isFullScreen())
    }
    if (key.key === 'Escape' && win.isFullScreen()) win.setFullScreen(false)
  })
}
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, p, done) => done(p === 'fullscreen'))
  const main = new BrowserWindow({
    width: Math.min(1550, screen.getPrimaryDisplay().workAreaSize.width - 32),
    height: Math.min(970, screen.getPrimaryDisplay().workAreaSize.height - 56),
    backgroundColor: '#17191d',
    webPreferences,
  })
  setup(main)
  main.webContents.setWindowOpenHandler(({ url }) => {
    if (url !== 'about:blank') return { action: 'deny' }
    const second = screen
      .getAllDisplays()
      .find((d) => d.id !== screen.getDisplayMatching(main.getBounds()).id)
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
    setup(win)
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  })
  main.loadFile(path.join(__dirname, 'index.html'))
})
app.on('window-all-closed', () => app.quit())
