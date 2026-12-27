import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
const port = Number(process.env.PORT || 4173)
const host = process.env.HOST || '127.0.0.1'
createServer(async (req, res) => {
  if (!['/', '/index.html'].includes(req.url.split('?')[0])) return res.writeHead(404).end()
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(await readFile('dist/index.html'))
}).listen(port, host, () => console.log('http://' + host + ':' + port))
