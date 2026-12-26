// Run with "node tests/host.cjs" after building. The child tests the real host
// against a minimal page, separate from React and the full application smoke test.
const {spawnSync} = require('node:child_process')
const {join} = require('node:path')
const {once} = require('node:events')
const {setTimeout:wait} = require('node:timers/promises')
const {tmpdir} = require('node:os')
const {mkdtempSync, copyFileSync, readFileSync, writeFileSync, rmSync} = require('node:fs')
const assert = require('node:assert/strict')

if (!process.versions.electron) {
  const root = mkdtempSync(join(tmpdir(),'gms-host-'))
  try {
    const args = process.platform === 'linux' ? ['--ozone-platform=headless','--disable-gpu'] : []
    const child = spawnSync(require('electron'),[...args,__filename],{
      env:{...process.env,GMS_PROFILE_ROOT:root},stdio:'inherit',timeout:45000,
    })
    if (child.error) throw child.error
    assert.equal(child.status,0,'Сбой сквозной проверки Electron')
  } finally { rmSync(root,{recursive:true,force:true,maxRetries:3}) }
} else {
  const {app,BrowserWindow,clipboard,dialog} = require('electron')
  const {newProject,commit,entity} = require('../dist/test/domain.cjs')
  const root = process.env.GMS_PROFILE_ROOT
  assert.ok(root && root !== tmpdir())
  const bundle = join(__dirname,'../dist/app')
  for (const file of ['main.cjs','worker.cjs','preload.cjs','player.cjs','player.html','index.html'])
    copyFileSync(join(bundle,file),join(root,file))
  writeFileSync(join(root,'main.css'),'')
  writeFileSync(join(root,'main.js'),'host.onClose(() => host.allowClose())')
  const fail = err => { console.error(err); app.exit(1) }
  setTimeout(() => fail(Error('Время проверки истекло')),35000)
  app.once('browser-window-created',(_e,win) => {
    win.webContents.once('did-finish-load',() => verify(win).catch(fail))
  })
  async function verify(win) {
    const js = code => win.webContents.executeJavaScript(code)
    const waitFor = async expression => {
      for (let i=0;i<150;i++) {
        if (await js(expression)) return
        await wait(30)
      }
      throw Error('Не дождались ' + expression)
    }
    assert.equal(app.getPath('userData'),join(root,'GMS-SpatialDock-04'))
    assert.equal(await js("window.open('about:blank')===null"),true)
    assert.equal(BrowserWindow.getAllWindows().length,1)
    assert.deepEqual(await js('[typeof require, typeof process, location.href,window.isSecureContext]'),
      ['undefined','undefined','gms://master/index.html',true])
    assert.deepEqual(await js('host.list()'),[])
    const info = await js('var p;host.create("Мир",'+JSON.stringify(newProject())+').then(v=>{p=v;return p.info})')
    assert.equal(info.revision,0)
    const file = await js(`
      var c=document.createElement('canvas'); c.width=900; c.height=300
      var ctx=c.getContext('2d'); ctx.fillStyle='red';ctx.fillRect(0,0,500,300)
      var png=c.toDataURL(), f
      host.put(p.info.id,'Фон.png',Uint8Array.from(atob(png.split(',')[1]),x=>x.charCodeAt(0))).then(o=>f=o)
    `)
    assert.equal(file.mime,'image/png')
    assert.deepEqual(await js('var image=new Image(); image.src=host.media(p.info.id,f.key);image.decode().then(()=>[image.width,image.height])'),[900,300])
    assert.deepEqual(await js('fetch(image.src,{headers:{Range:"bytes=1-4"}}).then(async r=>[r.status,(await r.arrayBuffer()).byteLength])'),[206,4])
    // 100 ms of mono PCM silence. Exercise Chromium metadata, without playing audio.
    const wave = Buffer.alloc(1644)
    wave.write('RIFF'); wave.writeUInt32LE(1636,4); wave.write('WAVEfmt ',8)
    wave.writeUInt32LE(16,16); wave.writeUInt16LE(1,20); wave.writeUInt16LE(1,22)
    wave.writeUInt32LE(8000,24); wave.writeUInt32LE(16000,28); wave.writeUInt16LE(2,32)
    wave.writeUInt16LE(16,34); wave.write('data',36); wave.writeUInt32LE(1600,40)
    const wav = await js('host.put(p.info.id,"Тишина.wav",new Uint8Array('+JSON.stringify([...wave])+'))')
    assert.equal(wav.mime,'audio/wav')
    const data = commit(await js('p.data'),{type:'create',node:entity('asset','Фон',{file})})
    data.drafts.field = 'черновик'
    assert.equal(await js('host.save(p.info.id,0,'+JSON.stringify(data)+')'),1)
    await js('host.backup(p.info.id)')
    const copy = await js('host.restore(p.info.id)')
    assert.notEqual(copy.info.id,info.id)
    assert.equal(copy.data.drafts.field,'черновик')
    // Substitute only the OS path picker. All reads, writes and validation are real.
    let saved
    dialog.showSaveDialog = async (_win,options) => {
      saved = join(root,options.defaultPath)
      return {canceled:false,filePath:saved}
    }
    dialog.showOpenDialog = async () => ({canceled:false,filePaths:[saved]})
    assert.equal(await js('host.exportProject(p.info.id)'),true)
    assert.ok(saved.endsWith('.gms.zip'))
    assert.notEqual(await js('host.importProject().then(o=>o.info.id)'),info.id)
    assert.equal(await js('host.savePNG(png,"Карточка",false)'),true)
    assert.equal(readFileSync(saved).subarray(1,4).toString(),'PNG')
    if (process.platform==='linux' && app.commandLine.getSwitchValue('ozone-platform')==='headless') {
      assert.equal(await js('host.savePNG(png,"Карта",true)'),true)
      assert.equal(await clipboard.has('image/png'),true)
      console.log('OK · виртуальный буфер PNG')
    }
    console.log('OK · профиль, SQLite, медиа, Range, резервная копия, ZIP и PNG')
    await js('var seen=[];host.onOutput(s=>seen.push(s));host.displays().then(ds=>host.connect(ds[0].id,false))')
    await waitFor("seen.at(-1)?.state==='black'")
    const player = BrowserWindow.getAllWindows().find(w=>w!==win)
    assert.notEqual(player.webContents.session,win.webContents.session)
    const playerJS = code => player.webContents.executeJavaScript(code)
    assert.deepEqual(await playerJS('[location.href,typeof host,typeof process,typeof require,document.body.innerHTML]'),
      ['gms://player/player.html','undefined','undefined','undefined',''])
    const blocked = await player.webContents.session.fetch(await js('image.src'))
    assert.equal(blocked.status,404)
    const seq = await js('host.show(png)')
    await waitFor("seen.at(-1)?.state==='confirmed'")
    assert.equal(await js('seen.at(-1).seq'),seq)
    assert.equal(await js('seen.at(-1).png'),await playerJS('document.images[0].src'))
    assert.equal(await playerJS('document.images[0].naturalWidth'),900)
    await js('Promise.all([host.show(png),host.hide()])')
    await waitFor("seen.at(-1)?.state==='black'")
    await wait(150)
    assert.equal(await playerJS('document.body.innerHTML'),'')
    assert.equal(await js('seen.at(-1).state'),'black')
    await js('host.show(png)')
    await waitFor("seen.at(-1)?.state==='confirmed'")
    const loaded = once(win.webContents,'did-finish-load')
    win.webContents.reload()
    await loaded
    assert.ok(player.isDestroyed())
    assert.equal(await js('host.load("'+info.id+'").then(o=>o.data.drafts.field)'),'черновик')
    console.log('OK · изоляция игрока, ACK, отзыв, перезагрузка')
    const closed = once(win,'closed')
    win.close()
    await closed
    console.log('OK · штатное закрытие')
  }
  require(join(root,'main.cjs'))
}
