const CACHE = 'kalimba-academy-v8';
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const shell = await fetch('/', {cache:'reload'});
    if (!shell.ok) throw new Error('Không tải được giao diện');
    const html = await shell.clone().text();
    await cache.put('/', shell);
    const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]);
    await cache.addAll([...assets, '/icon.svg', '/manifest.webmanifest', '/hero.webp', '/samples/manifest.json']);
    self.skipWaiting();
  })());
});
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('kalimba-academy-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.cache === 'no-store' || req.headers.has('range') || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      try { const result = await fetch(req); if(result.ok) await cache.put('/', result.clone()); return result; }
      catch { return (await cache.match('/')) || Response.error(); }
    }
    const cached = await cache.match(req);
    if (cached) return cached;
    const result = await fetch(req);
    if (result.ok) await cache.put(req, result.clone());
    return result;
  })());
});
