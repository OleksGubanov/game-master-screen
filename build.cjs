const fs=require('node:fs')
const dir='dist/app/'
fs.mkdirSync(dir,{recursive:true})
for(const file of ['index.html','main.cjs','preload.cjs','player.html','ridge.svg','LICENSE'])
 fs.copyFileSync(file==='LICENSE'?file:'app/'+file,dir+file)
const {name,version,license,devDependencies}=require('./package.json')
fs.writeFileSync(dir+'package.json',JSON.stringify({name,version,license,main:'main.cjs'}))
fs.writeFileSync(dir+'THIRD-PARTY.txt',['react','react-dom','scheduler','lucide-react','@fontsource-variable/golos-text'].map(n=>n+'\n'+fs.readFileSync(require.resolve(n+'/package.json').replace(/package.json$/,'LICENSE'),'utf8')).join('\n'))
require('esbuild').buildSync({define:{LAB_PROBE:JSON.stringify(process.env.LAB_PROBE==='1')},entryPoints:['app/main.jsx'],outfile:dir+'main.js',bundle:true,minify:true,loader:{'.woff2':'dataurl'}})
