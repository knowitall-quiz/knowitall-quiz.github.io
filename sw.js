// Verhoog CACHE bij elke wijziging van de app of questions.js: dan ververst een open app zichzelf.
// Eerst het netwerk, zodat nieuwe vragen meteen verschijnen. Zonder internet: de laatst bewaarde versie.
const CACHE = 'know-it-all-v11';
const FILES = ['./', './index.html', './style.css', './app.js', './questions.js', './manifest.json', './icon.svg', './icon-180.png', './icon-512.png', './weeks/index.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('know-it-all-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
      return res;
    } catch (err) {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
