import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const types = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.html': 'text/html',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
}
export function serve(port = 8000) {
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    const file = path === '/' ? 'index.html' : path.slice(1)
    try {
      if (
        file !== 'docs/INTERFACE_PROTOTYPE_26.5.0.html' &&
        !/^((src|pwa)\/)?[\w.-]+\.(mjs|css|html|svg|png)$/.test(file)
      )
        throw Error()
      const data = await readFile(new URL(file, import.meta.url))
      res
        .writeHead(200, {
          'Content-Type':
            types[extname(file)] + (extname(file) === '.png' ? '' : '; charset=utf-8'),
          'Cache-Control': 'no-store',
        })
        .end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
  return server.listen(port, '127.0.0.1')
}
if (process.argv[1] === new URL(import.meta.url).pathname || process.argv[1]?.endsWith('serve.mjs'))
  serve().on('listening', () => console.log('http://127.0.0.1:8000'))
