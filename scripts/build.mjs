import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import pkg from '../package.json' with { type: 'json' }
import pins from '../contracts/pins.json' with { type: 'json' }
const commit = existsSync('REVISION')
  ? readFileSync('REVISION', 'utf8').trim()
  : execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const path = 'modules/scenario'
const result = await build({
  entryPoints: [path + '/demo/main.mjs'],
  bundle: true,
  format: 'iife',
  target: 'chrome124',
  minify: true,
  write: false,
  outdir: 'dist',
  loader: { '.woff2': 'dataurl', '.svg': 'dataurl' },
  legalComments: 'inline',
  define: {
    __VERSION__: JSON.stringify(pkg.version),
    __COMMIT__: JSON.stringify(commit.slice(0, 8)),
  },
})
const find = (ext) => result.outputFiles.find((f) => f.path.endsWith(ext)).text
const read = (p) => readFileSync(p, 'utf8')
const notices = [read('LICENSE')]
for (const [name, entry] of Object.entries(JSON.parse(read('package-lock.json')).packages)) {
  if (!name || entry.dev) continue
  const file = ['LICENSE', 'LICENSE.md'].find((f) => existsSync(name + '/' + f))
  if (!file) throw Error('Missing notice ' + name)
  notices.push(
    name.replace('node_modules/', '') + ' ' + entry.version + '\n' + read(name + '/' + file),
  )
}
const licenses = notices.join('\n\n')
const cards =
  '@scope (.card-surface) {\n' +
  read('.deps/cards/style.css')
    .replaceAll(':root', ':scope')
    .replace("[data-theme='light'] {", ":scope[data-theme='light'],[data-theme='light'] {") +
  '\n}'
const html = read(path + '/demo/index.html')
  .replace('/*bundle*/', () => cards + find('.css'))
  .replace(
    '</body>',
    () =>
      '<pre hidden id="licenses">' +
      licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</pre></body>',
  )
  .replace('/*app*/', () => find('.js').replace(/<\/script/gi, '<\\/script'))
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)
writeFileSync('dist/NOTICES.txt', licenses)
const info = { version: pkg.version, commit, pins, node: process.version }
writeFileSync('dist/build.json', JSON.stringify(info, null, 2) + '\n')
const lib = await build({
  entryPoints: [path + '/src/index.mjs'],
  bundle: true,
  write: false,
  format: 'esm',
  external: ['../../../.deps/cards/core.mjs'],
  metafile: true,
  minify: true,
})
if (Object.keys(lib.metafile.inputs).some((f) => /(demo|tests|\.deps)\//.test(f)))
  throw Error('Unexpected dependency in module')
writeFileSync(
  'dist/scenario.mjs',
  lib.outputFiles[0].text.replaceAll('../../../.deps/cards/core.mjs', '../.deps/cards/core.mjs'),
)
writeFileSync('dist/scenario.css', read(path + '/src/style.css'))
console.log(pkg.name, pkg.version, commit, '· dist/index.html', Buffer.byteLength(html), 'bytes')
