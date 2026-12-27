import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
const port = Number(process.env.PORT || 3000)
const html = readFileSync('dist/GMS-Map-26.1.0.html')
createServer((req, res) => {
  if (req.url !== '/') {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(html)
}).listen(port, '0.0.0.0', () => console.log('http://localhost:' + port))
