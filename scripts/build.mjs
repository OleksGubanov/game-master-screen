import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

export async function build(output = 'dist/nexus') {
  const files = new Map()
  const source = [
    'demo.mjs',
    'demo-host.mjs',
    'spatial-host.mjs',
    'spatial-sdk.mjs',
    'demo-data.mjs',
    'core.mjs',
    'style.css',
    ...(await readdir('src'))
      .sort()
      .filter((name) => name.endsWith('.mjs'))
      .map((name) => 'src/' + name),
  ]
  const hash = createHash('sha256')
  const template = await readFile('index.html', 'utf8')
  const worker = await readFile('pwa/worker.js', 'utf8')
  hash
    .update(template)
    .update(worker)
    .update(await readFile(new URL(import.meta.url)))
  for (const path of source) {
    const content = (await readFile(path, 'utf8'))
      .replaceAll(".mjs'", ".js'")
      .replaceAll('.mjs"', '.js"')
    files.set(path.replace(/\.mjs$/, '.js'), content)
    hash.update(path).update(content)
  }
  const fixed = ['pwa/icon.svg', 'pwa/icon-192.png', 'pwa/icon-512.png', 'pwa/app.webmanifest']
  const published = new Map()
  for (const path of fixed) {
    const bytes = await readFile(path)
    hash.update(bytes)
    published.set(path === 'pwa/app.webmanifest' ? 'app.webmanifest' : path, bytes)
  }
  const id = hash.digest('hex').slice(0, 12)
  for (const [path, contents] of files) published.set('assets/' + id + '/' + path, contents)
  published.set(
    'index.html',
    template
      .replace('content="local"', 'content="' + id + '"')
      .replace('<title>', '<link rel="manifest" href="./app.webmanifest" />\n    <title>')
      .replace('"style.css"', '"./assets/' + id + '/style.css"')
      .replace('"demo.mjs"', '"./assets/' + id + '/demo.js"'),
  )
  published.set(
    'sw.js',
    'const BUILD=' +
      JSON.stringify(id) +
      ', FILES=' +
      JSON.stringify([...published.keys()]) +
      '\n' +
      worker,
  )
  await rm(output, { recursive: true, force: true })
  for (const [path, contents] of published) {
    const target = join(output, path)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, contents)
  }
  return id
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log('Object Cards /nexus/', await build())
