const shell = ['/', '/dexie.js', '/client.js']
self.addEventListener('install', event => {
  event.waitUntil(caches.open('experiment-v1').then(cache => cache.addAll(shell)))
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method === 'GET' && url.origin === location.origin && shell.includes(url.pathname)) {
    event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request)))
  }
})
