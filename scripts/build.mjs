import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const read = (path) => readFile(path, 'utf8')
const { version } = JSON.parse(await read('package.json'))
const root = 'modules/map/'
const dest = 'dist/GMS-Map-' + version + '.html'
await mkdir('dist', { recursive: true })
const {
  outputFiles: [worker],
} = await build({
  entryPoints: [root + 'src/light-worker.mjs'],
  write: false,
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: true,
})
const workerDefinition = { MAP_LIGHT_WORKER: JSON.stringify(worker.text) }
// Reusable public entry, without the host, fixtures or test instrumentation.
await build({
  entryPoints: [root + 'src/index.mjs'],
  format: 'esm',
  bundle: true,
  outfile: 'dist/map.mjs',
  define: workerDefinition,
  target: 'es2022',
  charset: 'utf8',
})
const css = await Promise.all(
  [
    '.deps/cards/style.css',
    '.deps/dock/dist/themes/base.css',
    '.deps/dock/dist/themes/dark.css',
    root + 'src/map.css',
    root + 'demo/host.css',
  ].map(read),
)
const notices = await Promise.all(
  [
    'LICENSE',
    'node_modules/lucide/LICENSE',
    'node_modules/zod/LICENSE',
    'node_modules/perfect-freehand/LICENSE',
  ].map(read),
)
const template = (await read(root + 'demo/index.html')).replace(
  '</body>',
  () =>
    '<template id="licenses"><pre>' +
    notices.join('\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
    '</pre></template></body>',
)
await writeFile('dist/map.css', css[3])

for (const test of [false, true]) {
  const result = await build({
    entryPoints: [root + 'demo/host.mjs'],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    target: 'chrome120',
    charset: 'utf8',
    define: { ...workerDefinition, GMS_TEST: String(test) },
  })
  const js = result.outputFiles[0].text.replaceAll('</script', '<\\/script')
  const out = template
    .replace('/*CSS*/', () => css.join('\n'))
    .replace('/*JS*/', () => js)
    .replace('__HASH__', createHash('sha256').update(js).digest('base64'))
  if (!test && js.includes('window.probe')) throw Error('Test entry')
  await writeFile(test ? 'dist/check.html' : dest, out)
}
console.log(dest)
