import { build } from 'esbuild'
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  existsSync,
  readdirSync,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import pkg from '../package.json' with { type: 'json' }
import pins from '../contracts/pins.json' with { type: 'json' }
const testing = process.env.GMS_TEST === '1'
const read = (p) => readFileSync(p, 'utf8')
const sha = existsSync('REVISION')
  ? read('REVISION').trim()
  : execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const out = testing ? 'dist/test-app' : 'dist/app'
mkdirSync(out, { recursive: true })
const node = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external: ['electron'],
  define: { __TEST__: JSON.stringify(testing) },
  minifySyntax: !testing,
  target: 'node24',
}
for (const entry of ['main', 'player'])
  await build({
    ...node,
    entryPoints: ['desktop/' + entry + '.mjs'],
    outfile: out + '/' + entry + '.cjs',
  })
copyFileSync('desktop/master.cjs', out + '/master.cjs')
copyFileSync('desktop/screen.html', out + '/screen.html')
copyFileSync('LICENSE', out + '/LICENSE')
copyFileSync('desktop/index.html', out + '/index.html')
writeFileSync(
  out + '/package.json',
  JSON.stringify({
    name: pkg.name,
    productName: 'GMS Unified',
    version: pkg.version,
    main: 'main.cjs',
    license: pkg.license,
  }),
)
writeFileSync(
  out + '/build.json',
  JSON.stringify(
    { sha, pins, version: pkg.version, electron: pkg.devDependencies.electron },
    null,
    2,
  ),
)
const web = {
  bundle: true,
  minify: true,
  target: 'chrome125',
  platform: 'browser',
  legalComments: 'inline',
}
const worker = await build({
  ...web,
  entryPoints: ['modules/map/src/light-worker.mjs'],
  write: false,
  format: 'iife',
  metafile: true,
})
const bundle = await build({
  ...web,
  entryPoints: ['desktop/studio.mjs'],
  outfile: out + '/master.js',
  loader: { '.woff2': 'dataurl', '.jpg': 'dataurl', '.webm': 'dataurl', '.ogg': 'dataurl' },
  define: {
    MAP_LIGHT_WORKER: JSON.stringify(worker.outputFiles[0].text),
    __TEST__: JSON.stringify(testing),
    __BUILD__: JSON.stringify(pkg.version + ' · ' + sha.slice(0, 8)),
  },
  metafile: true,
})
const licenses = []
const deps = new Set(
  Object.keys({ ...bundle.metafile.inputs, ...worker.metafile.inputs })
    .filter((p) => p.startsWith('node_modules/'))
    .map((p) => p.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)[0]),
)
for (const dir of [...deps].sort()) {
  const { name, version } = JSON.parse(read(dir + '/package.json'))
  const notices = readdirSync(dir).filter((n) =>
    /^(licen[cs]e|ofl|notice|copyright)([.-]|$)/i.test(n),
  )
  if (name === 'tweakpane' && !notices.length) {
    licenses.push(name + ' ' + version, read('modules/map/licenses/tweakpane-' + version + '.txt'))
    continue
  }
  if (!notices.length) throw Error(dir)
  licenses.push(name + ' ' + version, ...notices.map((f) => read(dir + '/' + f)))
}
writeFileSync(out + '/NOTICES.txt', licenses.join('\n\n') + '\n\n' + read('docs/SOURCES.md'))
console.log('GMS Unified', pkg.version, sha, 'dependencies', deps.size)
