// 離線快取。更新任何檔案後，請遞增版本字串（例如 v2 → v3）。
const prefix = 'agent-class:' + self.registration.scope + ':';
const version = prefix + 'v2';
const files = ['./', './index.html', './style.css', './app.js', './data.js', './manifest.webmanifest',
  './assets/icons.js', './assets/mark.svg', './assets/agent.webp',
  './assets/icon-180.png', './assets/icon-192.png', './assets/icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version)
    .then(cache => cache.addAll(files.map(f => new Request(f, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

// 頁面：網路優先，離線時改用快取。
// 其他檔案：先回傳快取，同時在背景向網路取得新版並更新快取（下次開啟即為新版）。
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(version).then(c => c.put('./index.html', copy));
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.open(version).then(async cache => {
    const hit = await cache.match(req, {ignoreSearch: true});
    const update = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; });
    if (hit) { event.waitUntil(update.catch(() => {})); return hit; }
    return update;
  }));
});
