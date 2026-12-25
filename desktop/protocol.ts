import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { session, type BrowserWindow } from 'electron'
import type { StorageRequest } from './bridge'

const masterFiles:Record<string,string> = {
  '/index.html':'text/html; charset=utf-8', '/main.css':'text/css; charset=utf-8',
  '/main.js':'application/javascript; charset=utf-8',
}
const playerFiles:Record<string,string> = { '/player.html':'text/html; charset=utf-8' }
const denied = () => new Response(null,{status:404})

function reply(content: Uint8Array, mime: string, request: Request) {
  const headers = new Headers({
    'Content-Type':mime, 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin', 'Accept-Ranges':'bytes',
  })
  const range = request.headers.get('Range')
  let part = content
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range)
    const start = match?.[1] ? Number(match[1]) : Math.max(content.length - Number(match?.[2]), 0)
    const end = match?.[1] && match?.[2] ? Math.min(Number(match[2]),content.length - 1) : content.length - 1
    if (!match || !Number.isSafeInteger(start) || start > end) {
      headers.set('Content-Range','bytes */' + content.length)
      return new Response(null,{headers,status:416})
    }
    headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + content.length)
    part = content.subarray(start,end+1)
  }
  headers.set('Content-Length',String(part.length))
  return new Response(request.method === 'HEAD' ? null : part as Uint8Array<ArrayBuffer>, {headers,status:range ? 206 : 200})
}

export function prepareSession(role: 'master'|'player', storage?: StorageRequest) {
  const ses = session.fromPartition(role === 'master' ? 'persist:gms-master' : 'gms-player')
  ses.setPermissionCheckHandler(() => false)
  ses.setPermissionRequestHandler((_wc,_permission,callback) => callback(false))
  ses.setDevicePermissionHandler(() => false)
  ses.on('will-download', e => e.preventDefault())
  ses.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*','file://*/*']},
    (_details,callback) => callback({cancel:true}))
  ses.protocol.handle('gms', async request => {
    try {
      const url = new URL(request.url)
      if (url.host !== role || url.username || url.password || url.search || url.hash ||
          !['GET','HEAD'].includes(request.method)) return denied()
      const files = role === 'master' ? masterFiles : playerFiles
      if (Object.hasOwn(files, url.pathname))
        return reply(await readFile(join(__dirname, url.pathname.slice(1))), files[url.pathname], request)
      const match = /^\/media\/([a-f0-9-]{36})\/([a-f0-9]{64})$/.exec(url.pathname)
      if (match && role === 'master' && storage) {
        const {mime,bytes} = await storage('readFile',match[1],match[2])
        if (mime.startsWith('image/') || mime.startsWith('audio/')) return reply(bytes,mime,request)
        // Non-media documents can only be retrieved through the save-file dialog.
      }
    } catch { /* avoid exposing filesystem details */ }
    return denied()
  })
  return ses
}

export function restrict(win: BrowserWindow) {
  const wc = win.webContents
  wc.setWindowOpenHandler(() => ({action:'deny'}))
  wc.on('will-navigate', e => e.preventDefault())
  wc.on('will-frame-navigate', e => e.preventDefault())
  wc.on('will-attach-webview', e => e.preventDefault())
  wc.on('before-input-event', (e,k) => {
    if (k.key === 'F5' || k.key === 'F12' || ((k.control || k.meta) && k.key.toLowerCase() === 'r')) e.preventDefault()
  })
}
