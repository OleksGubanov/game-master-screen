const {_electron}=require('playwright-core'),path=require('node:path'),fs=require('node:fs'),os=require('node:os')
const assert=require('node:assert/strict')
async function launch(root){
 const packaged=process.env.GMS_TEST_EXE
 const args=process.platform==='linux'&&!process.env.DISPLAY?['--ozone-platform=headless','--disable-gpu']:[]
 const env={...process.env,GMS_PROFILE_ROOT:root}
 if(packaged){
  // Keep the packaged process outside the checkout, without development tools.
  for(const key of Object.keys(env))if(/^(NODE_PATH|ELECTRON_OVERRIDE_DIST_PATH)$/i.test(key))delete env[key]
  if(process.platform==='win32'){
   for(const key of Object.keys(env))if(/^path$/i.test(key))delete env[key]
   env.PATH=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot
  }
 }else args.push(path.resolve('dist/app'))
 const app=await _electron.launch({executablePath:packaged||require('electron'),args,env,
  cwd:packaged?path.dirname(packaged):process.cwd(),timeout:45000})
 let page
 try{
  page=await app.firstWindow({timeout:30000})
  if(packaged){
   const actual=await app.evaluate(({app})=>[app.isPackaged,process.arch,process.execPath,app.getAppPath(),app.getPath('userData')])
   assert.deepEqual(actual,[true,'x64',packaged,path.join(path.dirname(packaged),'resources','app'),path.join(root,'GMS-Consolidation-02')])
   console.log('OK · запуск из распакованной папки',actual[2],actual[1])
  }
 }catch(err){await app.close().catch(()=>{});throw err}
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.stack.slice(0,700))})
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,250))})
 await app.evaluate(({BrowserWindow})=>{BrowserWindow.getAllWindows()[0].setContentSize(1536,935)})
 page.setDefaultTimeout(process.env.CI?25000:8000)
 return {app,page,errors}
}
async function run(fn){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'foundation-e2e-'))
 let current
 const start=async()=>current=await launch(root)
 try{await fn(await start(),start,root)}
 catch(err){
  if(current)console.log((await current.page.locator('body').innerText({timeout:1000}).catch(()=>'' )).slice(0,850))
  throw err
 }finally{if(current)await current.app.close().catch(()=>{});fs.rmSync(root,{recursive:true,force:true,maxRetries:6})}
}
module.exports={run}
