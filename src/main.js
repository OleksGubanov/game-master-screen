'use strict'

const { app, BrowserWindow, ipcMain, dialog, screen, Menu, shell } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { randomUUID } = require('node:crypto')
const { readDocument, saveDocument, revision } = require('./document')

const fs = require('node:fs')
const { storage, replace, profileMode, maxSize } = require('./storage')

// Выбираем расположение до ready и до блокировки второго экземпляра.
const exeDir = path.dirname(process.execPath)
const flag = path.join(exeDir, 'portable.ini')
let portable = false, nextPortable = null
try {
  const marker = app.isPackaged && fs.existsSync(flag) ? fs.readFileSync(flag, 'utf8') : null
  portable = profileMode(process.argv, marker)
  if (marker !== null) nextPortable = profileMode([], marker)
  if (portable) {
    const directory = path.join(exeDir, 'Профиль')
    fs.mkdirSync(directory, { recursive: true })
    fs.accessSync(directory, fs.constants.W_OK)
    app.setPath('userData', directory)
    app.setPath('sessionData', directory)
  }
} catch (err) {
  dialog.showErrorBox('Профиль недоступен', 'Проверьте portable.ini и права записи. Перенесите папку программы в доступное место.\n' + err.message)
  process.exit(1)
}

const root = app.getPath('userData')
const library = storage(root)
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
  } else if (source?.recent) {
    file = await library.lookup(source.recent, 'recent')
  } else file = documents.get(source)?.file
  if (!file) return null
  const { bytes, version } = await readDocument(file).catch(err => {
    if (err.code === 'ENOENT') throw Error('Файл перемещён. Откройте его заново через «Открыть .gmadv».')
    throw err
  })
  return { ...register(file, version), bytes }
})

expose('storage:list', async () => ({ ...await library.list(), root, portable, nextPortable }))
expose('storage:folder', () => shell.openPath(root))
expose('storage:mode', async enable => {
  if (nextPortable === null || typeof enable !== 'boolean') throw Error('Настройка доступна в переносимой сборке')
  await replace(flag, enable ? 'portable' : 'system')
  nextPortable = enable
})
expose('storage:forget', id => library.forget(id))
expose('storage:remember', key => {
  const doc = documents.get(key)
  if (doc) return library.remember(doc.file)
})
expose('storage:backup', async id => (await readDocument(await library.lookup(id, 'backups'))).bytes)

expose('profile:load', async () => {
  const result = await dialog.showOpenDialog(master, {
    filters: [{ name: 'Профиль ширмы', extensions: ['zip'] }], properties: ['openFile']
  })
  if (result.canceled) return null
  const file = result.filePaths[0]
  if (await revision(file) === null) throw Error('Архив не найден')
  return fs.promises.readFile(file)
})
expose('profile:save', async bytes => {
  if (!(bytes instanceof Uint8Array) || bytes.length >= maxSize) throw Error('Профиль слишком большой')
  const { canceled, filePath } = await dialog.showSaveDialog(master, {
    defaultPath: 'Профиль_ширмы.zip', filters: [{ name: 'Профиль ширмы', extensions: ['zip'] }]
  })
  if (canceled) return false
  if (path.extname(filePath).toLowerCase() !== '.zip') throw Error('Выберите ZIP')
  await replace(filePath, bytes)
  return true
})

expose('adventure:write', async (key, bytes, recovery = false) => {
  if (writing) throw Error('Дождитесь окончания записи')
  writing = true
  try {
    if (recovery && key) throw Error('Для восстановления нужен новый файл')
    let doc = documents.get(key)
    if (key && !doc) throw Error('Откройте проект повторно')
    if (!doc) {
      const { canceled, filePath } = await dialog.showSaveDialog(master, {
        filters, defaultPath: recovery ? 'Восстановлено.gmadv' : 'Приключение.gmadv'
      })
      if (canceled) return null
      doc = { file: filePath, version: await revision(filePath) }
      if (recovery && doc.version) throw Error('Для восстановления выберите свободное имя')
    }
    doc.version = await saveDocument(doc.file, bytes, doc.version, library.backup)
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
  let audience = null
  const togglePlayer = mode => {
    if (!audience || audience.isDestroyed()) return
    audience.setFullScreen(mode === false ? false : !audience.isFullScreen())
  }
  expose('display:toggle-master', mode => {
    const full = mode === false ? false : !master.isFullScreen()
    master.setFullScreen(full)
    return full
  })
  expose('display:toggle-player', togglePlayer)
  const targets = new Map()
  const updateDisplays = () => {
    if (!master || master.isDestroyed()) return
    const displays = screen.getAllDisplays()
    const current = screen.getDisplayMatching(master.getBounds()).id
    for (const [child, id] of targets) {
      const target = displays.find(d => d.id === id)
      if (!target || id === current) child.destroy()
      else if (child.isFullScreen()) child.setBounds(target.bounds)
    }
    master.webContents.send('display:change')
  }
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed'])
    screen.on(event, updateDisplays)
  Menu.setApplicationMenu(null)
  master = new BrowserWindow({
    width: 1440, height: 900, minWidth: 860, minHeight: 540,
    backgroundColor: '#123e39',
    webPreferences: { ...prefs, preload: path.join(__dirname, 'preload.js') }
  })
  master.on('moved', updateDisplays)
  master.webContents.setWindowOpenHandler(({ url, frameName }) => {
    const player = url === 'about:blank'
    if (!player && !url.startsWith('blob:null/') && !url.startsWith('blob:file:'))
      return { action: 'deny' }
    const target = player && screen.getAllDisplays().find(d => frameName === 'players-' + d.id)
    if (player && frameName.startsWith('players-') &&
        (!target || target.id === screen.getDisplayMatching(master.getBounds()).id))
      return { action: 'deny' }
    return { action: 'allow', overrideBrowserWindowOptions: {
      autoHideMenuBar: true, backgroundColor: '#000000', webPreferences: prefs,
      ...(target ? { ...target.bounds, fullscreen: true } : {})
    } }
  })
  master.webContents.on('did-create-window', (child, { frameName }) => {
    if (frameName.startsWith('players-') || frameName === 'audience-manual') {
      audience = child
      child.once('closed', () => { if (audience === child) audience = null })
      child.webContents.on('before-input-event', (event, input) => {
        if (audience !== child || input.type !== 'keyDown' || input.isAutoRepeat) return
        if (input.key === 'Escape' && child.isFullScreen()) {
          event.preventDefault()
          child.setFullScreen(false)
        } else if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
          event.preventDefault()
          togglePlayer()
        }
      })
    }
    if (frameName.startsWith('players-')) targets.set(child, Number(frameName.slice(8)))
    child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    child.webContents.on('will-navigate', e => e.preventDefault())
    const closeChild = () => { if (!child.isDestroyed()) child.destroy() }
    child.once('closed', () => { targets.delete(child); master.off('closed', closeChild) })
    master.once('closed', closeChild)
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
