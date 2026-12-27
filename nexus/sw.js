const BUILD="bed1aa59e1db", FILES=["pwa/icon.svg","pwa/icon-192.png","pwa/icon-512.png","app.webmanifest","assets/bed1aa59e1db/demo.js","assets/bed1aa59e1db/demo-host.js","assets/bed1aa59e1db/demo-data.js","assets/bed1aa59e1db/core.js","assets/bed1aa59e1db/style.css","assets/bed1aa59e1db/src/appearance.js","assets/bed1aa59e1db/src/catalog.js","assets/bed1aa59e1db/src/chrome.js","assets/bed1aa59e1db/src/classification.js","assets/bed1aa59e1db/src/composer.js","assets/bed1aa59e1db/src/definitions.js","assets/bed1aa59e1db/src/deployment.js","assets/bed1aa59e1db/src/dock.js","assets/bed1aa59e1db/src/draft.js","assets/bed1aa59e1db/src/export.js","assets/bed1aa59e1db/src/functions.js","assets/bed1aa59e1db/src/gesture.js","assets/bed1aa59e1db/src/history.js","assets/bed1aa59e1db/src/host.js","assets/bed1aa59e1db/src/identity.js","assets/bed1aa59e1db/src/interaction.js","assets/bed1aa59e1db/src/library.js","assets/bed1aa59e1db/src/migration.js","assets/bed1aa59e1db/src/model.js","assets/bed1aa59e1db/src/output-canvas.js","assets/bed1aa59e1db/src/output.js","assets/bed1aa59e1db/src/picker.js","assets/bed1aa59e1db/src/pictures.js","assets/bed1aa59e1db/src/references.js","assets/bed1aa59e1db/src/resource-ui.js","assets/bed1aa59e1db/src/resources.js","assets/bed1aa59e1db/src/seed.js","assets/bed1aa59e1db/src/sheets.js","assets/bed1aa59e1db/src/spatial.js","assets/bed1aa59e1db/src/storage.js","assets/bed1aa59e1db/src/store.js","assets/bed1aa59e1db/src/tag-editor.js","assets/bed1aa59e1db/src/template-editor.js","assets/bed1aa59e1db/src/ui.js","assets/bed1aa59e1db/src/workspace.js","index.html"]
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
