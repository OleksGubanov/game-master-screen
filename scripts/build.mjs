import { build } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const id = process.env.GMS_EXPERIMENT ?? pkg.gmsExperiment
if (typeof id !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(id)) {
  throw new Error('GMS_EXPERIMENT должен начинаться с буквы и содержать до 40 символов a–z, 0–9 или дефис.')
}

const dir = 'dist/app'
rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
const worker = await build({
  entryPoints: ['src/zip/worker.ts'], bundle: true, write: false, minify: true,
})
await build({
  entryPoints: ['src/main.tsx'],
  outdir: dir,
  bundle: true,
  minify: true,
  legalComments: 'inline',
  platform: 'browser',
  format: 'iife',
  target: 'chrome120',
  jsx: 'automatic',
  loader: { '.ogg': 'dataurl', '.webp': 'dataurl', '.woff2': 'dataurl' },
  define: {
    __ZIP_WORKER__: JSON.stringify(worker.outputFiles[0].text),
    __VERSION__: JSON.stringify(pkg.version),
    __EXPERIMENT__: JSON.stringify(id),
    'process.env.NODE_ENV': '"production"',
  },
})

const licenses = [
  'react', 'react-dom', 'scheduler', 'lucide-react', '@fontsource-variable/golos-text',
  '@fontsource-variable/lora', 'immer', 'fflate', 'zod',
].map(name => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
writeFileSync(dir + '/THIRD-PARTY.txt', licenses.join('\n\n'))

const manifest = {
  name: pkg.name + '-' + id,
  productName: 'GMS Next ' + id,
  author: pkg.author,
  description: pkg.description,
  version: pkg.version,
  main: 'main.cjs',
  license: pkg.license,
}
writeFileSync(dir + '/package.json', JSON.stringify(manifest, null, 2) + '\n')
copyFileSync('src/index.html', dir + '/index.html')
copyFileSync('electron/preload.cjs', dir + '/preload.cjs')
copyFileSync('electron/main.cjs', dir + '/main.cjs')
copyFileSync('LICENSE', dir + '/LICENSE')
console.log(manifest.productName, '→', dir)
