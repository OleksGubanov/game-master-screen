import { app, BrowserWindow, clipboard, ClipboardItem, dialog, ipcMain, Menu, protocol, session } from 'electron'
import { mkdirSync } from 'node:fs'
import { extname, isAbsolute, join, relative, resolve } from 'node:path'
import { z } from 'zod'
import { openStorage, handle, trusted, masterURL } from './bridge'
import { prepareSession, restrict } from './protocol'
import { decodePNG, installOutput, pngSchema } from './output'
import { fileLimit, fileName, keySchema } from './media'
import { projectName } from './archive'
import { atomicWrite } from './storage'

const folder = resolve(process.env.GMS_PROFILE_ROOT || app.getPath('appData'), 'GMS-Consolidation-02')
mkdirSync(join(folder,'chromium'),{recursive:true,mode:0o700})
app.setPath('userData',folder)
app.setPath('sessionData',join(folder,'chromium'))
protocol.registerSchemesAsPrivileged([
  {scheme:'gms',privileges:{standard:true, secure:true, supportFetchAPI:true, corsEnabled:true, stream:true}},
])

async function launch() {
  Menu.setApplicationMenu(null)
  const master = new BrowserWindow({
    width:1540,height:970,minWidth:860,minHeight:580,show:false,backgroundColor:'#202227',
    title:'GMS Consolidation',autoHideMenuBar:true,
    webPreferences:{session:session.fromPartition('persist:gms-master'), preload:join(__dirname,'preload.cjs'),
      sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,backgroundThrottling:false},
  })
  restrict(master)
  const store = openStorage(folder,master)
  prepareSession('master',store)
  const output = installOutput(master)
  const id = z.uuid()
  const project = z.object({}).passthrough()
  const fileBytes = z.instanceof(Uint8Array).refine(b => b.byteLength > 0 && b.byteLength <= fileLimit)
  handle(master,'world:list',z.tuple([]),() => store('list'))
  handle(master,'world:create',z.tuple([projectName,project]),(name,p) => {output.hide(); return store('create',name,p)})
  handle(master,'world:load',z.tuple([id]),uid => {output.hide(); return store('load',uid)})
  handle(master,'world:save',z.tuple([id,z.int().nonnegative(),project]),(uid,rev,p) => store('save',uid,rev,p))
  handle(master,'world:backup',z.tuple([id]),uid => store('backup',uid))
  handle(master,'world:restore',z.tuple([id]),uid => {output.hide(); return store('restore',uid)})
  handle(master,'file:put',z.tuple([id,fileName,fileBytes]),(uid,name,bytes) => store('put',uid,name,bytes))

  async function destination(name:string, extension:string) {
    const safe = name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/^\.+/,'').slice(0,130) || 'GMS'
    const {canceled,filePath} = await dialog.showSaveDialog(master,{
      defaultPath:safe, filters:[{name:extension.toUpperCase(),extensions:[extension]}],
    })
    if (canceled || !filePath) return
    const rel = relative(folder,resolve(filePath))
    if (!isAbsolute(rel) && !rel.startsWith('..')) throw new Error('Выберите путь вне служебного профиля GMS')
    if (extname(filePath).toLowerCase() !== '.' + extension) throw new Error('Укажите расширение .' + extension)
    return filePath
  }
  handle(master,'world:export',z.tuple([id]),async uid => {
    const name = (await store('list')).find(item => item.id === uid)?.name || 'GMS'
    const path = await destination(name.slice(0,100) + '.gms.zip','zip')
    if (!path) return false
    await store('exportProject',uid,path)
    return true
  })
  handle(master,'world:import',z.tuple([]),async () => {
    const {canceled,filePaths} = await dialog.showOpenDialog(master,{filters:[{name:'GMS',extensions:['zip']}],properties:['openFile']})
    if (canceled || !filePaths[0]) return null
    output.hide()
    return store('importProject',filePaths[0])
  })
  const extensions:Record<string,string> = {
    'image/png':'png', 'image/jpeg':'jpg', 'image/gif':'gif', 'image/webp':'webp',
    'audio/mpeg':'mp3', 'audio/ogg':'ogg', 'audio/mp4':'m4a', 'audio/wav':'wav', 'audio/flac':'flac',
    'application/pdf':'pdf', 'text/markdown':'md','text/plain':'txt',
  }
  handle(master,'file:export',z.tuple([id,keySchema,fileName]),async (uid,key,name) => {
    const {mime} = await store('readFile',uid,key)
    const ext = extensions[mime]
    if (!ext) throw new Error('Неизвестный формат файла')
    const path = await destination(name.replace(/\.[^.]*$/,'').slice(0,100) + '.' + ext,ext)
    if (!path) return false
    await store('exportFile',uid,key,path)
    return true
  })
  handle(master,'file:png',z.tuple([pngSchema,z.string().max(500),z.boolean()]),async (url,name,copy) => {
    const image = decodePNG(url)
    if (copy) {
      const blob = new Blob([new Uint8Array(image.toPNG())], {type:'image/png'})
      await clipboard.write([new ClipboardItem({'image/png':blob})])
      return true
    }
    const path = await destination(name.replace(/\.png$/i,'').slice(0,100) + '.png','png')
    if (!path) return false
    atomicWrite(path,image.toPNG())
    return true
  })

  let closing = false, allow = false, loaded = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const finish = async () => {
    clearTimeout(timer)
    try { await store('close') } catch { /* storage process already unavailable */ }
    allow = true
    if (!master.isDestroyed()) master.destroy()
  }
  master.on('close',e => {
    if (allow || !loaded) return
    e.preventDefault()
    if (closing) return
    closing = true
    output.disconnect()
    master.webContents.send('world:closing')
    timer = setTimeout(async () => {
      if (!closing || master.isDestroyed()) return
      const {response} = await dialog.showMessageBox(master,{
        type:'warning', message:'Сохранение не подтверждено', detail:'При выходе возможна потеря последних правок.',
        buttons:['Продолжить работу','Выйти без подтверждения'],defaultId:0,cancelId:0,
      })
      if (response === 1) await finish()
      else closing = false
    },8000)
  })
  ipcMain.on('world:closed',(event,...args) => {
    if (!closing || args.length || !trusted(event,master,masterURL)) return
    void finish()
  })
  master.webContents.on('render-process-gone',() => { loaded = false })
  app.on('second-instance',() => {
    if (master.isDestroyed()) return
    if (master.isMinimized()) master.restore()
    master.focus()
  })
  await master.loadURL(masterURL)
  loaded = true
  master.show()
}

const headlessLinux = process.platform === 'linux' && app.commandLine.getSwitchValue('ozone-platform') === 'headless'
if (!headlessLinux && !app.requestSingleInstanceLock()) app.quit()
else {
  app.on('window-all-closed',() => app.quit())
  void app.whenReady().then(launch).catch(() => {
    dialog.showErrorBox('GMS Consolidation','Не удалось открыть студию. Проверьте целостность установки и доступ к профилю.')
    app.exit(1)
  })
}
