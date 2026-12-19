'use strict'

const { app, BrowserWindow, ipcMain, dialog, screen, Menu } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { randomUUID } = require('node:crypto')
const { readDocument, saveDocument, revision } = require('./document')

const home = path.join(__dirname, '..', 'index.html')
const filters = [{ name: 'Game Master Adventure', extensions: ['gmadv'] }]
const prefs = { contextIsolation: true, sandbox: true, nodeIntegration: false }
const documents = new Map()
let master, ready = false, writing = false
const argument = argv => argv.find(v => !v.startsWith('-') && /\.gmadv$/i.test(v))
let pending = argument(process.argv)

function offerDocument(file) {
  if (!file) return
  pending = path.resolve(file)
  if (ready) master.webContents.send('adventure:open')
}

function expose(name, handler) {
  ipcMain.handle(name, (event, ...args) => {
    if (event.senderFrame !== master.webContents.mainFrame ||
        event.senderFrame.url !== pathToFileURL(home).href) throw Error('Только для окна мастера')
    return handler(...args)
  })
}

function register(file, version) {
  const key = randomUUID()
  documents.set(key, { file, version })
  return { key, name: path.basename(file) }
}

expose('adventure:read', async source => {
  let file
  if (source === 'pending') {
    ready = true
    file = pending && path.resolve(pending)
    pending = null
  } else if (source === 'picker') {
    const result = await dialog.showOpenDialog(master, { filters, properties: ['openFile'] })
    file = result.filePaths[0]
  } else file = documents.get(source)?.file
  if (!file) return null
  const { bytes, version } = await readDocument(file)
  return { ...register(file, version), bytes }
})

expose('adventure:write', async (key, bytes) => {
  if (writing) throw Error('Дождитесь окончания записи')
  writing = true
  try {
    let doc = documents.get(key)
    if (key && !doc) throw Error('Откройте проект повторно')
    if (!doc) {
      const { canceled, filePath } = await dialog.showSaveDialog(master, {
        filters, defaultPath: 'Приключение.gmadv'
      })
      if (canceled) return null
      doc = { file: filePath, version: await revision(filePath) }
    }
    doc.version = await saveDocument(doc.file, bytes, doc.version)
    return key ? { key, name: path.basename(doc.file) } : register(doc.file, doc.version)
  } finally {
    writing = false
  }
})

expose('display:list', () => ({
  current: screen.getDisplayMatching(master.getBounds()).id,
  screens: screen.getAllDisplays().map(({ id, label, bounds }) => ({ id, label, ...bounds }))
}))

function start() {
  Menu.setApplicationMenu(null)
  master = new BrowserWindow({
    width: 1440, height: 900, minWidth: 860, minHeight: 540,
    backgroundColor: '#123e39',
    webPreferences: { ...prefs, preload: path.join(__dirname, 'preload.js') }
  })
  master.webContents.setWindowOpenHandler(({ url, frameName }) => {
    const player = url === 'about:blank'
    if (!player && !url.startsWith('blob:null/') && !url.startsWith('blob:file:'))
      return { action: 'deny' }
    const target = player && screen.getAllDisplays().find(d => frameName === 'players-' + d.id)
    return { action: 'allow', overrideBrowserWindowOptions: {
      autoHideMenuBar: true, backgroundColor: '#000000', webPreferences: prefs,
      ...(target ? { ...target.bounds, fullscreen: true } : {})
    } }
  })
  master.webContents.on('did-create-window', child => {
    child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    child.webContents.on('will-navigate', e => e.preventDefault())
    master.once('closed', () => { if (!child.isDestroyed()) child.destroy() })
  })
  master.webContents.on('will-navigate', e => e.preventDefault())
  master.on('closed', () => app.quit())
  master.loadFile(home)
}

if (process.platform === 'win32' && !app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', (_, argv) => {
    if (master?.isMinimized()) master.restore()
    master?.focus()
    offerDocument(argument(argv))
  })
  app.whenReady().then(start)
}
