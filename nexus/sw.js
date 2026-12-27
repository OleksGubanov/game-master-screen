const BUILD="f60d89b7247e", FILES=["pwa/icon.svg","pwa/icon-192.png","pwa/icon-512.png","app.webmanifest","assets/f60d89b7247e/demo.js","assets/f60d89b7247e/core.js","assets/f60d89b7247e/style.css","assets/f60d89b7247e/src/composer.js","assets/f60d89b7247e/src/deployment.js","assets/f60d89b7247e/src/draft.js","assets/f60d89b7247e/src/gesture.js","assets/f60d89b7247e/src/host.js","assets/f60d89b7247e/src/library.js","assets/f60d89b7247e/src/model.js","assets/f60d89b7247e/src/picker.js","assets/f60d89b7247e/src/references.js","assets/f60d89b7247e/src/seed.js","assets/f60d89b7247e/src/spatial.js","assets/f60d89b7247e/src/storage.js","assets/f60d89b7247e/src/store.js","assets/f60d89b7247e/src/ui.js","index.html"]
// Build injects a content ID and a same-scope list of immutable shell resources.
const scope = self.registration.scope
const prefix = 'nexus-shell:' + scope + ':'
const cacheName = prefix + BUILD
const urls = FILES.map((path) => new URL(path, scope).href)
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })))
      const html = await cache.match(scope + 'index.html')
      if (!(await html.text()).includes('content="' + BUILD + '"')) {
        await caches.delete(cacheName)
        throw Error('Publishing still in progress')
      }
    })(),
  ),
)
// No skipWaiting: don't replace the runtime underneath an active editor.
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(scope)) return
  const url = new URL(e.request.url)
  if (e.request.mode === 'navigate') {
    url.search = ''
    if (url.href === scope) url.pathname += 'index.html'
  }
  if (!urls.includes(url.href)) return
  e.respondWith(
    caches.open(cacheName).then(async (cache) => (await cache.match(url.href)) || fetch(e.request)),
  )
})
