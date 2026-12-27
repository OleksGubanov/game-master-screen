import assert from 'node:assert/strict'
import { launch } from './launch.mjs'

const { page, close, errors } = await launch()
try {
  const opened = page.waitForEvent('popup')
  await page.evaluate(() => {
    window.screenTest = open('about:blank')
  })
  const screen = await opened
  screen.on('pageerror', (e) => errors.push(e.message))
  await screen.evaluate(async (url) => {
    const { publicReceiver } = await import(url)
    window.messages = []
    const receive = publicReceiver((frame) => {
      document.body.textContent = frame?.label ?? ''
      if (frame?.images.length) {
        const img = document.createElement('img')
        img.src = frame.images[0]
        document.body.append(img)
      }
    })
    addEventListener(
      'message',
      ({ ports }) => {
        opener = null
        ports[0].onmessage = ({ data }) => {
          messages.push(data)
          receive(data)
        }
      },
      { once: true },
    )
  }, new URL('/core.mjs', page.url()).href)
  const secret = await page.evaluate(async () => {
    const { Store, publicSource } = await import('/core.mjs')
    const { labSeed } = await import('/demo-data.mjs')
    const { publicPicture } = await import('/src/workspace.mjs')
    const s = new Store(labSeed())
    const n = s.values('nodes').find((n) => n.blocks.some((b) => b.images?.length))
    const b = n.blocks.find((b) => b.images?.length)
    const item = b.images[0]
    const clean = new WeakMap()
    await publicPicture(item, clean)
    const channel = new MessageChannel()
    screenTest.postMessage('open', location.origin, [channel.port2])
    const send = (payload) => channel.port1.postMessage(payload)
    let old
    const source = publicSource(
      s,
      (data) => {
        if (data.frame) old = data
        send(data)
      },
      clean,
    )
    source.publish({
      id: n.id,
      label: 'Спутник',
      allowed: true,
      images: [{ block: b.id, picture: item.id }],
    })
    window.hideFrame = () => {
      source.dispose()
      send(old)
    }
    return { id: n.id, image: item.image }
  })
  await screen.waitForSelector('img')
  const { width, message } = await screen.evaluate(async () => {
    await document.images[0].decode()
    return { width: document.images[0].naturalWidth, message: messages[0] }
  })
  assert(width > 0 && width <= 360)
  assert.deepEqual(Object.keys(message.frame), ['label', 'fields', 'images'])
  assert(!JSON.stringify(message).includes(secret.id))
  assert.notEqual(message.frame.images[0], secret.image)
  await page.evaluate(() => hideFrame())
  await screen.waitForFunction(() => messages.length === 3)
  assert.equal(await screen.locator('body').innerText(), '')
  assert.equal(await screen.locator('img').count(), 0)
  assert.deepEqual(errors, [])
  console.log(
    '✓ second window received only a public label and re-encoded PNG, revoke clears pixels and rejects replay',
  )
} finally {
  await close()
}
