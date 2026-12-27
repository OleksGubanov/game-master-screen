import { OutputLink, viewport } from '../modules/presentation/src/protocol.mjs'
export function browserHost() {
  let notify = () => {},
    win,
    port,
    timer,
    last
  const disconnect = (kind = 'offline') => {
    link.stop()
    clearInterval(timer)
    port?.close()
    port = null
    win?.close()
    win = null
    notify({ kind })
  }
  const link = new OutputLink({
    notify: (e) => notify(e),
    deliver: (p) => port.postMessage(p),
    disconnect,
    capture: (img) =>
      typeof img === 'string' && img.startsWith('data:image/png;base64,') ? img : null,
  })
  const attach = (e) => {
    if (!win || e.source !== win || e.data !== 'screen-ready' || !e.ports[0] || port) return
    const current = (port = e.ports[0])
    port.onmessage = ({ data }) => {
      if (current !== port) return
      if (data === 'pulse') last = Date.now()
      else if (data === 'black') link.black()
      else if (viewport(data)) link.start(data)
      else if (data?.ack) link.ack(data.ack, data.image)
    }
  }
  window.addEventListener('message', attach)
  window.addEventListener('pagehide', () => disconnect())
  return {
    list: async () => ({ displays: [{ id: 'test', name: 'Тестовое окно' }], shortcut: false }),
    listen(fn) {
      notify = fn
      return () => {
        notify = () => {}
        window.removeEventListener('message', attach)
      }
    },
    connect() {
      disconnect()
      win = window.open('screen.html', '_blank', 'popup,width=900,height=550')
      if (!win) return disconnect('error')
      last = Date.now()
      timer = setInterval(() => {
        if (!win || win.closed) return disconnect()
        if (Date.now() - last > 6000) return disconnect('error')
        port?.postMessage('pulse')
      }, 600)
    },
    send(p) {
      if (!link.send(p) && link.session === p.session) disconnect('error')
    },
    disconnect,
    black: () => link.black(),
  }
}
