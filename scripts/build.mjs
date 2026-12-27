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
const root = 'modules/presentation'
const read = (p) => readFileSync(p, 'utf8')
const sha = existsSync('REVISION')
  ? read('REVISION').trim()
  : execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const out = 'dist/app'
mkdirSync(out, { recursive: true })
const node = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external: ['electron'],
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
copyFileSync(root + '/demo/index.html', out + '/index.html')
writeFileSync(
  out + '/package.json',
  JSON.stringify({
    name: pkg.name,
    productName: 'GMS Presentation',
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
const bundle = await build({
  ...web,
  entryPoints: [root + '/demo/main.mjs'],
  outfile: out + '/master.js',
  loader: { '.woff2': 'dataurl', '.jpg': 'dataurl', '.webm': 'dataurl' },
  define: { __BUILD__: JSON.stringify(pkg.version + ' · ' + sha.slice(0, 8)) },
  metafile: true,
})
const player = await build({ ...web, entryPoints: ['desktop/browser-player.mjs'], write: false })
const html = read('desktop/screen.html')
  .replace("default-src 'none';", "default-src 'none'; script-src 'unsafe-inline';")
  .replace('</body>', () => '<script>' + player.outputFiles[0].text + '</script></body>')
writeFileSync('dist/browser-screen.html', html)
await build({
  ...web,
  minify: false,
  format: 'esm',
  entryPoints: [root + '/src/index.mjs'],
  outfile: 'dist/presentation.mjs',
})
copyFileSync(root + '/src/style.css', 'dist/presentation.css')
const licenses = []
const deps = new Set(
  Object.keys(bundle.metafile.inputs)
    .filter((p) => p.startsWith('node_modules/'))
    .map((p) => p.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)[0]),
)
for (const dir of [...deps].sort()) {
  const { name, version } = JSON.parse(read(dir + '/package.json'))
  const notices = readdirSync(dir).filter((n) =>
    /^(licen[cs]e|ofl|notice|copyright)([.-]|$)/i.test(n),
  )
  if (name === 'tweakpane' && !notices.length) {
    licenses.push(
      name + ' ' + version,
      read('.deps/map/modules/map/licenses/tweakpane-' + version + '.txt'),
    )
    continue
  }
  if (!notices.length) throw Error(dir)
  licenses.push(name + ' ' + version, ...notices.map((f) => read(dir + '/' + f)))
}
writeFileSync(
  out + '/NOTICES.txt',
  licenses.join('\n\n') + '\n\n' + read(root + '/demo/CREDITS.md'),
)
console.log('GMS Presentation', pkg.version, sha, 'dependencies', deps.size)
