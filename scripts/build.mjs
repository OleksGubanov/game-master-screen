import {build} from 'esbuild'
import {mkdirSync,existsSync,copyFileSync,readFileSync,writeFileSync,readdirSync,rmSync} from 'node:fs'
import {join} from 'node:path'
const outdir='dist/app',read=p=>readFileSync(p,'utf8')
const {name,productName,version,author,license}=JSON.parse(read('package.json'))
const common={bundle:true,legalComments:'inline',metafile:true,minify:true}
const node={...common,platform:'node',target:'node24',external:['electron'],format:'cjs'}
await build({...node,entryPoints:['src/domain/project.ts'],outfile:'dist/test/domain.cjs'})
if(process.argv.includes('--domain'))process.exit()
await build({...node,entryPoints:['src/workspace/layout.ts','src/workspace/contract.ts'],outdir:'dist/test',outExtension:{'.js':'.cjs'}})
rmSync(outdir,{recursive:true,force:true});mkdirSync(outdir,{recursive:true})
const modules=readdirSync('desktop')
const jobs=[build({...node,entryPoints:modules.filter(f=>f.endsWith('.ts')).map(f=>'desktop/'+f),outdir,outExtension:{'.js':'.cjs'}}),
 build({...common,entryPoints:['src/main.tsx'],outdir,jsx:'automatic',loader:{'.woff2':'dataurl'},platform:'browser',target:'chrome145',define:{'process.env.NODE_ENV':'"production"'}})]
const results=await Promise.all(jobs)
for(const n of modules.filter(f=>/\.(html|js|css)$/.test(f)))copyFileSync('desktop/'+n,join(outdir,n))
copyFileSync('src/index.html',join(outdir,'index.html'))
copyFileSync('LICENSE',join(outdir,'LICENSE'))
writeFileSync(join(outdir,'package.json'),JSON.stringify({name,productName,version,author,license,main:'main.cjs'}))
const pkgs=new Set(results.flatMap(r=>Object.keys(r.metafile.inputs)).filter(n=>n.startsWith('node_modules/')).map(n=>n.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)[0]))
let notices=''
for(const dir of [...pkgs].sort()){
 const {name,version,license,author}=JSON.parse(read(join(dir,'package.json')))
 if(name==='spatialdock'&&version==='26.4.0'){
   notices+='\n\nSpatialDock 26.4.0 · OleksGubanov · Лицензия автором пока не указана.\nhttps://github.com/OleksGubanov/SpatialDock/tree/f1209b1ddeb6b96f32a33f82e76437625b9f759a\n'
   continue
 }
 notices+='\n\n'+name+' '+version+' · '+license+' · '+(author?.name??author??'')+'\n'
 const files=readdirSync(dir).filter(n=>/^(licen[cs]e|ofl|notice|copyright)(\.|$)/i.test(n))
 if(!files.length&&dir.includes('@headless-tree'))notices+=read('licenses/headless-tree.txt');else if(!files.length)throw Error('License file not packaged: '+dir)
 for(const f of files)notices+=read(join(dir,f))+'\n'
}
writeFileSync(join(outdir,'THIRD-PARTY.txt'),notices)
console.log(productName,version,'·',pkgs.size,'пакетов')
