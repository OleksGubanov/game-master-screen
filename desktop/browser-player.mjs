import { receiveFrames, dimensions } from '../modules/presentation/src/render.mjs'
if (opener) {
  const { port1, port2 } = new MessageChannel()
  opener.postMessage('screen-ready', '*', [port2])
  window.opener = null
  let last = Date.now()
  const send = (data) => port1.postMessage(data)
  const { receive, clear } = receiveFrames((ack, canvas) =>
    send({ ack, image: canvas?.toDataURL() }),
  )
  port1.onmessage = ({ data }) => (data === 'pulse' ? (last = Date.now()) : receive(data))
  addEventListener('resize', () => send(dimensions()))
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || (e.ctrlKey && e.shiftKey && e.code === 'KeyB')) send('black')
  })
  const timer = setInterval(() => {
    if (Date.now() - last > 5000) {
      clearInterval(timer)
      clear()
      port1.close()
      window.close()
    } else send('pulse')
  }, 850)
  send(dimensions())
}
