import { _electron as electron, expect } from '@playwright/test'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
const profile = mkdtempSync(join(tmpdir(), 'gms-unified-'))
const evidence = process.env.GMS_EVIDENCE
if (evidence) mkdirSync(evidence, { recursive: true })
const errors = []
let app, page
async function launch(production = false) {
  app = await electron.launch({
    args: [
      '--disable-gpu',
      ...(process.platform === 'linux' && !process.env.DISPLAY
        ? ['--ozone-platform=headless', '--screen-info={1460x960}']
        : []),
      resolve(production ? 'dist/app' : 'dist/test-app'),
    ],
    executablePath: process.env.ELECTRON_BIN,
    env: { ...process.env, GMS_TEST_PROFILE: profile },
    timeout: 18000,
  })
  page = await app.firstWindow()
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.stack?.slice(0, 400))
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text().slice(0, 240))
      console.log(errors.at(-1))
    }
  })
  await page.locator('.pw-control').waitFor()
  if (!production) await page.waitForFunction(() => !!window.gmsTest)
}
const shot = async (name, p = page) => {
  if (evidence) await p.screenshot({ path: join(evidence, name + '.png') })
}
const button = (name) => page.getByRole('button', { name, exact: true })
const go = (fn) => page.evaluate(fn)
const status = (text) =>
  expect(page.locator('.pw-control .badge')).toHaveText(text, { timeout: 9000 })
const black = (w) =>
  w.evaluate(() => {
    const c = document.querySelector('canvas')
    return c
      ?.getContext('2d')
      .getImageData(0, 0, c.width, c.height)
      .data.every((x, i) => (i % 4 === 3 ? x === 255 : x === 0))
  })
async function connect() {
  const next = app.waitForEvent('window', { timeout: 8000 })
  await button('Подключить').click()
  const screen = await next
  await status('Скрыто')
  assert.equal(await black(screen), true)
  return screen
}
try {
  await launch()
  for (const selector of ['.mw', '.sc-app', '.dock', '.pw-prep', '.pw-control'])
    await expect(page.locator(selector).first()).toBeVisible()
  assert.equal(await go(() => gmsTest.world.list().some((n) => n.kind === 'node')), false)
  await shot('start')
  console.log('U01 Clean profile, five visible areas')
  const editor = page.getByRole('textbox', { name: 'Текст полотна' })
  await editor.locator('p').first().click()
  await page.keyboard.type('Keeper')
  await page.keyboard.press('Shift+Home')
  await button('Ссылка · Ctrl+K').click()
  await expect(page.getByLabel('Имя нового узла')).toHaveValue('Keeper')
  await button('Создать узел и ссылку').click()
  const link = editor.locator('.sc-link')
  await expect(link).toHaveText('Keeper')
  await link.locator('.sc-jump').click()
  const id = await go(() => gmsTest.world.list().find((i) => i.kind === 'node').id)
  assert.equal(await go(() => gmsTest.cards.get('cards').captureState().target), id)
  console.log('U02 Text selection creates reference and opens same card')
  await go(() => {
    const { maps, move, store, cards } = gmsTest,
      d = maps.get('atlas'),
      id = cards.get('cards').captureState().target
    move(store, d.map.id, [id], { x: 18, y: 12 }, { place: true })
    d.v.selection = [id]
    d.section('objects')
  })
  await button('Добавить ресурс').click()
  await page.locator('.mw-ask input').fill('Energy')
  await page.locator('.mw-ask button.primary').click()
  await page.locator('.mw-ask button.primary').click()
  await button('Уменьшить · Energy').click()
  await expect(link).toContainText('Energy 9/10')
  await shot('resource')
  await page.locator('.dock button[title="Урон · Energy"]').click()
  await expect(link).toContainText('Energy 8/10')
  await expect(page.locator('.mw-meter strong')).toHaveText('8 / 10')
  console.log('U03 Map ↔ Cards ↔ Scenario, single linked resource')
  const positions = await go(()=>{
    const {maps, move, store, cards, world}=gmsTest
    const id=cards.get('cards').captureState().target, d=maps.get('atlas')
    const x=()=>store.get('nodes',id).blocks.find(b=>b.kind==='identification').location.x
    move(store,d.map.id,[id],{x:22,y:14})
    world.update(id,{summary:'HIDDEN_FACT'})
    store.undo('data','map')
    const before=x()
    store.redo('data','map')
    return [before,x(),world.resolve({kind:'node',target:id}).summary]
  })
  assert.deepEqual(positions,[18,22,'HIDDEN_FACT'])
  console.log('U04 Spatial undo and redo preserve later Scenario fact')
  await link.locator('.sc-more').click()
  await button('Убрать ссылку').click()
  await expect(link).toHaveCount(0)
  assert.equal(await go(()=>gmsTest.world.list().filter(i=>i.kind==='node').length),1)
  await page.locator('.sc-app button[title*="Ctrl+Z"]').first().click()
  await expect(link).toHaveCount(1)
  console.log('U05 Unlink keeps world target, undo restores reference')
  const second=await go(()=>{
    const {split,maps,run}=gmsTest
    const key=split('gms.map.workspace')
    const a=maps.get('atlas'),b=maps.get(key)
    b.setCamera({x:8,y:10,zoom:1.75})
    if(a.cam.zoom===b.cam.zoom)throw Error('camera collision')
    run({type:'undo'})
    if(gmsTest.core.layout.areas.some(a=>a.id===key) || b.root.isConnected)throw Error('Map still visible')
    run({type:'redo'})
    if(maps.get(key).cam.zoom!==1.75)throw Error('Camera lost')
    return key
  })
  const gmWindow=await app.browserWindow(page)
  await gmWindow.evaluate(w=>w.setSize(980,700))
  await expect(page.locator('.mw')).toHaveCount(2)
  await shot('compact')
  await gmWindow.evaluate(w=>w.setSize(1420,920))
  console.log('U06 Two Map docks, independent cameras, close and restore, resize')
  const asset=await go(async()=>{
    const {providers,library,cardHost,maps}=gmsTest
    const c=document.createElement('canvas')
    c.width=320;c.height=200
    const g=c.getContext('2d')
    g.fillStyle='#457458';g.fillRect(0,0,320,200)
    g.fillStyle='#1c465d';g.fillRect(30,0,60,200)
    const blob=await new Promise(r=>c.toBlob(r))
    const key=await providers.import(new File([blob],'PRIVATE_FILENAME.png',{type:'image/png'}))
    if(!library.resolve('media',key)||!cardHost.assets.select(key).startsWith('data:image/'))throw Error('Lost image')
    const d=maps.get('atlas')
    d.edit('background',m=>{m.image=key})
    return key
  })
  console.log('U07 Imported image ID shared with Scenario, Cards, Map and Presentation')
  await go(async () => {
    const { maps, store, io, providers } = gmsTest,
      d = maps.get('atlas')
    d.show = false
    d.refresh()
    providers.permission('map-' + d.map.id, true)
    await io.flush()
  })
  await app.close()
  await launch()
  await expect(page.locator('.sc-link')).toContainText('Energy 8/10')
  assert.equal(await go(() => gmsTest.cards.get('cards').captureState().target), id)
  assert.equal(await go(() => gmsTest.maps.get('atlas').map.public), true)
  console.log('U14 Project reopened in new process')
  const reloaded=await go(()=>({
    cameras:[...gmsTest.maps.values()].map(d=>[d.id,d.cam.zoom]),
    file:gmsTest.maps.get('atlas').map.image,live:gmsTest.module.director.session,
    names:gmsTest.world.list().map(i=>i.name),show:gmsTest.capture().show.scenes[0].layers[0].id
  }))
  assert.ok(reloaded.cameras.some(([key,zoom])=>key===second&&zoom===1.75))
  assert.equal(reloaded.file,asset)
  assert.equal(reloaded.live,0)
  assert.ok(reloaded.names.includes('PRIVATE_FILENAME.png'))
  assert.ok(reloaded.show.startsWith('map-'))
  assert.equal(await go(async()=>{
    const {load,save,db,io,replace,capture}=gmsTest
    await io.flush()
    const active=await load(db)
    const invalid=capture()
    invalid.show.version=-1
    const failures=await Promise.allSettled([
      replace(invalid),save(db,{},active.revision-1,true),save(db,{bad:()=>{}},active.revision,true)
    ])
    const final=await load(db)
    return failures.every(r=>r.status==='rejected') && active.revision===final.revision &&
      JSON.stringify(active.data)===JSON.stringify(final.data)&&!!(await load(db,'backup'))
  }),true)
  console.log('U08 Real IndexedDB abort, corrupt import, stale CAS, backup and previous active intact')
  await app.evaluate(({ipcMain})=>{
    globalThis.shows=[]
    ipcMain.on('show',(_,packet)=>globalThis.shows.push(packet))
  })
  let screen = await connect()
  assert.deepEqual(await screen.evaluate(()=>[typeof presentationHost,typeof require,typeof process,typeof gmsTest,!!opener]),
    ['undefined','undefined','undefined','undefined',false])
  const publicWindow=await app.browserWindow(screen)
  assert.deepEqual(await publicWindow.evaluate(async w=>{
    const p=w.webContents.getLastWebPreferences()
    return [p.contextIsolation,p.nodeIntegration,p.sandbox,(await w.webContents.session.fetch('gms://master/master.js')).status]
  }),[true,false,true,404])
  await go(()=>{
    const {store,maps,cards,world,capture}=gmsTest
    const d=maps.get('atlas'),id=cards.get('cards').captureState().target
    store.transact('node.visibility',tx=>{tx.edit('nodes',id).secret=false})
    d.edit('visibility',(m,w)=>{
      m.tokens[id].public=true
      m.tokens[id].fields=['identification/name']
      w.zones[m.zone].light.enabled=true
      m.fog.strokes.push({kind:'brush',points:[{x:8,y:4}],radius:3,cover:true})
    })
    const scene=capture().first
    const doc=structuredClone(world.read(scene))
    const para=text=>({type:'paragraph',content:[{type:'text',text}]})
    const piece=(value,shared)=>({type:'piece',attrs:{id:crypto.randomUUID(),kind:'text',shared,group:''},content:[para(value)]})
    doc.content.push(piece('PUBLIC_TEXT',true),piece('HIDDEN_SCENE',false))
    world.edit(scene).apply(doc)
  })
  assert.equal(await black(screen),true)
  assert.equal(await app.evaluate(()=>globalThis.shows.length),0)
  console.log('U09 Black, isolated player; preparation sends zero packets')
  await page.locator('.pw-control').getByText('Показать', { exact: true }).click()
  await status('В эфире')
  assert.equal(await black(screen), false)
  await shot('live', screen)
  await page.locator('#bar .blackout').click()
  await status('Скрыто')
  assert.equal(await black(screen), true)
  console.log('U10 Real player canvas, live map, black ACK')
  // Compare projections at two real recipient resolutions and one HiDPI buffer.
  const modes=await go(async()=>{
    const {providers,capture,maps}=gmsTest
    const source=capture().show.scenes[0].layers[0],d=maps.get('atlas')
    const resolve=async(mode,width,height)=>{
      const l={...source,mode,camera:{x:16,y:10,zoom:1.4}}
      const {value}=await providers.sources.resolve(l,{width,height})
      const img=new Image()
      img.src=value
      await img.decode()
      if(img.width!==width||img.height!==height)throw Error('Projection size')
      return value
    }
    const fixed=await resolve('fixed',640,360)
    const follow=await resolve('follow',640,360)
    d.setCamera({x:10,y:11,zoom:2})
    const next=await resolve('follow',640,360)
    const again=await resolve('fixed',640,360)
    await resolve('fit',480,640)
    await resolve('free',1280,720)
    return [fixed===again,follow!==next]
  })
  assert.deepEqual(modes,[true,true])
  for(const mode of ['follow','fixed','free']){
    assert.ok(await page.evaluate(mode=>{
      const {module,capture}=gmsTest
      const scene=capture().show.scenes[0]
      scene.layers[0].mode=mode
      return module.director.publish(scene)
    },mode))
    await status('В эфире')
    assert.equal(await black(screen),false)
  }
  const snapshot=await go(async()=>{
    const {providers,capture,module}=gmsTest
    const scene=capture().show.scenes[0], l=scene.layers[0]
    const permit=providers.epoch(l.id)
    const frame=await providers.sources.resolve(l,{width:640,height:360},true)
    const img=new Image()
    img.src=frame.value
    await img.decode()
    const canvas=document.createElement('canvas')
    canvas.width=640
    canvas.height=360
    canvas.getContext('2d').drawImage(img,0,0)
    const id=await providers.snapshot(l,canvas,permit)
    providers.permission(id,true)
    l.id=id
    if(!module.director.publish(scene))throw Error('Snapshot rejected')
    return id
  })
  await status('В эфире')
  assert.equal(await black(screen),false)
  console.log('U10 Fit, follow, fixed, free, snapshot, fog/light/token map; 640x360, 1280x720, 480x640')
  await go(()=>gmsTest.module.director.toggleFreeze())
  await status('Заморожено')
  await go(()=>gmsTest.providers.permission('map-'+gmsTest.maps.get('atlas').map.id,false))
  await status('Доступ отозван')
  assert.ok(await black(screen))
  assert.equal(await page.evaluate(snapshot=>{
    const {providers,maps}=gmsTest
    providers.permission('map-'+maps.get('atlas').map.id,true)
    return providers.sources.allowed({id:snapshot})
  },snapshot),false)
  const count=await app.evaluate(()=>globalThis.shows.length)
  await go(async()=>{
    const {providers,capture,module}=gmsTest
    const scene=capture().show.scenes[0],id=scene.layers[0].id
    const src=providers.sources.items.get(id),read=src.read
    let release
    src.read=()=>new Promise(r=>release=r)
    if(!module.director.publish(scene))throw Error('Expected publication')
    src.read=read
    providers.permission(id,false)
    release('data:image/png;base64,AAAA')
    await Promise.resolve()
  })
  await status('Доступ отозван')
  assert.ok(await black(screen))
  assert.equal(await app.evaluate(()=>globalThis.shows.length),count)
  console.log('U12 Revoked pending frame and frozen snapshot, denied after regrant')
  await go(()=>{
    const {providers,cards,capture,module}=gmsTest
    const id='card-'+cards.get('cards').captureState().target
    const tools=document.createElement('div')
    providers.sources.items.get(id).tools(tools)
    const label=[...tools.querySelectorAll('label')].find(l=>l.textContent.endsWith('· Имя'))
    if(!label)throw Error('No public name field')
    label.querySelector('input').click()
    providers.permission(id,true)
    const scene=capture().show.scenes[0]
    scene.layers[0].id=id
    if(!module.director.publish(scene))throw Error('Card rejected')
  })
  await status('В эфире')
  assert.equal(await black(screen),false)
  const card=await app.evaluate(()=>globalThis.shows.at(-1))
  assert.match(card.scene.layers[0].value,/Keeper/)
  assert.doesNotMatch(JSON.stringify(card),/Energy|HIDDEN|PRIVATE_FILENAME/)
  await go(()=>{
    const {providers,capture,module}=gmsTest
    const raw=capture(),id='scene-'+raw.first
    const scene=raw.show.scenes[0]
    scene.layers[0].id=id
    providers.permission(id,true)
    if(!module.director.publish(scene))throw Error('Scenario rejected')
  })
  await status('В эфире')
  assert.equal(await black(screen),false)
  const text=await app.evaluate(()=>globalThis.shows.at(-1))
  assert.equal(text.scene.layers[0].value,'PUBLIC_TEXT')
  assert.equal(await app.evaluate(()=>globalThis.shows.every(packet=>
    !/HIDDEN_|PRIVATE_FILENAME|projectId|resources|file:\/\//.test(JSON.stringify(packet)))),true)
  console.log('U11 Actual IPC whitelist, selected card name and public paragraph, private metadata excluded')
  await publicWindow.evaluate(w=>w.webContents.forcefullyCrashRenderer())
  await status('Связь потеряна')
  screen=await connect()
  await screen.close()
  await status('Окно не подключено')
  screen=await connect()
  await go(()=>gmsTest.providers.permission('map-'+gmsTest.maps.get('atlas').map.id,true))
  await button('Показать').click()
  await status('В эфире')
  await go(()=>gmsTest.io.flush())
  page.once('dialog',dialog=>dialog.accept())
  const nav=page.waitForEvent('load',{timeout:12000})
  await go(()=>gmsTest.replace(gmsTest.blank())).catch(e=>{
    if(!/context was destroyed|frame was detached/i.test(e.message))throw e
  })
  await nav
  await page.waitForFunction(()=>!!window.gmsTest)
  await status('Окно не подключено')
  assert.equal(app.windows().length,1)
  assert.equal(await go(()=>gmsTest.world.list().filter(i=>i.kind==='node').length),0)
  await connect()
  console.log('U13 Crash, close, black reconnect, replacing project disconnects and clears all editors')
  assert.deepEqual(errors, [])
} catch (e) {
  if (page && !page.isClosed()) {
    await shot('failure')
    console.error(await go(() => document.querySelector('#notice')?.textContent))
  }
  throw e
} finally {
  await app?.close().catch(() => {})
}
