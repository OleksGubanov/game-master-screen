import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { build } from 'esbuild'
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const filename = 'dist/GMS-Object-Cards-' + version + '.html'
const out = await build({
  entryPoints: ['demo.mjs'],
  write: false,
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  charset: 'utf8',
})
const css = await readFile('style.css', 'utf8')
const icon = 'data:image/svg+xml;base64,' + (await readFile('pwa/icon.svg')).toString('base64')
const html = (await readFile('index.html', 'utf8'))
  .replace('./pwa/icon.svg', icon)
  .replace('<link rel="stylesheet" href="style.css" />', () => '<style>' + css + '</style>')
  .replace(
    '<script type="module" src="demo.mjs"></script>',
    () => '<script>' + out.outputFiles[0].text.replaceAll('</script', '<\\/script') + '</script>',
  )
if (html.includes('src="demo.mjs"') || html.includes('href="style.css"'))
  throw Error('Unbundled entry')
await mkdir('dist', { recursive: true })
await writeFile(filename, html)
console.log(filename)
