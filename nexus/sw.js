const BUILD="10e020ee51db", FILES=["pwa/icon.svg","pwa/icon-192.png","pwa/icon-512.png","app.webmanifest","assets/10e020ee51db/demo.js","assets/10e020ee51db/core.js","assets/10e020ee51db/style.css","assets/10e020ee51db/src/appearance.js","assets/10e020ee51db/src/composer.js","assets/10e020ee51db/src/deployment.js","assets/10e020ee51db/src/dock.js","assets/10e020ee51db/src/draft.js","assets/10e020ee51db/src/functions.js","assets/10e020ee51db/src/gesture.js","assets/10e020ee51db/src/host.js","assets/10e020ee51db/src/identity.js","assets/10e020ee51db/src/interaction.js","assets/10e020ee51db/src/library.js","assets/10e020ee51db/src/migration.js","assets/10e020ee51db/src/model.js","assets/10e020ee51db/src/picker.js","assets/10e020ee51db/src/references.js","assets/10e020ee51db/src/resource-ui.js","assets/10e020ee51db/src/seed.js","assets/10e020ee51db/src/sheets.js","assets/10e020ee51db/src/spatial.js","assets/10e020ee51db/src/storage.js","assets/10e020ee51db/src/store.js","assets/10e020ee51db/src/ui.js","index.html"]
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
