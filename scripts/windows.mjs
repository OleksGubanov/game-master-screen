import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {unzipSync,zipSync} from 'fflate'
const json=p=>JSON.parse(readFileSync(p,'utf8'))
const {devDependencies:{electron:v},version}=json('package.json')
const file='electron-v'+v+'-win32-x64.zip',input=process.env.GMS_ELECTRON_ZIP||'dist/'+file
if(!process.env.GMS_ELECTRON_ZIP)execFileSync('curl'+(process.platform==='win32'?'.exe':''),['-fL','--retry','3','-o',input,'https://github.com/electron/electron/releases/download/v'+v+'/'+file])
const bin=readFileSync(input)
if(createHash('sha256').update(bin).digest('hex')!==json('node_modules/electron/checksums.json')[file])throw Error('Не совпадает контрольная сумма Electron')
const files=unzipSync(bin)
files['GMS Foundation.exe']=files['electron.exe'];delete files['electron.exe'];delete files['resources/default_app.asar']
for(const f of readdirSync('dist/app'))files['resources/app/'+f]=readFileSync('dist/app/'+f)
files['START.txt']=Buffer.from('GMS Foundation '+version+'\r\nExtract ALL files to a writable folder, start GMS Foundation.exe. Data: %APPDATA%/GMS-Foundation-01.\r\n')
mkdirSync('artifacts',{recursive:true})
const dest='artifacts/GMS-Foundation-'+version+'-win-x64.zip'
writeFileSync(dest,zipSync(files,{level:5}))
console.log(dest,createHash('sha256').update(readFileSync(dest)).digest('hex'))
