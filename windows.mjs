import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {unzipSync,zipSync} from 'fflate'
const json=p=>JSON.parse(readFileSync(p,'utf8'))
const {devDependencies:{electron:v},version}=json('package.json')
const file='electron-v'+v+'-win32-x64.zip',input=process.env.GMS_ELECTRON_ZIP||'dist/'+file
if(!process.env.GMS_ELECTRON_ZIP)execFileSync('curl'+(process.platform==='win32'?'.exe':''),['-fsSL','--retry','3','-o',input,'https://github.com/electron/electron/releases/download/v'+v+'/'+file],{stdio:'inherit'})
const bin=readFileSync(input)
if(createHash('sha256').update(bin).digest('hex')!==json('node_modules/electron/checksums.json')[file])throw Error('Не совпадает контрольная сумма Electron')
const files=unzipSync(bin)
const exe=Buffer.from(files['electron.exe'].buffer,files['electron.exe'].byteOffset,files['electron.exe'].byteLength)
const pe=exe.readUInt32LE(0x3c)
assert.equal(exe.readUInt16LE(0),0x5a4d,'MZ')
assert.equal(exe.readUInt32LE(pe),0x4550,'PE')
assert.equal(exe.readUInt16LE(pe+4),0x8664,'Windows x64')
files['GMS.exe']=exe
delete files['electron.exe']
delete files['resources/default_app.asar']
for(const f of readdirSync('dist/app'))files['resources/app/'+f]=readFileSync('dist/app/'+f)
for(const f of ['GMS.exe','resources.pak','icudtl.dat','ffmpeg.dll','v8_context_snapshot.bin',
 'locales/ru.pak','locales/en-US.pak','LICENSE','LICENSES.chromium.html',
 ...readdirSync('dist/app').map(name=>'resources/app/'+name)])
 assert.ok(files[f]?.length,'Отсутствует файл '+f)
assert.equal(json('dist/app/package.json').main,'main.cjs')
files['START.txt']=Buffer.from('Распакуйте весь архив. Запустите GMS.exe. Профиль %APPDATA%/GMS-Interface-Lab. Исходники https://github.com/OleksGubanov/game-master-screen/tree/'+process.env.GITHUB_SHA)
mkdirSync('portable',{recursive:true})
for(const [name,content] of Object.entries(files)){
 if(name.endsWith('/'))continue
 mkdirSync('portable/'+name.split('/').slice(0,-1).join('/'),{recursive:true})
 writeFileSync('portable/'+name,content)
}
