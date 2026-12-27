const BUILD="6c557d15be26", FILES=["pwa/icon.svg","pwa/icon-192.png","pwa/icon-512.png","app.webmanifest","assets/6c557d15be26/demo.js","assets/6c557d15be26/demo-data.js","assets/6c557d15be26/core.js","assets/6c557d15be26/style.css","assets/6c557d15be26/src/appearance.js","assets/6c557d15be26/src/catalog.js","assets/6c557d15be26/src/classification.js","assets/6c557d15be26/src/composer.js","assets/6c557d15be26/src/definitions.js","assets/6c557d15be26/src/deployment.js","assets/6c557d15be26/src/dock.js","assets/6c557d15be26/src/draft.js","assets/6c557d15be26/src/export.js","assets/6c557d15be26/src/functions.js","assets/6c557d15be26/src/gesture.js","assets/6c557d15be26/src/host.js","assets/6c557d15be26/src/identity.js","assets/6c557d15be26/src/interaction.js","assets/6c557d15be26/src/library.js","assets/6c557d15be26/src/migration.js","assets/6c557d15be26/src/model.js","assets/6c557d15be26/src/picker.js","assets/6c557d15be26/src/pictures.js","assets/6c557d15be26/src/references.js","assets/6c557d15be26/src/resource-ui.js","assets/6c557d15be26/src/seed.js","assets/6c557d15be26/src/sheets.js","assets/6c557d15be26/src/spatial.js","assets/6c557d15be26/src/storage.js","assets/6c557d15be26/src/store.js","assets/6c557d15be26/src/tag-editor.js","assets/6c557d15be26/src/ui.js","index.html"]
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
