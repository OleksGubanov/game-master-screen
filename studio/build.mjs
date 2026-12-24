import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
const pkg = JSON.parse(readFileSync('package.json'))
const dir = 'dist/studio/'
mkdirSync(dir, { recursive: true })
const worker=await build({entryPoints:['studio/data/worker.ts'],write:false,bundle:true,minify:true})
const { outputFiles } = await build({
  entryPoints: ['studio/main.tsx'],
  outdir: 'dist',
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'inline',
  platform: 'browser',
  format: 'iife',
  target: 'chrome120',
  jsx: 'automatic',
  loader: { '.ogg': 'dataurl', '.webp': 'dataurl', '.woff2': 'dataurl' },
  define: { __ZIP_WORKER__:JSON.stringify(worker.outputFiles[0].text), 'process.env.NODE_ENV': '"production"', __VERSION__: JSON.stringify(pkg.version) },
})
const content = (ext) => outputFiles.find((f) => f.path.endsWith(ext)).text
const licenses = [
  'react',
  'react-dom',
  'lucide-react',
  '@fontsource-variable/golos-text',
  '@fontsource-variable/lora',
  'immer',
  'fflate',
  'zod',
  'scheduler',
]
  .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n\n')
writeFileSync(
  dir + 'index.html',
  `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; worker-src blob:; connect-src https: data:; font-src data:; media-src data: blob:; object-src 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Ширма · Студия ${pkg.version}</title><style>${content('.css')}</style></head><body><div id="root"></div><script>${content('.js').replace(/<\/script/gi, '<\\/script')}</script><!--${licenses.replaceAll('--', '—')}--></body></html>`,
)
writeFileSync(
  dir + 'package.json',
  JSON.stringify({
    name: pkg.name,
    productName: pkg.build.productName,
    author: pkg.author,
    description: pkg.description,
    version: pkg.version,
    main: 'main.cjs',
    license: pkg.license,
  }),
)
copyFileSync('studio/preload.cjs', dir + 'preload.cjs')
copyFileSync('studio/main.cjs', dir + 'main.cjs')
copyFileSync('LICENSE', dir + 'LICENSE')
