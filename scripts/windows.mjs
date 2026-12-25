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
 ...['package.json','main.cjs','worker.cjs','preload.cjs','index.html','main.js','main.css',
     'player.html','player.cjs','LICENSE','THIRD-PARTY.txt'].map(name=>'resources/app/'+name)])
 assert.ok(files[f]?.length,'Отсутствует файл '+f)
assert.equal(json('dist/app/package.json').main,'main.cjs')
files['START.txt']=Buffer.from([
 'GMS Consolidation '+version+' · Windows 10/11 x64',
 '',
 '1. Распакуйте весь ZIP в отдельную папку. Оставьте GMS.exe рядом с файлами и папками из архива.',
 '2. Запустите GMS.exe. Установка дополнительных программ не требуется.',
 '3. Для своего мира выберите «Импорт проекта». Кнопка «Демо» открывает отдельный учебный пример.',
 '4. Для сохранения нажмите Ctrl+S и дождитесь надписи «Сохранено».',
 '',
 'При следующем запуске откроется последний мир. Список миров доступен по Ctrl+O.',
 'Проекты и медиа хранятся в %APPDATA%\\GMS-Consolidation-02 отдельно от программы.',
 'Для переноса на другой компьютер используйте «Экспорт ZIP» и «Импорт проекта» в меню миров.',
 'Экспорт содержит в том числе закрытые материалы мастера.',
 '',
 'Лицензия GMS и уведомления библиотек находятся в resources\\app\\LICENSE и resources\\app\\THIRD-PARTY.txt.',
 'Исходный код https://github.com/OleksGubanov/game-master-screen/tree/'+(process.env.GITHUB_SHA||'experiment/consolidation'),
 '',
].join('\r\n'))
mkdirSync('artifacts',{recursive:true})
const dest='artifacts/GMS-Consolidation-'+version+'-win-x64.zip'
writeFileSync(dest,zipSync(files,{level:5}))
console.log(dest,createHash('sha256').update(readFileSync(dest)).digest('hex'))
