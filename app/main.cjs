const {app,BrowserWindow,ipcMain,Menu,screen}=require('electron')
const path=require('node:path')
app.setPath('userData',path.join(app.getPath('appData'),process.argv.includes('--lab-test')?'GMS-Interface-Lab-QA':'GMS-Interface-Lab'))
let master,player
function create(options,page,prefs={}){
 const win=new BrowserWindow({...options,backgroundColor:'#171a20',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,...prefs}})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',event=>event.preventDefault())
 win.loadFile(page)
 return win
}
app.whenReady().then(()=>{
 Menu.setApplicationMenu(null)
 master=create({width:1320,height:820,minWidth:460,minHeight:320},'index.html',{preload:path.join(__dirname,'preload.cjs')})
 master.on('closed',()=>app.quit())
 ipcMain.on('player',event=>{
  if(event.sender!==master.webContents)return
  if(player){player.close();return}
  const display=screen.getAllDisplays().find(d=>d.id!==screen.getDisplayMatching(master.getBounds()).id)
  player=create(display?{...display.bounds,fullscreen:true}:{width:760,height:460},'player.html',{partition:'lab-public'})
  player.on('closed',()=>{player=null})
  player.webContents.on('before-input-event',(_,k)=>{if(k.key==='Escape')player?.close()})
 })
})
