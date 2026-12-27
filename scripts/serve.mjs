import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
const files = {
  '/': 'app/index.html',
  '/index.html': 'app/index.html',
  '/master.js': 'app/master.js',
  '/master.css': 'app/master.css',
  '/screen.html': 'browser-screen.html',
}
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html' }
const port = Number(process.env.PORT || 4174)
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (!Object.hasOwn(files, path)) return res.writeHead(404).end()
  res.setHeader('Content-Type', types[files[path].split('.').pop()] + '; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  if (path === '/screen.html')
    res.setHeader(
      'Content-Security-Policy',
      "sandbox allow-scripts; default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'",
    )
  res.end(await readFile('dist/' + files[path]))
}).listen(port, process.env.HOST || '127.0.0.1', () => console.log('GMS http://127.0.0.1:' + port))
