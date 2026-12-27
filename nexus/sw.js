const BUILD="7f4dd44dcb34", FILES=["pwa/icon.svg","pwa/icon-192.png","pwa/icon-512.png","app.webmanifest","assets/7f4dd44dcb34/demo.js","assets/7f4dd44dcb34/demo-host.js","assets/7f4dd44dcb34/spatial-host.js","assets/7f4dd44dcb34/spatial-sdk.js","assets/7f4dd44dcb34/demo-data.js","assets/7f4dd44dcb34/core.js","assets/7f4dd44dcb34/style.css","assets/7f4dd44dcb34/src/appearance.js","assets/7f4dd44dcb34/src/catalog.js","assets/7f4dd44dcb34/src/chrome.js","assets/7f4dd44dcb34/src/classification.js","assets/7f4dd44dcb34/src/composer.js","assets/7f4dd44dcb34/src/definitions.js","assets/7f4dd44dcb34/src/deployment.js","assets/7f4dd44dcb34/src/dock.js","assets/7f4dd44dcb34/src/draft.js","assets/7f4dd44dcb34/src/export.js","assets/7f4dd44dcb34/src/functions.js","assets/7f4dd44dcb34/src/gesture.js","assets/7f4dd44dcb34/src/history.js","assets/7f4dd44dcb34/src/host.js","assets/7f4dd44dcb34/src/identity.js","assets/7f4dd44dcb34/src/interaction.js","assets/7f4dd44dcb34/src/library.js","assets/7f4dd44dcb34/src/migration.js","assets/7f4dd44dcb34/src/model.js","assets/7f4dd44dcb34/src/output-canvas.js","assets/7f4dd44dcb34/src/output.js","assets/7f4dd44dcb34/src/picker.js","assets/7f4dd44dcb34/src/pictures.js","assets/7f4dd44dcb34/src/project.js","assets/7f4dd44dcb34/src/projection.js","assets/7f4dd44dcb34/src/references.js","assets/7f4dd44dcb34/src/resource-ui.js","assets/7f4dd44dcb34/src/resources.js","assets/7f4dd44dcb34/src/seed.js","assets/7f4dd44dcb34/src/sheets.js","assets/7f4dd44dcb34/src/spatial.js","assets/7f4dd44dcb34/src/storage.js","assets/7f4dd44dcb34/src/store.js","assets/7f4dd44dcb34/src/tag-editor.js","assets/7f4dd44dcb34/src/tag-graph.js","assets/7f4dd44dcb34/src/template-editor.js","assets/7f4dd44dcb34/src/ui.js","assets/7f4dd44dcb34/src/workspace.js","assets/7f4dd44dcb34/src/world.js","index.html"]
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
