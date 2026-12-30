// Deixa o app abrir sem internet. A internet tem prioridade; a cópia guardada só entra quando ela falha.
const C = 'hub-teste-2', F = ['./', 'index.html', 'hub.css', 'config.js', 'api.js', 'hub.js', 'inicio.js', 'manifest.json', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x != C && x.startsWith('hub-teste')).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method != 'GET' || u.origin != location.origin) return;
  e.respondWith(Promise.race([fetch(e.request), new Promise((_, n) => setTimeout(n, 4000))]).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)) } return r }).catch(async () => (await caches.match(e.request, {ignoreSearch: true})) || fetch(e.request))) });
