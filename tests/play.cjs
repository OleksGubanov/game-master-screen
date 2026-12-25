const {_electron}=require('playwright-core'),path=require('node:path'),fs=require('node:fs'),os=require('node:os')
async function launch(root){
 const app=await _electron.launch({executablePath:require('electron'),args:[...(process.platform==='linux'&&!process.env.DISPLAY?['--ozone-platform=headless','--disable-gpu']:[]),path.resolve('dist/app')],env:{...process.env,GMS_PROFILE_ROOT:root},timeout:25000})
 const page=await app.firstWindow({timeout:20000})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.stack.slice(0,700))})
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,250))})
 await app.evaluate(({BrowserWindow})=>{BrowserWindow.getAllWindows()[0].setContentSize(1536,935)})
 page.setDefaultTimeout(8000)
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
 }finally{if(current)await current.app.close().catch(()=>{});fs.rmSync(root,{recursive:true,force:true,maxRetries:2})}
}
module.exports={run}
