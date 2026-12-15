const cacheName = 'road-1000-v5'
const assets = [
  './',
  'index.html',
  'style.css',
  'curriculum.js',
  'schema.js',
  'training.js',
  'plan.js',
  'model.js',
  'sync.js',
  'app.js',
  'icon.png',
  'icon192.png',
  'knight.svg',
  'manifest.webmanifest',
]
self.addEventListener('install', (e) =>
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(assets))),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('road-1000-') && k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      ),
  ),
)
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (
    req.method !== 'GET' ||
    !assets.some((a) => new URL(a, self.registration.scope).href === req.url)
  )
    return
  e.respondWith(
    (async () => {
      const c = await caches.open(cacheName)
      try {
        const res = await fetch(req)
        if (res.ok) await c.put(req, res.clone())
        return res
      } catch {
        return (await c.match(req)) || Response.error()
      }
    })(),
  )
})
