const BUILD="75d99e60e448", FILES=["pwa/icon.svg","pwa/icon-192.png","pwa/icon-512.png","app.webmanifest","assets/75d99e60e448/demo.js","assets/75d99e60e448/demo-host.js","assets/75d99e60e448/spatial-host.js","assets/75d99e60e448/spatial-sdk.js","assets/75d99e60e448/demo-data.js","assets/75d99e60e448/core.js","assets/75d99e60e448/style.css","assets/75d99e60e448/src/appearance.js","assets/75d99e60e448/src/catalog.js","assets/75d99e60e448/src/chrome.js","assets/75d99e60e448/src/classification.js","assets/75d99e60e448/src/composer.js","assets/75d99e60e448/src/definitions.js","assets/75d99e60e448/src/deployment.js","assets/75d99e60e448/src/dock.js","assets/75d99e60e448/src/draft.js","assets/75d99e60e448/src/export.js","assets/75d99e60e448/src/functions.js","assets/75d99e60e448/src/gesture.js","assets/75d99e60e448/src/history.js","assets/75d99e60e448/src/host.js","assets/75d99e60e448/src/identity.js","assets/75d99e60e448/src/interaction.js","assets/75d99e60e448/src/library.js","assets/75d99e60e448/src/migration.js","assets/75d99e60e448/src/model.js","assets/75d99e60e448/src/output-canvas.js","assets/75d99e60e448/src/output.js","assets/75d99e60e448/src/picker.js","assets/75d99e60e448/src/pictures.js","assets/75d99e60e448/src/project.js","assets/75d99e60e448/src/projection.js","assets/75d99e60e448/src/references.js","assets/75d99e60e448/src/resource-ui.js","assets/75d99e60e448/src/resources.js","assets/75d99e60e448/src/seed.js","assets/75d99e60e448/src/sheets.js","assets/75d99e60e448/src/spatial.js","assets/75d99e60e448/src/storage.js","assets/75d99e60e448/src/store.js","assets/75d99e60e448/src/tag-editor.js","assets/75d99e60e448/src/template-editor.js","assets/75d99e60e448/src/ui.js","assets/75d99e60e448/src/workspace.js","assets/75d99e60e448/src/world.js","index.html"]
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
// Only the last window can explicitly consent to replacing its runtime.
self.addEventListener('message', (e) => {
  if (e.data !== 'apply-update' || !e.source?.url.startsWith(scope)) return
  e.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      if (tabs.some((tab) => tab.url.startsWith(scope) && tab.id !== e.source.id)) {
        e.ports[0]?.postMessage('busy')
        return
      }
      await self.skipWaiting()
    })(),
  )
})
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
