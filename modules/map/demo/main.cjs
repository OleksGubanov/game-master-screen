const { app, BrowserWindow, dialog, session } = require('electron')
const { join, dirname } = require('node:path')
const { mkdirSync } = require('node:fs')
const { pathToFileURL } = require('node:url')
const profile = join(dirname(process.execPath), 'Profile')
mkdirSync(profile, { recursive: true })
app.setPath('userData', profile)
if (!app.requestSingleInstanceLock()) app.quit()
else {
  let window
  app.on('second-instance', () => {
    window?.restore()
    window?.focus()
  })
  app.whenReady().then(async () => {
    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) =>
      callback(false),
    )
    const entry = join(__dirname, 'index.html')
    window = new BrowserWindow({
      width: 1400,
      height: 900,
      minWidth: 720,
      minHeight: 500,
      autoHideMenuBar: true,
      backgroundColor: '#101419',
      webPreferences: {
        sandbox: true,
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: true,
      },
    })
    const content = window.webContents
    content.setWindowOpenHandler(() => ({ action: 'deny' }))
    content.on('will-navigate', (event, url) => {
      if (url !== pathToFileURL(entry).href) event.preventDefault()
    })
    content.on('will-prevent-unload', (event) => {
      const close = dialog.showMessageBoxSync(window, {
        type: 'warning',
        message: 'Остались несохранённые данные. Закрыть без сохранения?',
        buttons: ['Вернуться', 'Закрыть'],
        defaultId: 0,
        cancelId: 0,
      })
      if (close === 1) event.preventDefault()
    })
    await window.loadFile(entry)
  })
  app.on('window-all-closed', () => app.quit())
}
